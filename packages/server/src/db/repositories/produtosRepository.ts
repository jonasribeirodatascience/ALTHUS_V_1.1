/**
 * ALTHUS by DATALIS — Repositório de Produtos (Supabase & PostgreSQL)
 *
 * Implementa as diretrizes da skill supabase-postgres-best-practices e Regras 1 e 3:
 * - Isolamento Multi-Tenant na Fonte via withTenantContext (RLS ativo em transação SQL)
 * - Filtros com index scan em empresa_id e idx_produtos_active (WHERE is_deleted = FALSE)
 * - Soft Delete por padrão (Regra 1)
 * - Tipos monetários validados com Decimal.js / roundCurrency
 */

import { ProdutoDTO, roundCurrency, validarValorReceita } from '@althus/shared';
import { withTenantContext } from '../supabase.js';

export class ProdutosRepository {
  /**
   * Lista todos os produtos ativos da empresa especificada respeitando RLS na fonte
   */
  static async listar(empresaId: string): Promise<ProdutoDTO[]> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT
          p.id,
          p.empresa_id,
          p.nome,
          p.categoria,
          p.codigo_barras,
          p.unidade,
          p.custo_unitario,
          p.preco_venda,
          p.estoque_atual,
          p.estoque_minimo,
          p.ativo,
          p.possui_variacoes,
          p.created_at,
          p.updated_at,
          p.is_deleted,
          p.deleted_at,
          COALESCE(
            json_agg(
              json_build_object(
                'id', v.id,
                'produto_id', v.produto_id,
                'empresa_id', v.empresa_id,
                'tamanho', v.tamanho,
                'cor', v.cor,
                'codigo_barras', v.codigo_barras,
                'custo_unitario_proprio', v.custo_unitario_proprio,
                'preco_venda_proprio', v.preco_venda_proprio,
                'estoque_atual', v.estoque_atual,
                'estoque_minimo', v.estoque_minimo,
                'ativo', v.ativo
              )
            ) FILTER (WHERE v.id IS NOT NULL AND v.is_deleted = FALSE),
            '[]'::json
          ) AS variacoes
        FROM produtos p
        LEFT JOIN produto_variacoes v
          ON v.produto_id = p.id
          AND v.empresa_id = p.empresa_id
          AND v.is_deleted = FALSE
        WHERE p.empresa_id = ${empresaId}
          AND p.is_deleted = FALSE
        GROUP BY p.id
        ORDER BY p.nome ASC
      `;

      return rows.map((row: any) => ({
        id: row.id,
        empresaId: row.empresa_id,
        nome: row.nome,
        categoria: row.categoria,
        codigoBarras: row.codigo_barras || undefined,
        unidade: row.unidade,
        custoUnitario: roundCurrency(Number(row.custo_unitario)),
        precoVenda: roundCurrency(Number(row.preco_venda)),
        estoqueAtual: Number(row.estoque_atual),
        estoqueMinimo: Number(row.estoque_minimo),
        ativo: row.ativo,
        possuiVariacoes: row.possui_variacoes,
        createdAt: new Date(row.created_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString(),
        variacoes: (row.variacoes || []).map((v: any) => ({
          id: v.id,
          produtoId: v.produto_id,
          empresaId: v.empresa_id,
          tamanho: v.tamanho,
          cor: v.cor,
          codigoBarras: v.codigo_barras || undefined,
          custoEfetivo:
            v.custo_unitario_proprio !== null && v.custo_unitario_proprio !== undefined
              ? roundCurrency(Number(v.custo_unitario_proprio))
              : roundCurrency(Number(row.custo_unitario)),
          precoEfetivo:
            v.preco_venda_proprio !== null && v.preco_venda_proprio !== undefined
              ? roundCurrency(Number(v.preco_venda_proprio))
              : roundCurrency(Number(row.preco_venda)),
          estoqueAtual: Number(v.estoque_atual),
          estoqueMinimo: Number(v.estoque_minimo),
          ativo: v.ativo,
        })),
      }));
    });
  }

  /**
   * Cria um novo produto e suas variações em transação atômica com RLS
   */
  static async criar(
    empresaId: string,
    produto: Omit<ProdutoDTO, 'id' | 'empresaId' | 'createdAt' | 'updatedAt'>
  ): Promise<ProdutoDTO> {
    validarValorReceita(produto.custoUnitario);
    validarValorReceita(produto.precoVenda);

    const custo = roundCurrency(produto.custoUnitario);
    const preco = roundCurrency(produto.precoVenda);

    return withTenantContext(empresaId, async (sql) => {
      const [inserted] = await sql`
        INSERT INTO produtos (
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
          possui_variacoes
        ) VALUES (
          ${empresaId},
          ${produto.nome},
          ${produto.categoria},
          ${produto.codigoBarras || null},
          ${produto.unidade},
          ${custo},
          ${preco},
          ${produto.estoqueAtual},
          ${produto.estoqueMinimo},
          ${produto.ativo ?? true},
          ${produto.possuiVariacoes ?? false}
        )
        RETURNING *
      `;

      const variacoesCriadas: any[] = [];
      if (produto.possuiVariacoes && produto.variacoes && produto.variacoes.length > 0) {
        for (const v of produto.variacoes) {
          const [vRow] = await sql`
            INSERT INTO produto_variacoes (
              produto_id,
              empresa_id,
              tamanho,
              cor,
              codigo_barras,
              custo_unitario_proprio,
              preco_venda_proprio,
              estoque_atual,
              estoque_minimo,
              ativo
            ) VALUES (
              ${inserted.id},
              ${empresaId},
              ${v.tamanho},
              ${v.cor},
              ${v.codigoBarras || null},
              ${v.custoEfetivo ?? null},
              ${v.precoEfetivo ?? null},
              ${v.estoqueAtual},
              ${v.estoqueMinimo},
              ${v.ativo ?? true}
            )
            RETURNING *
          `;
          variacoesCriadas.push({
            id: vRow.id,
            produtoId: vRow.produto_id,
            empresaId: vRow.empresa_id,
            tamanho: vRow.tamanho,
            cor: vRow.cor,
            codigoBarras: vRow.codigo_barras || undefined,
            custoEfetivo: vRow.custo_unitario_proprio ? roundCurrency(Number(vRow.custo_unitario_proprio)) : custo,
            precoEfetivo: vRow.preco_venda_proprio ? roundCurrency(Number(vRow.preco_venda_proprio)) : preco,
            estoqueAtual: Number(vRow.estoque_atual),
            estoqueMinimo: Number(vRow.estoque_minimo),
            ativo: vRow.ativo,
          });
        }
      }

      return {
        id: inserted.id,
        empresaId: inserted.empresa_id,
        nome: inserted.nome,
        categoria: inserted.categoria,
        codigoBarras: inserted.codigo_barras || undefined,
        unidade: inserted.unidade,
        custoUnitario: roundCurrency(Number(inserted.custo_unitario)),
        precoVenda: roundCurrency(Number(inserted.preco_venda)),
        estoqueAtual: Number(inserted.estoque_atual),
        estoqueMinimo: Number(inserted.estoque_minimo),
        ativo: inserted.ativo,
        possuiVariacoes: inserted.possui_variacoes,
        variacoes: variacoesCriadas,
        createdAt: new Date(inserted.created_at).toISOString(),
        updatedAt: new Date(inserted.updated_at).toISOString(),
      };
    });
  }

  /**
   * Atualiza preço, custo, categoria, nome, código de barras, unidade ou estoque mínimo de um produto.
   * Preserva o histórico de vendas anteriores (que gravam snapshots próprios).
   */
  static async atualizar(
    empresaId: string,
    produtoId: string,
    dados: Partial<
      Pick<
        ProdutoDTO,
        | 'nome'
        | 'categoria'
        | 'codigoBarras'
        | 'unidade'
        | 'custoUnitario'
        | 'precoVenda'
        | 'estoqueAtual'
        | 'estoqueMinimo'
        | 'ativo'
      >
    >
  ): Promise<ProdutoDTO> {
    if (dados.custoUnitario !== undefined) {
      validarValorReceita(dados.custoUnitario);
    }
    if (dados.precoVenda !== undefined) {
      validarValorReceita(dados.precoVenda);
      if (roundCurrency(dados.precoVenda) <= 0) {
        throw new Error('O preço de venda deve ser maior que zero.');
      }
    }
    if (dados.estoqueAtual !== undefined && dados.estoqueAtual < 0) {
      throw new Error('O estoque atual não pode ser negativo.');
    }
    if (dados.estoqueMinimo !== undefined && dados.estoqueMinimo < 0) {
      throw new Error('O estoque mínimo não pode ser negativo.');
    }

    const custo =
      dados.custoUnitario !== undefined ? roundCurrency(dados.custoUnitario) : null;
    const preco =
      dados.precoVenda !== undefined ? roundCurrency(dados.precoVenda) : null;
    const nomeLimpo = dados.nome !== undefined ? dados.nome.trim() : null;
    if (nomeLimpo !== null && nomeLimpo.length < 2) {
      throw new Error('Informe um nome válido para o produto (mínimo 2 caracteres).');
    }
    const categoriaLimpa = dados.categoria !== undefined ? dados.categoria.trim() : null;
    const atualizarCodigoBarras = dados.codigoBarras !== undefined;
    const codigoBarrasVal = dados.codigoBarras ? dados.codigoBarras.trim() : null;

    return withTenantContext(empresaId, async (sql) => {
      const [updated] = await sql`
        UPDATE produtos
        SET
          nome = COALESCE(${nomeLimpo}, nome),
          categoria = COALESCE(${categoriaLimpa}, categoria),
          codigo_barras = CASE WHEN ${atualizarCodigoBarras} THEN ${codigoBarrasVal} ELSE codigo_barras END,
          unidade = COALESCE(${dados.unidade ?? null}, unidade),
          custo_unitario = COALESCE(${custo}, custo_unitario),
          preco_venda = COALESCE(${preco}, preco_venda),
          estoque_atual = COALESCE(${dados.estoqueAtual ?? null}, estoque_atual),
          estoque_minimo = COALESCE(${dados.estoqueMinimo ?? null}, estoque_minimo),
          ativo = COALESCE(${dados.ativo ?? null}, ativo),
          version = version + 1,
          updated_at = NOW()
        WHERE id = ${produtoId}
          AND empresa_id = ${empresaId}
          AND is_deleted = FALSE
        RETURNING *
      `;

      if (!updated) {
        throw new Error('Produto não encontrado.');
      }

      const variacoesRows = await sql`
        SELECT *
        FROM produto_variacoes
        WHERE produto_id = ${produtoId}
          AND empresa_id = ${empresaId}
          AND is_deleted = FALSE
      `;

      const custoAtual = roundCurrency(Number(updated.custo_unitario));
      const precoAtual = roundCurrency(Number(updated.preco_venda));

      return {
        id: updated.id,
        empresaId: updated.empresa_id,
        nome: updated.nome,
        categoria: updated.categoria,
        codigoBarras: updated.codigo_barras || undefined,
        unidade: updated.unidade,
        custoUnitario: custoAtual,
        precoVenda: precoAtual,
        estoqueAtual: Number(updated.estoque_atual),
        estoqueMinimo: Number(updated.estoque_minimo),
        ativo: updated.ativo,
        possuiVariacoes: updated.possui_variacoes,
        createdAt: new Date(updated.created_at).toISOString(),
        updatedAt: new Date(updated.updated_at).toISOString(),
        variacoes: variacoesRows.map((v: any) => ({
          id: v.id,
          produtoId: v.produto_id,
          empresaId: v.empresa_id,
          tamanho: v.tamanho,
          cor: v.cor,
          codigoBarras: v.codigo_barras || undefined,
          custoEfetivo:
            v.custo_unitario_proprio !== null && v.custo_unitario_proprio !== undefined
              ? roundCurrency(Number(v.custo_unitario_proprio))
              : custoAtual,
          precoEfetivo:
            v.preco_venda_proprio !== null && v.preco_venda_proprio !== undefined
              ? roundCurrency(Number(v.preco_venda_proprio))
              : precoAtual,
          estoqueAtual: Number(v.estoque_atual),
          estoqueMinimo: Number(v.estoque_minimo),
          ativo: v.ativo,
        })),
      };
    });
  }

  /**
   * Repõe estoque de produto (ou variação) e grava movimento de estoque em transação ACID
   */
  static async reporEstoque(
    empresaId: string,
    usuarioId: string,
    produtoId: string,
    quantidade: number,
    variacaoId?: string,
    motivo = 'Reposição manual de estoque'
  ): Promise<{ estoqueAtual: number }> {
    if (quantidade <= 0) {
      throw new Error('Quantidade de reposição deve ser positiva.');
    }

    return withTenantContext(empresaId, async (sql) => {
      let novoEstoque = 0;

      if (variacaoId) {
        const [vRow] = await sql`
          UPDATE produto_variacoes
          SET estoque_atual = estoque_atual + ${quantidade}, updated_at = NOW()
          WHERE id = ${variacaoId}
            AND produto_id = ${produtoId}
            AND empresa_id = ${empresaId}
            AND is_deleted = FALSE
          RETURNING estoque_atual
        `;
        if (!vRow) throw new Error('Variação de produto não encontrada.');
        novoEstoque = Number(vRow.estoque_atual);
      } else {
        const [pRow] = await sql`
          UPDATE produtos
          SET estoque_atual = estoque_atual + ${quantidade}, updated_at = NOW()
          WHERE id = ${produtoId}
            AND empresa_id = ${empresaId}
            AND is_deleted = FALSE
          RETURNING estoque_atual
        `;
        if (!pRow) throw new Error('Produto não encontrado.');
        novoEstoque = Number(pRow.estoque_atual);
      }

      await sql`
        INSERT INTO movimentos_estoque (empresa_id, usuario_id, produto_id, variacao_id, tipo, quantidade, motivo)
        VALUES (${empresaId}, ${usuarioId}, ${produtoId}, ${variacaoId || null}, 'ENTRADA_MANUAL', ${quantidade}, ${motivo})
      `;

      return { estoqueAtual: novoEstoque };
    });
  }

  /**
   * Executa Soft Delete em um produto (Regra 1 - Salvaguarda Destrutiva)
   */
  static async softDelete(empresaId: string, produtoId: string): Promise<boolean> {
    return withTenantContext(empresaId, async (sql) => {
      await sql`
        UPDATE produtos
        SET
          is_deleted = TRUE,
          deleted_at = NOW(),
          ativo = FALSE,
          updated_at = NOW()
        WHERE id = ${produtoId}
          AND empresa_id = ${empresaId}
      `;
      return true;
    });
  }
}
