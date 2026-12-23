/**
 * ALTHUS by DATALIS — Repositório de Vendas (Supabase & PostgreSQL)
 *
 * Implementa as diretrizes da skill supabase-postgres-best-practices e Regras 1 e 3:
 * - Transação ACID única (withTenantContext) para cabeçalho da venda, itens, baixa de estoque,
 *   histórico de movimentação e geração de título a receber (fiado)
 * - Isolamento Multi-Tenant na Fonte (RLS ativo)
 * - Soft delete e rastreabilidade total (Regra 1 e Regra 3)
 */

import { VendaDTO, roundCurrency, validarValorReceita } from '@althus/shared';
import { withTenantContext } from '../supabase.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class VendasRepository {
  /**
   * Lista vendas da empresa respeitando RLS na fonte
   */
  static async listar(empresaId: string): Promise<VendaDTO[]> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT
          v.id,
          v.empresa_id,
          v.usuario_id,
          v.cliente_id,
          v.origem,
          v.status,
          v.valor_bruto,
          v.valor_desconto,
          v.valor_liquido,
          v.forma_pagamento,
          v.data_hora_venda,
          v.motivo_cancelamento,
          COALESCE(
            json_agg(
              json_build_object(
                'id', i.id,
                'venda_id', i.venda_id,
                'produto_id', i.produto_id,
                'variacao_id', i.variacao_id,
                'produto_nome', i.produto_nome,
                'tamanho', i.tamanho,
                'cor', i.cor,
                'quantidade', i.quantidade,
                'preco_unitario', i.preco_unitario,
                'custo_unitario_momento', i.custo_unitario_momento,
                'valor_desconto', i.valor_desconto,
                'valor_total', i.valor_total
              )
            ) FILTER (WHERE i.id IS NOT NULL),
            '[]'::json
          ) AS itens
        FROM vendas v
        LEFT JOIN itens_venda i ON i.venda_id = v.id
        WHERE v.empresa_id = ${empresaId}
          AND v.is_deleted = FALSE
        GROUP BY v.id
        ORDER BY v.data_hora_venda DESC
      `;

      return rows.map((row: any) => ({
        id: row.id,
        empresaId: row.empresa_id,
        usuarioId: row.usuario_id,
        clienteId: row.cliente_id || undefined,
        origem: row.origem,
        status: row.status,
        valorBruto: roundCurrency(Number(row.valor_bruto)),
        valorDesconto: roundCurrency(Number(row.valor_desconto)),
        valorLiquido: roundCurrency(Number(row.valor_liquido)),
        formaPagamento: row.forma_pagamento,
        dataHoraVenda: new Date(row.data_hora_venda).toISOString(),
        motivoCancelamento: row.motivo_cancelamento || undefined,
        itens: (row.itens || []).map((item: any) => ({
          id: item.id,
          vendaId: item.venda_id,
          produtoId: item.produto_id,
          variacaoId: item.variacao_id || undefined,
          produtoNome: item.produto_nome,
          tamanho: item.tamanho || undefined,
          cor: item.cor || undefined,
          quantidade: Number(item.quantidade),
          precoUnitario: roundCurrency(Number(item.preco_unitario)),
          custoUnitarioMomento: roundCurrency(Number(item.custo_unitario_momento)),
          valorDesconto: roundCurrency(Number(item.valor_desconto || 0)),
          valorTotal: roundCurrency(Number(item.valor_total)),
        })),
      }));
    });
  }

  /**
   * Registra uma nova venda com itens, baixa de estoque, movimento de estoque
   * e título a receber (se venda a prazo) em uma única transação ACID.
   */
  static async criar(
    empresaId: string,
    usuarioId: string,
    venda: Omit<VendaDTO, 'id' | 'empresaId' | 'usuarioId' | 'dataHoraVenda'> & {
      dataHoraVenda?: string;
      clienteNome?: string;
      clienteTelefone?: string;
      baixarEstoque?: boolean;
    }
  ): Promise<VendaDTO> {
    validarValorReceita(venda.valorBruto);
    validarValorReceita(venda.valorLiquido);

    const valorBruto = roundCurrency(venda.valorBruto);
    const valorDesconto = roundCurrency(venda.valorDesconto || 0);
    const valorLiquido = roundCurrency(venda.valorLiquido);
    const dataHoraVendaIso = venda.dataHoraVenda || new Date().toISOString();
    const deveBaixarEstoque = venda.baixarEstoque !== false;
    const clienteIdValido =
      typeof venda.clienteId === 'string' && UUID_REGEX.test(venda.clienteId.trim())
        ? venda.clienteId.trim()
        : null;

    return withTenantContext(
      empresaId,
      async (sql) => {
        // 1. Inserir cabeçalho da venda
        const [vendaData] = await sql`
          INSERT INTO vendas (
            empresa_id,
            usuario_id,
            cliente_id,
            origem,
            status,
            valor_bruto,
            valor_desconto,
            valor_liquido,
            forma_pagamento,
            data_hora_venda
          ) VALUES (
            ${empresaId},
            ${usuarioId},
            ${clienteIdValido},
            ${venda.origem || 'PDV_NATIVO'},
            ${venda.status || 'CONFIRMADA'},
            ${valorBruto},
            ${valorDesconto},
            ${valorLiquido},
            ${venda.formaPagamento},
            ${dataHoraVendaIso}
          )
          RETURNING *
        `;

        // 2. Inserir itens da venda, baixar estoque e gravar movimento de estoque na mesma transação
        if (venda.itens && venda.itens.length > 0) {
          for (const item of venda.itens) {
            const precoUnit = roundCurrency(item.precoUnitario);
            const custoUnit = roundCurrency(item.custoUnitarioMomento);
            const descItem = roundCurrency(item.valorDesconto || 0);
            const totalItem = roundCurrency(item.valorTotal);

            await sql`
              INSERT INTO itens_venda (
                venda_id,
                produto_id,
                variacao_id,
                produto_nome,
                tamanho,
                cor,
                quantidade,
                preco_unitario,
                custo_unitario_momento,
                valor_desconto,
                valor_total
              ) VALUES (
                ${vendaData.id},
                ${item.produtoId},
                ${item.variacaoId || null},
                ${item.produtoNome || ''},
                ${item.tamanho || null},
                ${item.cor || null},
                ${item.quantidade},
                ${precoUnit},
                ${custoUnit},
                ${descItem},
                ${totalItem}
              )
            `;

            if (deveBaixarEstoque) {
              if (item.variacaoId) {
                await sql`
                  UPDATE produto_variacoes
                  SET
                    estoque_atual = estoque_atual - ${item.quantidade},
                    updated_at = NOW()
                  WHERE id = ${item.variacaoId}
                    AND empresa_id = ${empresaId}
                `;
              } else {
                await sql`
                  UPDATE produtos
                  SET
                    estoque_atual = estoque_atual - ${item.quantidade},
                    updated_at = NOW()
                  WHERE id = ${item.produtoId}
                    AND empresa_id = ${empresaId}
                `;
              }

              await sql`
                INSERT INTO movimentos_estoque (
                  empresa_id,
                  usuario_id,
                  produto_id,
                  variacao_id,
                  tipo,
                  quantidade,
                  custo_unitario,
                  motivo
                ) VALUES (
                  ${empresaId},
                  ${usuarioId},
                  ${item.produtoId},
                  ${item.variacaoId || null},
                  'VENDA',
                  ${-Math.abs(Number(item.quantidade))},
                  ${custoUnit},
                  ${venda.origem === 'IMPORTACAO' ? `Importação Planilha #${vendaData.id}` : `Venda PDV #${vendaData.id}`}
                )
              `;
            }
          }
        }

        // 3. Se for venda a prazo (fiado), registra o título a receber atomicamente
        if (venda.formaPagamento === 'A_PRAZO') {
          await sql`
            INSERT INTO titulos_receber (
              venda_id,
              empresa_id,
              cliente_id,
              cliente_nome,
              cliente_telefone,
              valor_total,
              saldo_restante,
              data_venda,
              data_vencimento,
              status
            ) VALUES (
              ${vendaData.id},
              ${empresaId},
              ${clienteIdValido},
              ${venda.clienteNome || 'Cliente a Prazo'},
              ${venda.clienteTelefone || null},
              ${valorLiquido},
              ${valorLiquido},
              CURRENT_DATE,
              (CURRENT_DATE + INTERVAL '30 days')::date,
              'ABERTO'
            )
          `;
        }

        return {
          id: vendaData.id,
          empresaId: vendaData.empresa_id,
          usuarioId: vendaData.usuario_id,
          clienteId: vendaData.cliente_id || undefined,
          origem: vendaData.origem,
          status: vendaData.status,
          valorBruto: roundCurrency(Number(vendaData.valor_bruto)),
          valorDesconto: roundCurrency(Number(vendaData.valor_desconto)),
          valorLiquido: roundCurrency(Number(vendaData.valor_liquido)),
          formaPagamento: vendaData.forma_pagamento,
          dataHoraVenda: new Date(vendaData.data_hora_venda).toISOString(),
          itens: venda.itens,
        };
      },
      usuarioId
    );
  }

  /**
   * Cancela uma venda confirmada e estorna o estoque de todos os itens na mesma transação ACID
   */
  static async cancelar(
    empresaId: string,
    usuarioId: string,
    vendaId: string,
    motivo: string
  ): Promise<boolean> {
    return withTenantContext(
      empresaId,
      async (sql) => {
        const [venda] = await sql`
          SELECT id, status
          FROM vendas
          WHERE id = ${vendaId}
            AND empresa_id = ${empresaId}
          FOR UPDATE
        `;

        if (!venda || venda.status === 'CANCELADA') {
          return false;
        }

        const itens = await sql`
          SELECT produto_id, variacao_id, quantidade, custo_unitario_momento
          FROM itens_venda
          WHERE venda_id = ${vendaId}
        `;

        for (const item of itens) {
          if (item.variacao_id) {
            await sql`
              UPDATE produto_variacoes
              SET
                estoque_atual = estoque_atual + ${item.quantidade},
                updated_at = NOW()
              WHERE id = ${item.variacao_id}
                AND empresa_id = ${empresaId}
            `;
          } else {
            await sql`
              UPDATE produtos
              SET
                estoque_atual = estoque_atual + ${item.quantidade},
                updated_at = NOW()
              WHERE id = ${item.produto_id}
                AND empresa_id = ${empresaId}
            `;
          }

          await sql`
            INSERT INTO movimentos_estoque (
              empresa_id,
              usuario_id,
              produto_id,
              variacao_id,
              tipo,
              quantidade,
              custo_unitario,
              motivo
            ) VALUES (
              ${empresaId},
              ${usuarioId},
              ${item.produto_id},
              ${item.variacao_id || null},
              'DEVOLUCAO',
              ${Math.abs(Number(item.quantidade))},
              ${item.custo_unitario_momento},
              ${`Estorno de cancelamento da venda #${vendaId}: ${motivo}`}
            )
          `;
        }

        await sql`
          UPDATE vendas
          SET
            status = 'CANCELADA',
            motivo_cancelamento = ${motivo}
          WHERE id = ${vendaId}
            AND empresa_id = ${empresaId}
        `;

        await sql`
          UPDATE titulos_receber
          SET
            status = 'CANCELADO',
            saldo_restante = 0,
            is_deleted = TRUE,
            deleted_at = NOW(),
            updated_at = NOW()
          WHERE venda_id = ${vendaId}
            AND empresa_id = ${empresaId}
        `;

        return true;
      },
      usuarioId
    );
  }
}
