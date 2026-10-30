/**
 * ALTHUS by DATALIS — Repositório de Despesas (Supabase & PostgreSQL)
 * 
 * Implementa as diretrizes da skill supabase-postgres-best-practices:
 * - Filtros com index scan em empresa_id e status
 * - Soft delete com preservação de histórico contábil (Regra 1)
 */

import { DespesaDTO } from '@althus/shared';
import { getSupabaseAdmin } from '../supabase.js';

export class DespesasRepository {
  /**
   * Lista despesas ativas da empresa
   */
  static async listar(empresaId: string): Promise<DespesaDTO[]> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('despesas')
      .select(`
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
      `)
      .eq('empresa_id', empresaId)
      .eq('is_deleted', false)
      .order('data_vencimento', { ascending: true });

    if (error) {
      throw new Error(`Erro ao listar despesas do Supabase: ${error.message}`);
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      empresaId: row.empresa_id,
      descricao: row.descricao,
      tipo: row.tipo,
      categoria: row.categoria,
      valor: Number(row.valor),
      dataCompetencia: row.data_competencia,
      dataVencimento: row.data_vencimento,
      dataPagamento: row.data_pagamento || undefined,
      status: row.status,
      createdAt: row.created_at,
    }));
  }

  /**
   * Cria uma despesa no Supabase
   */
  static async criar(
    empresaId: string,
    despesa: Omit<DespesaDTO, 'id' | 'empresaId' | 'createdAt'>
  ): Promise<DespesaDTO> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('despesas')
      .insert({
        empresa_id: empresaId,
        descricao: despesa.descricao,
        tipo: despesa.tipo,
        categoria: despesa.categoria,
        valor: despesa.valor,
        data_competencia: despesa.dataCompetencia,
        data_vencimento: despesa.dataVencimento,
        data_pagamento: despesa.dataPagamento || null,
        status: despesa.status || 'PENDENTE',
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Erro ao criar despesa no Supabase: ${error.message}`);
    }

    return {
      id: data.id,
      empresaId: data.empresa_id,
      descricao: data.descricao,
      tipo: data.tipo,
      categoria: data.categoria,
      valor: Number(data.valor),
      dataCompetencia: data.data_competencia,
      dataVencimento: data.data_vencimento,
      dataPagamento: data.data_pagamento || undefined,
      status: data.status,
      createdAt: data.created_at,
    };
  }

  /**
   * Soft Delete de despesa (Regra 1)
   */
  static async softDelete(empresaId: string, despesaId: string): Promise<boolean> {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from('despesas')
      .update({
        is_deleted: true,
        deleted_at: new Date().toISOString(),
      })
      .eq('id', despesaId)
      .eq('empresa_id', empresaId);

    if (error) {
      throw new Error(`Erro ao arquivar despesa (Soft Delete): ${error.message}`);
    }
    return true;
  }
}
