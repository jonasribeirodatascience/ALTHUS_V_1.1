/**
 * ALTHUS by DATALIS — Serviço de Integração com Gateway Stripe (Mensal + Anual + Trial 30 dias)
 *
 * Conformidade Estrita:
 * - Comunicação exclusivamente via HTTPS (https://api.stripe.com/v1)
 * - Tratamento explícito de erros de autenticação/autorização (401 e 403)
 * - Validação criptográfica de webhooks (stripe-signature via HMAC-SHA256 + timingSafeEqual)
 * - Conversão monetária estritamente com Decimal.js (sem float nativo)
 * - Suporte a 2 Marcos de Lançamento (BILLING_LIVE_ENABLED)
 */

import crypto from 'node:crypto';
import {
  Decimal,
  PeriodicidadePlano,
  PlanoAssinatura,
  obterValorPlano,
  roundCurrency,
} from '@althus/shared';

const STRIPE_API_BASE_URL = 'https://api.stripe.com/v1';

export const PRECOS_MENSAIS_PLANOS: Record<PlanoAssinatura, number> = {
  ESSENCIAL: 97.0,
  PROFISSIONAL: 197.0,
  ENTERPRISE: 397.0,
};

export const PRECOS_ANUAIS_PLANOS: Record<PlanoAssinatura, number> = {
  ESSENCIAL: 970.0,
  PROFISSIONAL: 1970.0,
  ENTERPRISE: 3970.0,
};

export class GatewayAuthError extends Error {
  public readonly statusCode: 401 | 403;

  constructor(statusCode: 401 | 403, message: string) {
    super(message);
    this.name = 'GatewayAuthError';
    this.statusCode = statusCode;
  }
}

export class GatewayRequestError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = 'GatewayRequestError';
    this.statusCode = statusCode;
  }
}

export function isStripeConfigured(): boolean {
  const key = (process.env.STRIPE_SECRET_KEY || '').trim();
  return Boolean(key && (key.startsWith('sk_live_') || key.startsWith('sk_test_')));
}

/**
 * Controla a virada do Marco 1 (Trial 30 dias) para o Marco 2 (Cobrança Real Stripe Live)
 */
export function isBillingLiveEnabled(): boolean {
  if (process.env.BILLING_LIVE_ENABLED === 'false') return false;
  if (process.env.BILLING_LIVE_ENABLED === 'true') return isStripeConfigured();
  return process.env.NODE_ENV === 'production' ? false : isStripeConfigured();
}

export function getStripePriceId(
  plano: PlanoAssinatura,
  periodicidade: PeriodicidadePlano = 'MENSAL'
): string | undefined {
  if (periodicidade === 'ANUAL') {
    if (plano === 'ESSENCIAL') return process.env.STRIPE_PRICE_ESSENCIAL_ANUAL;
    if (plano === 'PROFISSIONAL') return process.env.STRIPE_PRICE_PROFISSIONAL_ANUAL;
    if (plano === 'ENTERPRISE') return process.env.STRIPE_PRICE_ENTERPRISE_ANUAL;
    return undefined;
  }
  if (plano === 'ESSENCIAL') {
    return process.env.STRIPE_PRICE_ESSENCIAL_MENSAL || process.env.STRIPE_PRICE_ESSENCIAL;
  }
  if (plano === 'PROFISSIONAL') {
    return process.env.STRIPE_PRICE_PROFISSIONAL_MENSAL || process.env.STRIPE_PRICE_PROFISSIONAL;
  }
  if (plano === 'ENTERPRISE') {
    return process.env.STRIPE_PRICE_ENTERPRISE_MENSAL || process.env.STRIPE_PRICE_ENTERPRISE;
  }
  return undefined;
}

/**
 * Mapeia o price_id recebido no webhook Stripe de volta para { plano, periodicidade }
 */
export function resolverPlanoPorPriceId(
  priceId?: string
): { plano: PlanoAssinatura; periodicidade: PeriodicidadePlano } | null {
  if (!priceId) return null;
  const planos: PlanoAssinatura[] = ['ESSENCIAL', 'PROFISSIONAL', 'ENTERPRISE'];
  const periodicidades: PeriodicidadePlano[] = ['MENSAL', 'ANUAL'];
  for (const plano of planos) {
    for (const periodicidade of periodicidades) {
      if (getStripePriceId(plano, periodicidade) === priceId) {
        return { plano, periodicidade };
      }
    }
  }
  return null;
}

/**
 * Executa requisição autenticada via HTTPS na API oficial do Stripe com tratamento explícito de 401/403.
 */
async function postStripeForm(endpoint: string, formBody: URLSearchParams): Promise<any> {
  const secretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
  const url = `${STRIPE_API_BASE_URL}${endpoint}`;

  if (!url.startsWith('https://')) {
    throw new GatewayRequestError(500, 'Comunicação com o gateway exige protocolo HTTPS.');
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formBody.toString(),
  });

  if (response.status === 401) {
    throw new GatewayAuthError(
      401,
      'Falha de autenticação (401) no gateway de pagamentos. Verifique a credencial STRIPE_SECRET_KEY.'
    );
  }

  if (response.status === 403) {
    throw new GatewayAuthError(
      403,
      'Acesso negado (403) pelo gateway de pagamentos. Verifique as permissões da chave de API.'
    );
  }

  const data = (await response.json().catch(() => ({}))) as any;

  if (!response.ok) {
    const msg =
      data?.error?.message || `Erro retornado pelo gateway de pagamentos (HTTP ${response.status}).`;
    throw new GatewayRequestError(response.status, msg);
  }

  return data;
}

export interface CriarCheckoutParams {
  empresaId: string;
  emailDono: string;
  plano: PlanoAssinatura;
  periodicidade?: PeriodicidadePlano;
  stripeCustomerId?: string;
  trialEndIso?: string;
  successUrl: string;
  cancelUrl: string;
}

/**
 * Cria sessão de Checkout de assinatura recorrente (Mensal ou Anual) no Stripe via HTTPS.
 * Se a empresa ainda estiver em Trial com mais de 48h restantes, envia trial_end para preservar
 * todos os dias grátis restantes antes da primeira cobrança.
 */
export async function criarSessaoCheckoutStripe(params: CriarCheckoutParams): Promise<{
  sessionId: string;
  checkoutUrl: string;
  valorCobranca: number;
  periodicidade: PeriodicidadePlano;
  priceId?: string;
}> {
  const periodicidade: PeriodicidadePlano = params.periodicidade || 'MENSAL';
  const valorCobranca = roundCurrency(obterValorPlano(params.plano, periodicidade));
  const priceId = getStripePriceId(params.plano, periodicidade);
  const form = new URLSearchParams();

  form.append('mode', 'subscription');
  form.append('success_url', params.successUrl);
  form.append('cancel_url', params.cancelUrl);
  form.append('client_reference_id', params.empresaId);
  form.append('metadata[empresa_id]', params.empresaId);
  form.append('metadata[plano]', params.plano);
  form.append('metadata[periodicidade]', periodicidade);
  form.append('subscription_data[metadata][empresa_id]', params.empresaId);
  form.append('subscription_data[metadata][plano]', params.plano);
  form.append('subscription_data[metadata][periodicidade]', periodicidade);

  // Preserva dias grátis restantes do trial de 30 dias (Stripe exige mínimo de 48h no futuro para trial_end)
  if (params.trialEndIso) {
    const trialEndMs = new Date(params.trialEndIso).getTime();
    const limiteMinimoMs = Date.now() + 48 * 60 * 60 * 1000;
    if (Number.isFinite(trialEndMs) && trialEndMs > limiteMinimoMs) {
      form.append('subscription_data[trial_end]', String(Math.floor(trialEndMs / 1000)));
    }
  }

  if (params.stripeCustomerId) {
    form.append('customer', params.stripeCustomerId);
  } else if (params.emailDono) {
    form.append('customer_email', params.emailDono);
  }

  if (priceId) {
    form.append('line_items[0][price]', priceId);
    form.append('line_items[0][quantity]', '1');
  } else {
    const unitAmountCentavos = new Decimal(valorCobranca).mul(100).toDecimalPlaces(0).toNumber();
    form.append('line_items[0][price_data][currency]', 'brl');
    form.append('line_items[0][price_data][unit_amount]', String(unitAmountCentavos));
    form.append(
      'line_items[0][price_data][recurring][interval]',
      periodicidade === 'ANUAL' ? 'year' : 'month'
    );
    form.append(
      'line_items[0][price_data][product_data][name]',
      `ALTHUS — Plano ${params.plano} (${periodicidade === 'ANUAL' ? 'Anual · 2 meses grátis' : 'Mensal'})`
    );
    form.append('line_items[0][quantity]', '1');
  }

  const session = await postStripeForm('/checkout/sessions', form);
  return {
    sessionId: session.id,
    checkoutUrl: session.url,
    valorCobranca,
    periodicidade,
    priceId,
  };
}

/**
 * Cria sessão do Portal de Cobrança (Billing Portal) do Stripe via HTTPS para atualização de cartão/plano/faturas.
 */
export async function criarSessaoPortalStripe(params: {
  stripeCustomerId: string;
  returnUrl: string;
}): Promise<{ sessionId: string; portalUrl: string }> {
  const form = new URLSearchParams();
  form.append('customer', params.stripeCustomerId);
  form.append('return_url', params.returnUrl);

  const session = await postStripeForm('/billing_portal/sessions', form);
  return {
    sessionId: session.id,
    portalUrl: session.url,
  };
}

/**
 * Valida a assinatura criptográfica `stripe-signature` (t=...,v1=...) usando HMAC-SHA256 e comparação em tempo constante.
 */
export function verificarAssinaturaWebhookStripe(
  rawBody: string,
  signatureHeader: string | undefined,
  webhookSecret: string | undefined,
  toleranciaSegundos = 300
): { valido: boolean; motivo?: string } {
  if (!webhookSecret) {
    return { valido: false, motivo: 'STRIPE_WEBHOOK_SECRET não configurado no servidor.' };
  }
  if (!signatureHeader) {
    return { valido: false, motivo: 'Cabeçalho stripe-signature ausente.' };
  }

  const partes = signatureHeader.split(',').map((p) => p.trim());
  let timestampStr = '';
  const assinaturasV1: string[] = [];

  for (const parte of partes) {
    const [chave, valor] = parte.split('=');
    if (chave === 't' && valor) timestampStr = valor;
    if (chave === 'v1' && valor) assinaturasV1.push(valor);
  }

  if (!timestampStr || assinaturasV1.length === 0) {
    return { valido: false, motivo: 'Formato do cabeçalho stripe-signature inválido.' };
  }

  const timestampNum = Number(timestampStr);
  if (!Number.isFinite(timestampNum)) {
    return { valido: false, motivo: 'Timestamp da assinatura inválido.' };
  }

  const agoraSegundos = Math.floor(Date.now() / 1000);
  if (Math.abs(agoraSegundos - timestampNum) > toleranciaSegundos) {
    return {
      valido: false,
      motivo: 'Assinatura expirada (fora da janela de tolerância contra replay).',
    };
  }

  const payloadAssinado = `${timestampStr}.${rawBody}`;
  const esperadoHex = crypto
    .createHmac('sha256', webhookSecret)
    .update(payloadAssinado, 'utf8')
    .digest('hex');

  const esperadoBuf = Buffer.from(esperadoHex, 'hex');

  for (const sig of assinaturasV1) {
    if (sig.length !== esperadoHex.length) continue;
    try {
      const recebidaBuf = Buffer.from(sig, 'hex');
      if (
        recebidaBuf.length === esperadoBuf.length &&
        crypto.timingSafeEqual(esperadoBuf, recebidaBuf)
      ) {
        return { valido: true };
      }
    } catch {
      continue;
    }
  }

  return { valido: false, motivo: 'Assinatura criptográfica stripe-signature inválida.' };
}
