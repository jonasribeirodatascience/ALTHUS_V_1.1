/**
 * ALTHUS by DATALIS — Repositório de Assinaturas, Trial (30 dias) e Faturas (Supabase & PostgreSQL)
 *
 * Conformidade estrita com as Regras 1, 3 e Integridade Financeira:
 * - Isolamento Multi-Tenant na Fonte via withTenantContext (FORCE ROW LEVEL SECURITY + role NOBYPASSRLS)
 * - Soft Delete universal (nenhum DELETE físico — bloqueado também por trigger no DB)
 * - Validação monetária e arredondamento com Decimal.js / roundCurrency
 * - Suporte a Trial de 30 dias (Opção A), Periodicidade MENSAL / ANUAL e Idempotência de Webhooks
 */

import {
  AssinaturaDTO,
  FaturaAssinaturaDTO,
  PeriodicidadePlano,
  PlanoAssinatura,
  StatusAssinatura,
  avaliarAcessoAssinatura,
  calcularMrrMensalizado,
  obterValorPlano,
  roundCurrency,
  validarValorReceita,
} from '@althus/shared';
import { withSystemContext, withTenantContext } from '../supabase.js';

export interface UpsertAssinaturaWebhookInput {
  empresaId: string;
  plano?: PlanoAssinatura;
  periodicidade?: PeriodicidadePlano;
  status: StatusAssinatura;
  valorMensal?: number;
  valorCobranca?: number;
  metodoPagamento?: string;
  proximoVencimento?: string;
  trialInicio?: string;
  trialFim?: string;
  gracePeriodFim?: string | null;
  cancelAtPeriodEnd?: boolean;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  stripePriceId?: string;
}

export interface UpsertFaturaWebhookInput {
  empresaId: string;
  competencia: string;
  valor: number;
  vencimento: string;
  status: 'PAGA' | 'PENDENTE' | 'VENCIDA' | 'CANCELADA';
  dataPagamento?: string;
  metodoPagamento?: string;
  stripeInvoiceId?: string;
  faturaUrl?: string;
}

function mapAssinaturaRow(row: any): AssinaturaDTO {
  const periodicidade: PeriodicidadePlano =
    row.periodicidade === 'ANUAL' ? 'ANUAL' : 'MENSAL';
  const plano = row.plano as PlanoAssinatura;
  const status = row.status as StatusAssinatura;
  const valorMensal = roundCurrency(Number(row.valor_mensal ?? 0));
  const valorCobranca =
    row.valor_cobranca !== null && row.valor_cobranca !== undefined
      ? roundCurrency(Number(row.valor_cobranca))
      : valorMensal;
  const trialInicio = row.trial_inicio ? new Date(row.trial_inicio).toISOString() : undefined;
  const trialFim = row.trial_fim ? new Date(row.trial_fim).toISOString() : undefined;
  const gracePeriodFim = row.grace_period_fim
    ? new Date(row.grace_period_fim).toISOString()
    : undefined;

  const base: AssinaturaDTO = {
    id: row.id,
    empresaId: row.empresa_id,
    plano,
    periodicidade,
    status,
    valorMensal,
    valorCobranca,
    metodoPagamento: row.metodo_pagamento,
    proximoVencimento: row.proximo_vencimento
      ? new Date(row.proximo_vencimento).toISOString().substring(0, 10)
      : trialFim
        ? trialFim.substring(0, 10)
        : new Date().toISOString().substring(0, 10),
    trialInicio,
    trialFim,
    trialUtilizado: Boolean(row.trial_utilizado),
    gracePeriodFim,
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    stripeCustomerId: row.stripe_customer_id || undefined,
    stripeSubscriptionId: row.stripe_subscription_id || undefined,
    stripePriceId: row.stripe_price_id || undefined,
    version: Number(row.version || 1),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
  };

  base.avaliacao = avaliarAcessoAssinatura(base);
  return base;
}

export class AssinaturasRepository {
  /**
   * Obtém a assinatura da empresa respeitando RLS na fonte
   */
  static async obterPorEmpresa(empresaId: string): Promise<AssinaturaDTO | null> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT
          id,
          empresa_id,
          plano,
          periodicidade,
          status,
          valor_mensal,
          valor_cobranca,
          metodo_pagamento,
          proximo_vencimento,
          trial_inicio,
          trial_fim,
          trial_utilizado,
          grace_period_fim,
          cancel_at_period_end,
          stripe_customer_id,
          stripe_subscription_id,
          stripe_price_id,
          version,
          created_at,
          updated_at
        FROM assinaturas
        WHERE empresa_id = ${empresaId}
          AND is_deleted = FALSE
        LIMIT 1
      `;

      if (rows.length === 0) return null;
      return mapAssinaturaRow(rows[0]);
    });
  }

  /**
   * Promove status de TRIAL para TRIAL_EXPIRADO no banco quando o prazo de 30 dias termina
   */
  static async marcarTrialExpirado(empresaId: string): Promise<void> {
    await withTenantContext(empresaId, async (sql) => {
      await sql`
        UPDATE assinaturas
        SET
          status = 'TRIAL_EXPIRADO',
          version = version + 1,
          updated_at = NOW()
        WHERE empresa_id = ${empresaId}
          AND status = 'TRIAL'
          AND trial_fim IS NOT NULL
          AND trial_fim < NOW()
          AND is_deleted = FALSE
      `;

      await sql`
        UPDATE empresas
        SET
          status_assinatura = 'TRIAL_EXPIRADO',
          updated_at = NOW()
        WHERE id = ${empresaId}
          AND status_assinatura = 'TRIAL'
          AND is_deleted = FALSE
      `;
    });
  }

  /**
   * Lista o histórico imutável de faturas da empresa respeitando RLS na fonte
   */
  static async listarFaturas(empresaId: string): Promise<FaturaAssinaturaDTO[]> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT
          id,
          empresa_id,
          competencia,
          valor,
          vencimento,
          status,
          data_pagamento,
          metodo_pagamento,
          stripe_invoice_id,
          fatura_url
        FROM faturas_assinatura
        WHERE empresa_id = ${empresaId}
          AND is_deleted = FALSE
        ORDER BY vencimento DESC, created_at DESC
      `;

      return rows.map((row: any) => ({
        id: row.id,
        empresaId: row.empresa_id,
        competencia: row.competencia,
        valor: roundCurrency(Number(row.valor)),
        vencimento: new Date(row.vencimento).toISOString().substring(0, 10),
        status: row.status,
        dataPagamento: row.data_pagamento ? new Date(row.data_pagamento).toISOString() : undefined,
        metodoPagamento: row.metodo_pagamento,
        stripeInvoiceId: row.stripe_invoice_id || undefined,
        faturaUrl: row.fatura_url || undefined,
      }));
    });
  }

  /**
   * Garante idempotência de eventos Stripe via tabela webhook_eventos_processados.
   * Retorna true se o evento é novo (pode processar) ou false se já foi processado.
   */
  static async registrarEventoWebhookIdempotente(
    stripeEventId: string,
    tipoEvento: string,
    empresaId?: string
  ): Promise<boolean> {
    if (!stripeEventId) return true;
    return withSystemContext(async (sql) => {
      const rows = await sql`
        INSERT INTO webhook_eventos_processados (stripe_event_id, tipo_evento, empresa_id)
        VALUES (${stripeEventId}, ${tipoEvento}, ${empresaId || null})
        ON CONFLICT (stripe_event_id) DO NOTHING
        RETURNING stripe_event_id
      `;
      return rows.length > 0;
    });
  }

  /**
   * Busca empresa_id a partir de stripe_customer_id ou stripe_subscription_id quando metadata não vier no evento
   */
  static async resolverEmpresaPorStripe(
    stripeCustomerId?: string,
    stripeSubscriptionId?: string
  ): Promise<string | null> {
    if (!stripeCustomerId && !stripeSubscriptionId) return null;
    return withSystemContext(async (sql) => {
      const rows = await sql`
        SELECT empresa_id
        FROM assinaturas
        WHERE is_deleted = FALSE
          AND (
            (${stripeSubscriptionId || null}::text IS NOT NULL AND stripe_subscription_id = ${stripeSubscriptionId || null})
            OR (${stripeCustomerId || null}::text IS NOT NULL AND stripe_customer_id = ${stripeCustomerId || null})
          )
        LIMIT 1
      `;
      return rows.length > 0 ? String(rows[0].empresa_id) : null;
    });
  }

  /**
   * Sincroniza assinatura, status na tabela empresas e fatura em transação ACID com RLS
   */
  static async sincronizarEventoWebhook(
    assinaturaInput: UpsertAssinaturaWebhookInput,
    faturaInput?: UpsertFaturaWebhookInput
  ): Promise<{ assinatura: AssinaturaDTO; fatura?: FaturaAssinaturaDTO }> {
    if (assinaturaInput.valorMensal !== undefined) {
      validarValorReceita(assinaturaInput.valorMensal);
    }
    if (assinaturaInput.valorCobranca !== undefined) {
      validarValorReceita(assinaturaInput.valorCobranca);
    }
    if (faturaInput) {
      validarValorReceita(faturaInput.valor);
    }

    return withTenantContext(assinaturaInput.empresaId, async (sql) => {
      const planoFinal = assinaturaInput.plano || 'PROFISSIONAL';
      const periodicidadeFinal: PeriodicidadePlano = assinaturaInput.periodicidade || 'MENSAL';
      const valorCobrancaFinal = roundCurrency(
        assinaturaInput.valorCobranca ??
          assinaturaInput.valorMensal ??
          obterValorPlano(planoFinal, periodicidadeFinal)
      );
      const valorMensalFinal =
        assinaturaInput.valorMensal !== undefined
          ? roundCurrency(assinaturaInput.valorMensal)
          : calcularMrrMensalizado(valorCobrancaFinal, periodicidadeFinal);
      const metodoFinal = assinaturaInput.metodoPagamento || 'CARTAO';
      const proxVenc =
        assinaturaInput.proximoVencimento ||
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10);

      const [subRow] = await sql`
        INSERT INTO assinaturas (
          empresa_id,
          plano,
          periodicidade,
          status,
          valor_mensal,
          valor_cobranca,
          metodo_pagamento,
          proximo_vencimento,
          trial_inicio,
          trial_fim,
          grace_period_fim,
          cancel_at_period_end,
          stripe_customer_id,
          stripe_subscription_id,
          stripe_price_id
        ) VALUES (
          ${assinaturaInput.empresaId},
          ${planoFinal},
          ${periodicidadeFinal},
          ${assinaturaInput.status},
          ${valorMensalFinal},
          ${valorCobrancaFinal},
          ${metodoFinal},
          ${proxVenc},
          ${assinaturaInput.trialInicio || null},
          ${assinaturaInput.trialFim || null},
          ${assinaturaInput.gracePeriodFim || null},
          ${Boolean(assinaturaInput.cancelAtPeriodEnd)},
          ${assinaturaInput.stripeCustomerId || null},
          ${assinaturaInput.stripeSubscriptionId || null},
          ${assinaturaInput.stripePriceId || null}
        )
        ON CONFLICT (empresa_id) DO UPDATE SET
          plano = COALESCE(${assinaturaInput.plano || null}, assinaturas.plano),
          periodicidade = COALESCE(${assinaturaInput.periodicidade || null}, assinaturas.periodicidade),
          status = ${assinaturaInput.status},
          valor_mensal = COALESCE(${assinaturaInput.valorMensal !== undefined || assinaturaInput.valorCobranca !== undefined ? valorMensalFinal : null}, assinaturas.valor_mensal),
          valor_cobranca = COALESCE(${assinaturaInput.valorCobranca !== undefined ? valorCobrancaFinal : null}, assinaturas.valor_cobranca),
          metodo_pagamento = COALESCE(${assinaturaInput.metodoPagamento || null}, assinaturas.metodo_pagamento),
          proximo_vencimento = COALESCE(${assinaturaInput.proximoVencimento || null}, assinaturas.proximo_vencimento),
          trial_fim = COALESCE(${assinaturaInput.trialFim || null}, assinaturas.trial_fim),
          grace_period_fim = ${assinaturaInput.gracePeriodFim === null ? null : assinaturaInput.gracePeriodFim || null},
          cancel_at_period_end = COALESCE(${assinaturaInput.cancelAtPeriodEnd !== undefined ? assinaturaInput.cancelAtPeriodEnd : null}, assinaturas.cancel_at_period_end),
          stripe_customer_id = COALESCE(${assinaturaInput.stripeCustomerId || null}, assinaturas.stripe_customer_id),
          stripe_subscription_id = COALESCE(${assinaturaInput.stripeSubscriptionId || null}, assinaturas.stripe_subscription_id),
          stripe_price_id = COALESCE(${assinaturaInput.stripePriceId || null}, assinaturas.stripe_price_id),
          version = assinaturas.version + 1,
          updated_at = NOW()
        RETURNING *
      `;

      await sql`
        UPDATE empresas
        SET
          plano_assinatura = ${subRow.plano},
          status_assinatura = ${assinaturaInput.status},
          updated_at = NOW()
        WHERE id = ${assinaturaInput.empresaId}
          AND is_deleted = FALSE
      `;

      let faturaSalva: FaturaAssinaturaDTO | undefined;
      if (faturaInput) {
        const valorFatura = roundCurrency(faturaInput.valor);
        if (faturaInput.stripeInvoiceId) {
          const [fatRow] = await sql`
            INSERT INTO faturas_assinatura (
              empresa_id,
              competencia,
              valor,
              vencimento,
              status,
              data_pagamento,
              metodo_pagamento,
              stripe_invoice_id,
              fatura_url
            ) VALUES (
              ${faturaInput.empresaId},
              ${faturaInput.competencia},
              ${valorFatura},
              ${faturaInput.vencimento},
              ${faturaInput.status},
              ${faturaInput.dataPagamento || null},
              ${faturaInput.metodoPagamento || metodoFinal},
              ${faturaInput.stripeInvoiceId},
              ${faturaInput.faturaUrl || null}
            )
            ON CONFLICT (stripe_invoice_id) WHERE stripe_invoice_id IS NOT NULL DO UPDATE SET
              status = EXCLUDED.status,
              valor = EXCLUDED.valor,
              data_pagamento = COALESCE(EXCLUDED.data_pagamento, faturas_assinatura.data_pagamento),
              fatura_url = COALESCE(EXCLUDED.fatura_url, faturas_assinatura.fatura_url)
            RETURNING *
          `;
          faturaSalva = {
            id: fatRow.id,
            empresaId: fatRow.empresa_id,
            competencia: fatRow.competencia,
            valor: roundCurrency(Number(fatRow.valor)),
            vencimento: new Date(fatRow.vencimento).toISOString().substring(0, 10),
            status: fatRow.status,
            dataPagamento: fatRow.data_pagamento ? new Date(fatRow.data_pagamento).toISOString() : undefined,
            metodoPagamento: fatRow.metodo_pagamento,
            stripeInvoiceId: fatRow.stripe_invoice_id || undefined,
            faturaUrl: fatRow.fatura_url || undefined,
          };
        } else {
          const [fatRow] = await sql`
            INSERT INTO faturas_assinatura (
              empresa_id,
              competencia,
              valor,
              vencimento,
              status,
              data_pagamento,
              metodo_pagamento,
              fatura_url
            ) VALUES (
              ${faturaInput.empresaId},
              ${faturaInput.competencia},
              ${valorFatura},
              ${faturaInput.vencimento},
              ${faturaInput.status},
              ${faturaInput.dataPagamento || null},
              ${faturaInput.metodoPagamento || metodoFinal},
              ${faturaInput.faturaUrl || null}
            )
            RETURNING *
          `;
          faturaSalva = {
            id: fatRow.id,
            empresaId: fatRow.empresa_id,
            competencia: fatRow.competencia,
            valor: roundCurrency(Number(fatRow.valor)),
            vencimento: new Date(fatRow.vencimento).toISOString().substring(0, 10),
            status: fatRow.status,
            dataPagamento: fatRow.data_pagamento ? new Date(fatRow.data_pagamento).toISOString() : undefined,
            metodoPagamento: fatRow.metodo_pagamento,
            faturaUrl: fatRow.fatura_url || undefined,
          };
        }
      }

      return {
        assinatura: mapAssinaturaRow(subRow),
        fatura: faturaSalva,
      };
    });
  }

  /**
   * Agregado SaaS exclusivo para o perfil FOUNDER (sem expor dados operacionais das lojas)
   */
  static async listarResumoFounder(): Promise<{
    assinaturas: Array<{
      plano: PlanoAssinatura;
      periodicidade: PeriodicidadePlano;
      status: StatusAssinatura;
      valorMensal: number;
    }>;
    totalEmpresasTrial: number;
    totalEmpresasTrialExpirado: number;
    dauCount: number;
    mauCount: number;
  }> {
    return withSystemContext(
      async (sql) => {
        const rows = await sql`
          SELECT plano, periodicidade, status, valor_mensal, valor_cobranca
          FROM assinaturas
          WHERE is_deleted = FALSE
        `;

        const [engajamento] = await sql`
          SELECT
            COUNT(*) FILTER (WHERE ultimo_acesso >= NOW() - INTERVAL '1 day')::int AS dau,
            COUNT(*) FILTER (WHERE ultimo_acesso >= NOW() - INTERVAL '30 days')::int AS mau
          FROM usuarios
          WHERE is_deleted = FALSE AND ativo = TRUE
        `;

        let totalEmpresasTrial = 0;
        let totalEmpresasTrialExpirado = 0;

        const assinaturas = rows.map((r: any) => {
          const status = r.status as StatusAssinatura;
          if (status === 'TRIAL') totalEmpresasTrial++;
          if (status === 'TRIAL_EXPIRADO') totalEmpresasTrialExpirado++;
          const periodicidade: PeriodicidadePlano =
            r.periodicidade === 'ANUAL' ? 'ANUAL' : 'MENSAL';
          const valorMensal = roundCurrency(
            Number(
              r.valor_mensal ??
                calcularMrrMensalizado(Number(r.valor_cobranca ?? 0), periodicidade)
            )
          );
          return {
            plano: r.plano as PlanoAssinatura,
            periodicidade,
            status,
            valorMensal,
          };
        });

        return {
          assinaturas,
          totalEmpresasTrial,
          totalEmpresasTrialExpirado,
          dauCount: Number(engajamento?.dau || 0),
          mauCount: Number(engajamento?.mau || 0),
        };
      },
      { roleClaim: 'FOUNDER' }
    );
  }

  /**
   * Processamento diário idempotente: expira trials vencidos e retorna empresas elegíveis para lembrete
   */
  static async processarCicloDiarioTrials(): Promise<{
    expiradas: number;
    avisosElegiveis: Array<{
      empresaId: string;
      nomeFantasia: string;
      emailDono: string;
      nomeDono: string;
      trialFim: string;
      diasRestantes: number;
      marcoAviso: number;
    }>;
  }> {
    return withSystemContext(async (sql) => {
      const expiradasRows = await sql`
        UPDATE assinaturas
        SET status = 'TRIAL_EXPIRADO', version = version + 1, updated_at = NOW()
        WHERE status = 'TRIAL'
          AND trial_fim IS NOT NULL
          AND trial_fim < NOW()
          AND is_deleted = FALSE
        RETURNING empresa_id
      `;

      if (expiradasRows.length > 0) {
        const ids = expiradasRows.map((r: any) => r.empresa_id);
        await sql`
          UPDATE empresas
          SET status_assinatura = 'TRIAL_EXPIRADO', updated_at = NOW()
          WHERE id = ANY(${ids}::uuid[])
            AND status_assinatura = 'TRIAL'
            AND is_deleted = FALSE
        `;
      }

      const ativos = await sql`
        SELECT
          a.empresa_id,
          a.trial_fim,
          a.ultimo_aviso_trial_enviado,
          e.nome_fantasia,
          u.email AS email_dono,
          u.nome AS nome_dono
        FROM assinaturas a
        JOIN empresas e ON e.id = a.empresa_id AND e.is_deleted = FALSE
        JOIN usuarios u ON u.empresa_id = a.empresa_id AND u.role = 'DONO' AND u.is_deleted = FALSE
        WHERE a.status = 'TRIAL'
          AND a.trial_fim IS NOT NULL
          AND a.trial_fim >= NOW()
          AND a.is_deleted = FALSE
      `;

      const agoraMs = Date.now();
      const marcos = [7, 3, 1, 0];
      const avisosElegiveis: Array<{
        empresaId: string;
        nomeFantasia: string;
        emailDono: string;
        nomeDono: string;
        trialFim: string;
        diasRestantes: number;
        marcoAviso: number;
      }> = [];

      for (const row of ativos) {
        const fim = new Date(row.trial_fim);
        const diasRestantes = Math.max(
          0,
          Math.ceil((fim.getTime() - agoraMs) / (24 * 60 * 60 * 1000))
        );
        const marco = marcos.find((m) => diasRestantes <= m && diasRestantes >= Math.max(0, m - 1));
        if (marco !== undefined && row.ultimo_aviso_trial_enviado !== marco) {
          avisosElegiveis.push({
            empresaId: row.empresa_id,
            nomeFantasia: row.nome_fantasia,
            emailDono: row.email_dono,
            nomeDono: row.nome_dono,
            trialFim: fim.toISOString(),
            diasRestantes,
            marcoAviso: marco,
          });
        }
      }

      return {
        expiradas: expiradasRows.length,
        avisosElegiveis,
      };
    });
  }

  static async marcarAvisoTrialEnviado(empresaId: string, marcoAviso: number): Promise<void> {
    await withTenantContext(empresaId, async (sql) => {
      await sql`
        UPDATE assinaturas
        SET ultimo_aviso_trial_enviado = ${marcoAviso}, updated_at = NOW()
        WHERE empresa_id = ${empresaId} AND is_deleted = FALSE
      `;
    });
  }
}
