/**
 * ALTHUS by DATALIS — Serviço de E-mail Transacional Desacoplado (Resend via HTTPS)
 *
 * Conformidade:
 * - Comunicação exclusivamente via HTTPS (https://api.resend.com/emails)
 * - Tratamento explícito de 401/403
 * - Nunca loga conteúdo sensível, senhas ou tokens em ambiente de produção
 * - Opera em modo seguro (standby) quando RESEND_API_KEY ainda não estiver configurada
 */

const RESEND_API_URL = 'https://api.resend.com/emails';

export function isEmailProviderConfigured(): boolean {
  const key = (process.env.RESEND_API_KEY || '').trim();
  return Boolean(key && key.startsWith('re_'));
}

async function enviarEmailResend(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ enviado: boolean; motivo?: string }> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || 'ALTHUS <no-reply@althus.com.br>').trim();

  if (!apiKey || !apiKey.startsWith('re_')) {
    return {
      enviado: false,
      motivo: 'RESEND_API_KEY não configurada (provedor de e-mail em modo standby).',
    };
  }

  if (!RESEND_API_URL.startsWith('https://')) {
    throw new Error('Envio de e-mail exige protocolo HTTPS.');
  }

  const response = await fetch(RESEND_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
    }),
  });

  if (response.status === 401 || response.status === 403) {
    return {
      enviado: false,
      motivo: `Falha de autenticação (${response.status}) no provedor de e-mail Resend.`,
    };
  }

  if (!response.ok) {
    return {
      enviado: false,
      motivo: `Erro HTTP ${response.status} ao disparar e-mail transacional.`,
    };
  }

  return { enviado: true };
}

function getClientBaseUrl(): string {
  return (process.env.CLIENT_URL || 'https://app.althus.com.br').replace(/\/+$/, '');
}

export const EmailService = {
  async enviarBoasVindasEConfirmacao(params: {
    email: string;
    nome: string;
    nomeFantasia: string;
    codigoAcesso: string;
    tokenVerificacao: string;
    trialFimIso: string;
  }) {
    const link = `${getClientBaseUrl()}/?verify_token=${encodeURIComponent(params.tokenVerificacao)}`;
    const dataFim = new Date(params.trialFimIso).toLocaleDateString('pt-BR');
    return enviarEmailResend({
      to: params.email,
      subject: `Bem-vindo ao ALTHUS — 30 dias grátis ativados para ${params.nomeFantasia}`,
      html: `
        <div style="font-family: Arial, sans-serif; color: #1E293B; max-width: 560px; margin: 0 auto;">
          <h2 style="color: #0056B3;">Olá, ${params.nome}!</h2>
          <p>Sua loja <strong>${params.nomeFantasia}</strong> foi cadastrada com sucesso no <strong>ALTHUS</strong>.</p>
          <p>Você tem <strong>30 dias de teste grátis</strong> (até <strong>${dataFim}</strong>) com <strong>100% das funcionalidades liberadas</strong> — sem cartão de crédito.</p>
          <p><strong>Código de acesso da empresa:</strong> <code>${params.codigoAcesso}</code></p>
          <p style="margin: 24px 0;">
            <a href="${link}" style="background: #0056B3; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">
              Confirmar meu e-mail
            </a>
          </p>
          <p style="font-size: 12px; color: #64748B;">Após o período de 30 dias, você poderá escolher entre os planos Essencial, Profissional ou Enterprise (Mensal ou Anual com 2 meses grátis).</p>
        </div>
      `,
    });
  },

  async enviarResetSenha(params: { email: string; nome: string; tokenReset: string }) {
    const link = `${getClientBaseUrl()}/?reset_token=${encodeURIComponent(params.tokenReset)}`;
    return enviarEmailResend({
      to: params.email,
      subject: 'ALTHUS — Redefinição de senha solicitada',
      html: `
        <div style="font-family: Arial, sans-serif; color: #1E293B; max-width: 560px; margin: 0 auto;">
          <h2 style="color: #0056B3;">Redefinição de senha</h2>
          <p>Olá, ${params.nome}. Recebemos uma solicitação para criar uma nova senha de acesso à sua conta ALTHUS.</p>
          <p style="margin: 24px 0;">
            <a href="${link}" style="background: #0056B3; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">
              Criar nova senha
            </a>
          </p>
          <p style="font-size: 12px; color: #64748B;">Este link expira em 30 minutos. Se você não solicitou, ignore este e-mail.</p>
        </div>
      `,
    });
  },

  async enviarAvisoFimTrial(params: {
    email: string;
    nome: string;
    nomeFantasia: string;
    diasRestantes: number;
    trialFimIso: string;
  }) {
    const link = `${getClientBaseUrl()}/assinatura`;
    const dataFim = new Date(params.trialFimIso).toLocaleDateString('pt-BR');
    const titulo =
      params.diasRestantes <= 0
        ? `Último dia do teste grátis do ALTHUS para ${params.nomeFantasia}`
        : `Faltam ${params.diasRestantes} dia(s) para encerrar o teste grátis do ALTHUS`;

    return enviarEmailResend({
      to: params.email,
      subject: titulo,
      html: `
        <div style="font-family: Arial, sans-serif; color: #1E293B; max-width: 560px; margin: 0 auto;">
          <h2 style="color: #0056B3;">${titulo}</h2>
          <p>Olá, ${params.nome}! O período gratuito de 30 dias da loja <strong>${params.nomeFantasia}</strong> termina em <strong>${dataFim}</strong>.</p>
          <p>Escolha seu plano (<strong>Mensal</strong> ou <strong>Anual com 2 meses grátis</strong>) para continuar operando sem interrupção. Todos os seus dados e histórico estão 100% preservados.</p>
          <p style="margin: 24px 0;">
            <a href="${link}" style="background: #0056B3; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">
              Escolher meu plano agora
            </a>
          </p>
        </div>
      `,
    });
  },

  async enviarAlertaFalhaPagamento(params: { email: string; nomeFantasia: string }) {
    const link = `${getClientBaseUrl()}/assinatura`;
    return enviarEmailResend({
      to: params.email,
      subject: `ALTHUS — Atenção ao pagamento da assinatura (${params.nomeFantasia})`,
      html: `
        <div style="font-family: Arial, sans-serif; color: #1E293B; max-width: 560px; margin: 0 auto;">
          <h2 style="color: #B45309;">Não conseguimos processar a cobrança da sua assinatura</h2>
          <p>Atualize seu método de pagamento na aba <strong>Minha Assinatura</strong> nos próximos 5 dias para evitar a suspensão temporária do acesso.</p>
          <p style="margin: 24px 0;">
            <a href="${link}" style="background: #0056B3; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">
              Atualizar pagamento
            </a>
          </p>
        </div>
      `,
    });
  },
};

