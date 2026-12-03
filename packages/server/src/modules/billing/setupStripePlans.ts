/**
 * ALTHUS by DATALIS — Provisionamento Idempotente dos 3 Planos × 2 Periodicidades (6 Preços) no Stripe
 *
 * Planos provisionados (Mensal + Anual com 2 meses grátis / ~16,67% OFF):
 * - Essencial: R$ 97,00/mês | R$ 970,00/ano
 * - Profissional: R$ 197,00/mês | R$ 1.970,00/ano
 * - Enterprise: R$ 397,00/mês | R$ 3.970,00/ano
 *
 * Conformidade Estrita:
 * - Comunicação exclusivamente via HTTPS (https://api.stripe.com/v1)
 * - Tratamento explícito de erros 401/403
 * - Conversão monetária com Decimal.js (sem float nativo)
 * - Nunca exibe ou loga a STRIPE_SECRET_KEY
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { CATALOGO_PLANOS_ALTHUS, Decimal, PlanoAssinatura } from '@althus/shared';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../../../.env') });
dotenv.config();

const STRIPE_API_BASE = 'https://api.stripe.com/v1';

async function stripeRequest(
  method: 'GET' | 'POST',
  endpoint: string,
  formBody?: URLSearchParams
): Promise<any> {
  const secretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (!secretKey || (!secretKey.startsWith('sk_test_') && !secretKey.startsWith('sk_live_'))) {
    throw new Error('STRIPE_SECRET_KEY ausente ou em formato inválido.');
  }

  const url = `${STRIPE_API_BASE}${endpoint}`;
  if (!url.startsWith('https://')) {
    throw new Error('Protocolo HTTPS obrigatório para comunicação com o Stripe.');
  }

  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      ...(method === 'POST' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    },
    body: method === 'POST' && formBody ? formBody.toString() : undefined,
  });

  if (response.status === 401) {
    throw new Error('Erro 401 (Não autorizado): verifique se a STRIPE_SECRET_KEY está correta e ativa.');
  }

  if (response.status === 403) {
    throw new Error('Erro 403 (Acesso negado): a chave informada não tem permissão para gerenciar produtos/preços.');
  }

  const payload = (await response.json().catch(() => ({}))) as any;
  if (!response.ok) {
    throw new Error(payload?.error?.message || `Erro HTTP ${response.status} retornado pelo Stripe.`);
  }

  return payload;
}

async function ensurePrice(
  productId: string,
  plano: PlanoAssinatura,
  interval: 'month' | 'year',
  valorReais: number,
  listaPrecos: any[]
): Promise<{ priceId: string; criado: boolean }> {
  const unitAmountCentavos = new Decimal(valorReais).mul(100).toDecimalPlaces(0).toNumber();
  const existente = listaPrecos.find(
    (pr) =>
      pr?.currency === 'brl' &&
      pr?.unit_amount === unitAmountCentavos &&
      pr?.recurring?.interval === interval
  );

  if (existente) {
    return { priceId: existente.id, criado: false };
  }

  const formPrice = new URLSearchParams();
  formPrice.append('product', productId);
  formPrice.append('currency', 'brl');
  formPrice.append('unit_amount', String(unitAmountCentavos));
  formPrice.append('recurring[interval]', interval);
  formPrice.append('metadata[althus_plano]', plano);
  formPrice.append('metadata[periodicidade]', interval === 'year' ? 'ANUAL' : 'MENSAL');

  const criado = await stripeRequest('POST', '/prices', formPrice);
  return { priceId: criado.id, criado: true };
}

async function provisionarPlanos() {
  const produtosExistentes = await stripeRequest('GET', '/products?active=true&limit=100');
  const listaProdutos: any[] = Array.isArray(produtosExistentes?.data) ? produtosExistentes.data : [];

  const resultados: Array<{
    plano: PlanoAssinatura;
    productId: string;
    envMensal: string;
    priceIdMensal: string;
    envAnual: string;
    priceIdAnual: string;
  }> = [];

  for (const plano of CATALOGO_PLANOS_ALTHUS) {
    const nomeProduto = `ALTHUS ${plano.codigo.charAt(0) + plano.codigo.slice(1).toLowerCase()}`;
    let produto = listaProdutos.find(
      (p) =>
        p?.metadata?.althus_plano === plano.codigo ||
        String(p?.name || '').trim().toLowerCase() === nomeProduto.toLowerCase()
    );

    if (!produto) {
      const formProd = new URLSearchParams();
      formProd.append('name', nomeProduto);
      formProd.append('description', plano.descricao);
      formProd.append('metadata[althus_plano]', plano.codigo);
      formProd.append('metadata[origem]', 'ALTHUS_V_1_1');
      produto = await stripeRequest('POST', '/products', formProd);
    }

    const precosResp = await stripeRequest(
      'GET',
      `/prices?product=${encodeURIComponent(produto.id)}&active=true&limit=30`
    );
    const listaPrecos: any[] = Array.isArray(precosResp?.data) ? precosResp.data : [];

    const mensal = await ensurePrice(produto.id, plano.codigo, 'month', plano.valorMensal, listaPrecos);
    const anual = await ensurePrice(produto.id, plano.codigo, 'year', plano.valorAnual, listaPrecos);

    resultados.push({
      plano: plano.codigo,
      productId: produto.id,
      envMensal: `STRIPE_PRICE_${plano.codigo}_MENSAL`,
      priceIdMensal: mensal.priceId,
      envAnual: `STRIPE_PRICE_${plano.codigo}_ANUAL`,
      priceIdAnual: anual.priceId,
    });
  }

  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line no-console
    console.log(JSON.stringify({ status: 'OK', planos: resultados }, null, 2));
  }
}

provisionarPlanos().catch((err) => {
  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line no-console
    console.error('Stripe Setup Error:', err.message);
  }
  process.exit(1);
});
