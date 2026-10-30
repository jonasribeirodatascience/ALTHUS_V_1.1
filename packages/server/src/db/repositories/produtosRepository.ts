/**
 * ALTHUS by DATALIS — Repositório de Produtos (Supabase & PostgreSQL)
 * 
 * Implementa as diretrizes da skill supabase-postgres-best-practices:
 * - Filtros com index scan em empresa_id e idx_produtos_active (WHERE is_deleted = FALSE)
 * - Soft Delete por padrão (Regra 1)
 * - Tipos monetários em DECIMAL(15,2)
 */

import { ProdutoDTO } from '@althus/shared';
import { getSupabaseAdmin } from '../supabase.js';

export class ProdutosRepository {
  /**
   * Lista todos os produtos ativos da empresa especificada
   */
  static async listar(empresaId: string): Promise<ProdutoDTO[]> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('produtos')
      .select(`
        id,
        empresa_id,
        nome,
        categoria,
        codigo_barras,
        unidade,
        custo_unitario,
        preco_venda,
        estoque_atual,
        estoque_minimo,
        ativo,
        possui_variacoes,
        created_at,
        updated_at,
        is_deleted,
        deleted_at,
        variacoes:produto_variacoes(*)
      `)
      .eq('empresa_id', empresaId)
      .eq('is_deleted', false);

    if (error) {
      throw new Error(`Erro ao listar produtos do Supabase: ${error.message}`);
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      empresaId: row.empresa_id,
      nome: row.nome,
      categoria: row.categoria,
      codigoBarras: row.codigo_barras,
      unidade: row.unidade,
      custoUnitario: Number(row.custo_unitario),
      precoVenda: Number(row.preco_venda),
      estoqueAtual: Number(row.estoque_atual),
      estoqueMinimo: Number(row.estoque_minimo),
      ativo: row.ativo,
      possuiVariacoes: row.possui_variacoes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      variacoes: (row.variacoes || []).map((v: any) => ({
        id: v.id,
        produtoId: v.produto_id,
        empresaId: v.empresa_id,
        tamanho: v.tamanho,
        cor: v.cor,
        codigoBarras: v.codigo_barras,
        custoEfetivo: v.custo_unitario_proprio ? Number(v.custo_unitario_proprio) : Number(row.custo_unitario),
        precoEfetivo: v.preco_venda_proprio ? Number(v.preco_venda_proprio) : Number(row.preco_venda),
        estoqueAtual: Number(v.estoque_atual),
        estoqueMinimo: Number(v.estoque_minimo),
        ativo: v.ativo,
      })),
    }));
  }

  /**
   * Cria um novo produto no Supabase
   */
  static async criar(
    empresaId: string,
    produto: Omit<ProdutoDTO, 'id' | 'empresaId' | 'createdAt' | 'updatedAt'>
  ): Promise<ProdutoDTO> {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('produtos')
      .insert({
        empresa_id: empresaId,
        nome: produto.nome,
        categoria: produto.categoria,
        codigo_barras: produto.codigoBarras || null,
        unidade: produto.unidade,
        custo_unitario: produto.custoUnitario,
        preco_venda: produto.precoVenda,
        estoque_atual: produto.estoqueAtual,
        estoque_minimo: produto.estoqueMinimo,
        ativo: produto.ativo ?? true,
        possui_variacoes: produto.possuiVariacoes ?? false,
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Erro ao criar produto no Supabase: ${error.message}`);
    }

    return {
      id: data.id,
      empresaId: data.empresa_id,
      nome: data.nome,
      categoria: data.categoria,
      codigoBarras: data.codigo_barras,
      unidade: data.unidade,
      custoUnitario: Number(data.custo_unitario),
      precoVenda: Number(data.preco_venda),
      estoqueAtual: Number(data.estoque_atual),
      estoqueMinimo: Number(data.estoque_minimo),
      ativo: data.ativo,
      possuiVariacoes: data.possui_variacoes,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  /**
   * Executa Soft Delete em um produto (Regra 1 - Salvaguarda Destrutiva)
   */
  static async softDelete(empresaId: string, produtoId: string): Promise<boolean> {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from('produtos')
      .update({
        is_deleted: true,
        deleted_at: new Date().toISOString(),
        ativo: false,
      })
      .eq('id', produtoId)
      .eq('empresa_id', empresaId);

    if (error) {
      throw new Error(`Erro ao arquivar produto (Soft Delete): ${error.message}`);
    }
    return true;
  }
}
