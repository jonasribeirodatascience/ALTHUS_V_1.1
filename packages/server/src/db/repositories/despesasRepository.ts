/**
 * ALTHUS by DATALIS — Repositório de Despesas (Supabase & PostgreSQL)
 *
 * Implementa as diretrizes da skill supabase-postgres-best-practices e Regras 1 e 3:
 * - Isolamento Multi-Tenant na Fonte via withTenantContext (RLS ativo em transação SQL)
 * - Validação estrita de valor de despesa (> 0 com Decimal.js)
 * - Soft delete com preservação de histórico contábil (Regra 1)
 */

import { DespesaDTO, roundCurrency, validarValorDespesa } from '@althus/shared';
import { withTenantContext } from '../supabase.js';

/** Converte com segurança colunas DATE do PostgreSQL (Date ou string) para YYYY-MM-DD */
function toIsoDateString(val: unknown): string {
  if (!val) return '';
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? '' : val.toISOString().substring(0, 10);
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.substring(0, 10);
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().substring(0, 10);
}

export class DespesasRepository {
  /**
   * Lista despesas ativas da empresa respeitando RLS na fonte
   */
  static async listar(empresaId: string): Promise<DespesaDTO[]> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT
          id,
          empresa_id,
          descricao,
          tipo,
          categoria,
          valor,
          data_competencia,
          data_vencimento,
          data_pagamento,
          status,
          created_at
        FROM despesas
        WHERE empresa_id = ${empresaId}
          AND is_deleted = FALSE
        ORDER BY data_vencimento ASC
      `;

      return rows.map((row: any) => ({
        id: row.id,
        empresaId: row.empresa_id,
        descricao: row.descricao,
        tipo: row.tipo,
        categoria: row.categoria,
        valor: roundCurrency(Number(row.valor)),
        dataCompetencia: toIsoDateString(row.data_competencia),
        dataVencimento: toIsoDateString(row.data_vencimento),
        dataPagamento: row.data_pagamento ? toIsoDateString(row.data_pagamento) : undefined,
        status: row.status,
        createdAt: new Date(row.created_at).toISOString(),
      }));
    });
  }

  /**
   * Cria uma despesa no Supabase dentro do contexto transacional RLS da empresa
   */
  static async criar(
    empresaId: string,
    despesa: Omit<DespesaDTO, 'id' | 'empresaId' | 'createdAt'>
  ): Promise<DespesaDTO> {
    validarValorDespesa(despesa.valor);
    const valorFormatado = roundCurrency(despesa.valor);

    return withTenantContext(empresaId, async (sql) => {
      const [data] = await sql`
        INSERT INTO despesas (
          empresa_id,
          descricao,
          tipo,
          categoria,
          valor,
          data_competencia,
          data_vencimento,
          data_pagamento,
          status
        ) VALUES (
          ${empresaId},
          ${despesa.descricao},
          ${despesa.tipo},
          ${despesa.categoria},
          ${valorFormatado},
          ${despesa.dataCompetencia},
          ${despesa.dataVencimento},
          ${despesa.dataPagamento || null},
          ${despesa.status || 'PENDENTE'}
        )
        RETURNING *
      `;

      return {
        id: data.id,
        empresaId: data.empresa_id,
        descricao: data.descricao,
        tipo: data.tipo,
        categoria: data.categoria,
        valor: roundCurrency(Number(data.valor)),
        dataCompetencia: toIsoDateString(data.data_competencia),
        dataVencimento: toIsoDateString(data.data_vencimento),
        dataPagamento: data.data_pagamento ? toIsoDateString(data.data_pagamento) : undefined,
        status: data.status,
        createdAt: new Date(data.created_at).toISOString(),
      };
    });
  }

  /**
   * Atualiza uma despesa existente respeitando RLS e validação monetária
   */
  static async atualizar(
    empresaId: string,
    despesaId: string,
    despesa: Partial<Omit<DespesaDTO, 'id' | 'empresaId' | 'createdAt'>>
  ): Promise<DespesaDTO> {
    if (despesa.valor !== undefined) {
      validarValorDespesa(despesa.valor);
    }

    return withTenantContext(empresaId, async (sql) => {
      const [data] = await sql`
        UPDATE despesas
        SET
          descricao = COALESCE(${despesa.descricao ?? null}, descricao),
          tipo = COALESCE(${despesa.tipo ?? null}, tipo),
          categoria = COALESCE(${despesa.categoria ?? null}, categoria),
          valor = COALESCE(${despesa.valor !== undefined ? roundCurrency(despesa.valor) : null}, valor),
          data_competencia = COALESCE(${despesa.dataCompetencia ?? null}, data_competencia),
          data_vencimento = COALESCE(${despesa.dataVencimento ?? null}, data_vencimento),
          data_pagamento = COALESCE(${despesa.dataPagamento ?? null}, data_pagamento),
          status = COALESCE(${despesa.status ?? null}, status),
          version = version + 1,
          updated_at = NOW()
        WHERE id = ${despesaId}
          AND empresa_id = ${empresaId}
          AND is_deleted = FALSE
        RETURNING *
      `;
      if (!data) throw new Error('Despesa não encontrada.');

      return {
        id: data.id,
        empresaId: data.empresa_id,
        descricao: data.descricao,
        tipo: data.tipo,
        categoria: data.categoria,
        valor: roundCurrency(Number(data.valor)),
        dataCompetencia: toIsoDateString(data.data_competencia),
        dataVencimento: toIsoDateString(data.data_vencimento),
        dataPagamento: data.data_pagamento ? toIsoDateString(data.data_pagamento) : undefined,
        status: data.status,
        createdAt: new Date(data.created_at).toISOString(),
      };
    });
  }

  /**
   * Soft Delete de despesa (Regra 1)
   */
  static async softDelete(empresaId: string, despesaId: string): Promise<boolean> {
    return withTenantContext(empresaId, async (sql) => {
      await sql`
        UPDATE despesas
        SET
          is_deleted = TRUE,
          deleted_at = NOW(),
          updated_at = NOW()
        WHERE id = ${despesaId}
          AND empresa_id = ${empresaId}
      `;
      return true;
    });
  }
}
