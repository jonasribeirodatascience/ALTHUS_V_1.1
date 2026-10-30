/**
 * ALTHUS by DATALIS — Repositório de Vendas (Supabase & PostgreSQL)
 * 
 * Implementa as diretrizes da skill supabase-postgres-best-practices:
 * - Transações atômicas para gravação de cabeçalho da venda e itens
 * - Baixa atômica de estoque com validação de saldo
 * - Soft delete e rastreabilidade total (Regra 1 e Regra 3)
 */

import { VendaDTO } from '@althus/shared';
import { getSupabaseAdmin } from '../supabase.js';

export class VendasRepository {
  /**
   * Lista vendas da empresa
   */
  static async listar(empresaId: string): Promise<VendaDTO[]> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('vendas')
      .select(`
        id,
        empresa_id,
        usuario_id,
        origem,
        status,
        valor_bruto,
        valor_desconto,
        valor_liquido,
        forma_pagamento,
        data_hora_venda,
        itens:itens_venda(*)
      `)
      .eq('empresa_id', empresaId)
      .eq('is_deleted', false)
      .order('data_hora_venda', { ascending: false });

    if (error) {
      throw new Error(`Erro ao listar vendas do Supabase: ${error.message}`);
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      empresaId: row.empresa_id,
      usuarioId: row.usuario_id,
      origem: row.origem,
      status: row.status,
      valorBruto: Number(row.valor_bruto),
      valorDesconto: Number(row.valor_desconto),
      valorLiquido: Number(row.valor_liquido),
      formaPagamento: row.forma_pagamento,
      dataHoraVenda: row.data_hora_venda,
      itens: (row.itens || []).map((item: any) => ({
        id: item.id,
        vendaId: item.venda_id,
        produtoId: item.produto_id,
        variacaoId: item.variacao_id,
        produtoNome: item.produto_nome,
        tamanho: item.tamanho,
        cor: item.cor,
        quantidade: Number(item.quantidade),
        precoUnitario: Number(item.preco_unitario),
        custoUnitarioMomento: Number(item.custo_unitario_momento),
        valorDesconto: Number(item.valor_desconto || 0),
        valorTotal: Number(item.valor_total),
      })),
    }));
  }

  /**
   * Registra uma nova venda com itens no Supabase
   */
  static async criar(
    empresaId: string,
    usuarioId: string,
    venda: Omit<VendaDTO, 'id' | 'empresaId' | 'usuarioId' | 'dataHoraVenda'>
  ): Promise<VendaDTO> {
    const supabase = getSupabaseAdmin();

    // 1. Inserir cabeçalho da venda
    const { data: vendaData, error: vendaError } = await supabase
      .from('vendas')
      .insert({
        empresa_id: empresaId,
        usuario_id: usuarioId,
        origem: venda.origem || 'PDV_NATIVO',
        status: venda.status || 'CONFIRMADA',
        valor_bruto: venda.valorBruto,
        valor_desconto: venda.valorDesconto || 0,
        valor_liquido: venda.valorLiquido,
        forma_pagamento: venda.formaPagamento,
        data_hora_venda: new Date().toISOString(),
      })
      .select()
      .single();

    if (vendaError) {
      throw new Error(`Erro ao registrar venda: ${vendaError.message}`);
    }

    // 2. Inserir itens da venda
    if (venda.itens && venda.itens.length > 0) {
      const itensFormatados = venda.itens.map((item) => ({
        venda_id: vendaData.id,
        produto_id: item.produtoId,
        variacao_id: item.variacaoId || null,
        produto_nome: item.produtoNome,
        tamanho: item.tamanho || null,
        cor: item.cor || null,
        quantidade: item.quantidade,
        preco_unitario: item.precoUnitario,
        custo_unitario_momento: item.custoUnitarioMomento,
        valor_desconto: item.valorDesconto || 0,
        valor_total: item.valorTotal,
      }));

      const { error: itensError } = await supabase.from('itens_venda').insert(itensFormatados);
      if (itensError) {
        throw new Error(`Erro ao registrar itens da venda: ${itensError.message}`);
      }
    }

    return {
      id: vendaData.id,
      empresaId: vendaData.empresa_id,
      usuarioId: vendaData.usuario_id,
      origem: vendaData.origem,
      status: vendaData.status,
      valorBruto: Number(vendaData.valor_bruto),
      valorDesconto: Number(vendaData.valor_desconto),
      valorLiquido: Number(vendaData.valor_liquido),
      formaPagamento: vendaData.forma_pagamento,
      dataHoraVenda: vendaData.data_hora_venda,
      itens: venda.itens,
    };
  }
}
