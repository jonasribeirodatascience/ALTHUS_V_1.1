/**
 * ALTHUS by DATALIS — Repositórios Operacionais Multi-Tenant (Supabase & PostgreSQL)
 *
 * Agrupa os repositórios de persistência real com RLS na fonte (Regra 3),
 * Soft Delete universal (Regra 1) e precisão Decimal.js (Integridade Financeira):
 * - ClientesRepository (com AES-256-GCM + anonimização LGPD)
 * - ComprasRepository
 * - CaixaRepository (Fechamentos de Caixa)
 * - DevolucoesRepository
 * - TitulosReceberRepository (Fiado / Crediário)
 * - NfeRepository (Chaves NF-e + estoque + contas a pagar)
 * - AuditoriaRepository (Append-only)
 */

import {
  ClienteDTO,
  CompraDTO,
  Decimal,
  DevolucaoDTO,
  FechamentoCaixaDTO,
  FornecedorDTO,
  NfeCompraDTO,
  TituloReceberDTO,
  calcularAmortizacaoTitulo,
  cleanDocument,
  isValidDocument,
  roundCurrency,
  validarValorDespesa,
  validarValorReceita,
} from '@althus/shared';
import {
  decryptSensitive,
  encryptSensitive,
  generateBlindIndex,
} from '../../security/crypto.js';
import { withTenantContext } from '../supabase.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(val?: string | null): val is string {
  return typeof val === 'string' && UUID_REGEX.test(val.trim());
}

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

function maskDoc(doc: string): string {
  const clean = cleanDocument(doc);
  if (clean.length === 11) return `***.${clean.slice(3, 6)}.${clean.slice(6, 9)}-**`;
  if (clean.length === 14) return `**.***.${clean.slice(5, 8)}/0001-**`;
  return '—';
}

export class ClientesRepository {
  static async listar(empresaId: string): Promise<ClienteDTO[]> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT
          c.*,
          COALESCE((
            SELECT SUM(t.saldo_restante)
            FROM titulos_receber t
            WHERE t.cliente_id = c.id AND t.is_deleted = FALSE AND t.status IN ('ABERTO', 'PAGO_PARCIAL')
          ), 0) AS saldo_devedor,
          COALESCE((
            SELECT SUM(v.valor_liquido)
            FROM vendas v
            WHERE v.cliente_id = c.id AND v.is_deleted = FALSE AND v.status = 'CONFIRMADA'
          ), 0) AS total_comprado
        FROM clientes c
        WHERE c.empresa_id = ${empresaId}
          AND c.is_deleted = FALSE
        ORDER BY c.nome ASC
      `;

      return rows.map((row: any) => {
        let docMasked: string | undefined;
        if (row.documento_encrypted && !row.anonimizado) {
          try {
            docMasked = maskDoc(decryptSensitive(row.documento_encrypted));
          } catch {
            docMasked = undefined;
          }
        }
        return {
          id: row.id,
          empresaId: row.empresa_id,
          nome: row.nome,
          documentoMasked: docMasked,
          telefone: row.telefone || undefined,
          email: row.email || undefined,
          endereco: row.endereco || undefined,
          observacoes: row.observacoes || undefined,
          limiteCredito:
            row.limite_credito !== null && row.limite_credito !== undefined
              ? roundCurrency(Number(row.limite_credito))
              : undefined,
          saldoDevedor: roundCurrency(Number(row.saldo_devedor ?? 0)),
          totalComprado: roundCurrency(Number(row.total_comprado ?? 0)),
          possuiVendas: Number(row.total_comprado ?? 0) > 0,
          consentimentoLgpd: {
            aceito: Boolean(row.consentimento_lgpd_aceito),
            dataHora: new Date(row.consentimento_lgpd_data).toISOString(),
            finalidade: row.consentimento_lgpd_finalidade || 'Venda e cobrança',
            registradoPor: row.consentimento_lgpd_usuario_id || 'sistema',
          },
          anonimizado: Boolean(row.anonimizado),
          version: Number(row.version ?? 1),
          createdAt: new Date(row.created_at).toISOString(),
          updatedAt: new Date(row.updated_at).toISOString(),
        };
      });
    });
  }

  static async salvar(
    empresaId: string,
    usuarioId: string,
    input: {
      id?: string;
      nome: string;
      documento?: string;
      telefone?: string;
      email?: string;
      endereco?: string;
      observacoes?: string;
      limiteCredito?: number;
    }
  ): Promise<ClienteDTO> {
    if (input.limiteCredito !== undefined) validarValorReceita(input.limiteCredito);
    const cleanDoc = input.documento ? cleanDocument(input.documento) : '';
    const docEncrypted = cleanDoc.length >= 11 ? encryptSensitive(cleanDoc) : null;
    const docBlind = cleanDoc.length >= 11 ? generateBlindIndex(cleanDoc) : null;

    return withTenantContext(empresaId, async (sql) => {
      let row: any;
      if (isValidUuid(input.id)) {
        [row] = await sql`
          UPDATE clientes
          SET
            nome = ${input.nome.trim()},
            documento_encrypted = COALESCE(${docEncrypted}, documento_encrypted),
            documento_blind_index = COALESCE(${docBlind}, documento_blind_index),
            telefone = ${input.telefone || null},
            email = ${input.email || null},
            endereco = ${input.endereco || null},
            observacoes = ${input.observacoes || null},
            limite_credito = ${input.limiteCredito !== undefined ? roundCurrency(input.limiteCredito) : null},
            version = version + 1,
            updated_at = NOW()
          WHERE id = ${input.id}
            AND empresa_id = ${empresaId}
            AND is_deleted = FALSE
          RETURNING *
        `;
      } else {
        [row] = await sql`
          INSERT INTO clientes (
            empresa_id,
            nome,
            documento_encrypted,
            documento_blind_index,
            telefone,
            email,
            endereco,
            observacoes,
            limite_credito,
            consentimento_lgpd_aceito,
            consentimento_lgpd_usuario_id
          ) VALUES (
            ${empresaId},
            ${input.nome.trim()},
            ${docEncrypted},
            ${docBlind},
            ${input.telefone || null},
            ${input.email || null},
            ${input.endereco || null},
            ${input.observacoes || null},
            ${input.limiteCredito !== undefined ? roundCurrency(input.limiteCredito) : null},
            TRUE,
            ${usuarioId}
          )
          RETURNING *
        `;
      }

      if (!row) throw new Error('Cliente não encontrado.');

      return {
        id: row.id,
        empresaId: row.empresa_id,
        nome: row.nome,
        documentoMasked: cleanDoc.length >= 11 ? maskDoc(cleanDoc) : undefined,
        telefone: row.telefone || undefined,
        email: row.email || undefined,
        endereco: row.endereco || undefined,
        observacoes: row.observacoes || undefined,
        limiteCredito:
          row.limite_credito !== null && row.limite_credito !== undefined
            ? roundCurrency(Number(row.limite_credito))
            : undefined,
        saldoDevedor: 0,
        totalComprado: 0,
        consentimentoLgpd: {
          aceito: true,
          dataHora: new Date(row.consentimento_lgpd_data).toISOString(),
          finalidade: row.consentimento_lgpd_finalidade,
          registradoPor: usuarioId,
        },
        anonimizado: Boolean(row.anonimizado),
        version: Number(row.version ?? 1),
        createdAt: new Date(row.created_at).toISOString(),
      };
    });
  }

  static async softDeleteOuAnonimizar(empresaId: string, clienteId: string): Promise<void> {
    await withTenantContext(empresaId, async (sql) => {
      const [vendasRef] = await sql`
        SELECT COUNT(*)::int AS total FROM vendas
        WHERE empresa_id = ${empresaId} AND cliente_id = ${clienteId}
      `;
      const possuiHistorico = Number(vendasRef?.total ?? 0) > 0;

      await sql`
        UPDATE clientes
        SET
          nome = CASE WHEN ${possuiHistorico} THEN 'Cliente Anonimizado (LGPD)' ELSE nome END,
          documento_encrypted = NULL,
          documento_blind_index = NULL,
          telefone = NULL,
          email = NULL,
          endereco = NULL,
          anonimizado = TRUE,
          is_deleted = TRUE,
          deleted_at = NOW(),
          updated_at = NOW()
        WHERE id = ${clienteId}
          AND empresa_id = ${empresaId}
      `;
    });
  }
}

export class FornecedoresRepository {
  static async listar(empresaId: string): Promise<FornecedorDTO[]> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT
          f.*,
          COALESCE((
            SELECT SUM(c.valor_total)
            FROM compras c
            WHERE c.empresa_id = f.empresa_id
              AND c.is_deleted = FALSE
              AND c.status = 'CONFIRMADA'
              AND (
                LOWER(TRIM(c.fornecedor_nome)) = LOWER(TRIM(f.nome))
                OR (f.razao_social IS NOT NULL AND LOWER(TRIM(c.fornecedor_nome)) = LOWER(TRIM(f.razao_social)))
              )
          ), 0) AS total_comprado,
          COALESCE((
            SELECT COUNT(*)::int
            FROM compras c
            WHERE c.empresa_id = f.empresa_id
              AND c.is_deleted = FALSE
              AND c.status = 'CONFIRMADA'
              AND (
                LOWER(TRIM(c.fornecedor_nome)) = LOWER(TRIM(f.nome))
                OR (f.razao_social IS NOT NULL AND LOWER(TRIM(c.fornecedor_nome)) = LOWER(TRIM(f.razao_social)))
              )
          ), 0) AS quantidade_compras
        FROM fornecedores f
        WHERE f.empresa_id = ${empresaId}
          AND f.is_deleted = FALSE
        ORDER BY f.nome ASC
      `;

      return rows.map((row: any) => {
        let docMasked: string | undefined;
        if (row.documento_encrypted) {
          try {
            docMasked = maskDoc(decryptSensitive(row.documento_encrypted));
          } catch {
            docMasked = undefined;
          }
        }
        return {
          id: row.id,
          empresaId: row.empresa_id,
          nome: row.nome,
          razaoSocial: row.razao_social || undefined,
          documentoMasked: docMasked,
          categoria: row.categoria || 'Geral',
          contatoNome: row.contato_nome || undefined,
          telefone: row.telefone || undefined,
          email: row.email || undefined,
          endereco: row.endereco || undefined,
          prazoEntregaDias:
            row.prazo_entrega_dias !== null && row.prazo_entrega_dias !== undefined
              ? Number(row.prazo_entrega_dias)
              : undefined,
          condicaoPagamento: row.condicao_pagamento || undefined,
          observacoes: row.observacoes || undefined,
          ativo: Boolean(row.ativo),
          totalComprado: roundCurrency(Number(row.total_comprado ?? 0)),
          quantidadeCompras: Number(row.quantidade_compras ?? 0),
          version: Number(row.version ?? 1),
          createdAt: new Date(row.created_at).toISOString(),
          updatedAt: new Date(row.updated_at).toISOString(),
        };
      });
    });
  }

  static async salvar(
    empresaId: string,
    input: {
      id?: string;
      nome: string;
      razaoSocial?: string;
      documento?: string;
      categoria?: string;
      contatoNome?: string;
      telefone?: string;
      email?: string;
      endereco?: string;
      prazoEntregaDias?: number;
      condicaoPagamento?: string;
      observacoes?: string;
      ativo?: boolean;
    }
  ): Promise<FornecedorDTO> {
    const nomeLimpo = (input.nome || '').trim();
    if (nomeLimpo.length < 2) {
      throw new Error('Informe o nome do fornecedor (mínimo 2 caracteres).');
    }

    const cleanDoc = input.documento ? cleanDocument(input.documento) : '';
    if (cleanDoc.length > 0 && !isValidDocument(cleanDoc)) {
      throw new Error('CPF ou CNPJ do fornecedor inválido. Verifique os dígitos informados.');
    }

    if (
      input.prazoEntregaDias !== undefined &&
      input.prazoEntregaDias !== null &&
      Number(input.prazoEntregaDias) < 0
    ) {
      throw new Error('O prazo de entrega não pode ser negativo.');
    }

    const docEncrypted = cleanDoc.length >= 11 ? encryptSensitive(cleanDoc) : null;
    const docBlind = cleanDoc.length >= 11 ? generateBlindIndex(cleanDoc) : null;
    const prazoDias =
      input.prazoEntregaDias !== undefined && input.prazoEntregaDias !== null
        ? Math.max(0, Math.round(Number(input.prazoEntregaDias)))
        : null;

    return withTenantContext(empresaId, async (sql) => {
      let row: any;
      if (isValidUuid(input.id)) {
        [row] = await sql`
          UPDATE fornecedores
          SET
            nome = ${nomeLimpo},
            razao_social = ${input.razaoSocial?.trim() || null},
            documento_encrypted = COALESCE(${docEncrypted}, documento_encrypted),
            documento_blind_index = COALESCE(${docBlind}, documento_blind_index),
            categoria = ${(input.categoria || 'Geral').trim() || 'Geral'},
            contato_nome = ${input.contatoNome?.trim() || null},
            telefone = ${input.telefone?.trim() || null},
            email = ${input.email?.trim() || null},
            endereco = ${input.endereco?.trim() || null},
            prazo_entrega_dias = ${prazoDias},
            condicao_pagamento = ${input.condicaoPagamento?.trim() || null},
            observacoes = ${input.observacoes?.trim() || null},
            ativo = COALESCE(${input.ativo ?? null}, ativo),
            version = version + 1,
            updated_at = NOW()
          WHERE id = ${input.id}
            AND empresa_id = ${empresaId}
            AND is_deleted = FALSE
          RETURNING *
        `;
      } else {
        [row] = await sql`
          INSERT INTO fornecedores (
            empresa_id,
            nome,
            razao_social,
            documento_encrypted,
            documento_blind_index,
            categoria,
            contato_nome,
            telefone,
            email,
            endereco,
            prazo_entrega_dias,
            condicao_pagamento,
            observacoes,
            ativo
          ) VALUES (
            ${empresaId},
            ${nomeLimpo},
            ${input.razaoSocial?.trim() || null},
            ${docEncrypted},
            ${docBlind},
            ${(input.categoria || 'Geral').trim() || 'Geral'},
            ${input.contatoNome?.trim() || null},
            ${input.telefone?.trim() || null},
            ${input.email?.trim() || null},
            ${input.endereco?.trim() || null},
            ${prazoDias},
            ${input.condicaoPagamento?.trim() || null},
            ${input.observacoes?.trim() || null},
            ${input.ativo ?? true}
          )
          RETURNING *
        `;
      }

      if (!row) throw new Error('Fornecedor não encontrado.');

      let docMasked: string | undefined;
      if (row.documento_encrypted) {
        try {
          docMasked = maskDoc(decryptSensitive(row.documento_encrypted));
        } catch {
          docMasked = undefined;
        }
      }

      return {
        id: row.id,
        empresaId: row.empresa_id,
        nome: row.nome,
        razaoSocial: row.razao_social || undefined,
        documentoMasked: docMasked,
        categoria: row.categoria || 'Geral',
        contatoNome: row.contato_nome || undefined,
        telefone: row.telefone || undefined,
        email: row.email || undefined,
        endereco: row.endereco || undefined,
        prazoEntregaDias:
          row.prazo_entrega_dias !== null && row.prazo_entrega_dias !== undefined
            ? Number(row.prazo_entrega_dias)
            : undefined,
        condicaoPagamento: row.condicao_pagamento || undefined,
        observacoes: row.observacoes || undefined,
        ativo: Boolean(row.ativo),
        totalComprado: 0,
        quantidadeCompras: 0,
        version: Number(row.version ?? 1),
        createdAt: new Date(row.created_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString(),
      };
    });
  }

  static async softDelete(empresaId: string, fornecedorId: string): Promise<void> {
    await withTenantContext(empresaId, async (sql) => {
      await sql`
        UPDATE fornecedores
        SET is_deleted = TRUE, deleted_at = NOW(), ativo = FALSE, updated_at = NOW()
        WHERE id = ${fornecedorId} AND empresa_id = ${empresaId}
      `;
    });
  }
}

export class ComprasRepository {
  static async listar(empresaId: string): Promise<CompraDTO[]> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT * FROM compras
        WHERE empresa_id = ${empresaId}
          AND is_deleted = FALSE
        ORDER BY data_compra DESC, created_at DESC
      `;
      return rows.map((r: any) => ({
        id: r.id,
        empresaId: r.empresa_id,
        usuarioId: r.usuario_id,
        fornecedorNome: r.fornecedor_nome,
        numeroNota: r.numero_nota || undefined,
        chaveNfe: r.chave_nfe || undefined,
        dataCompra: toIsoDateString(r.data_compra),
        valorTotal: roundCurrency(Number(r.valor_total)),
        formaPagamento: r.forma_pagamento,
        status: r.status,
        observacoes: r.observacoes || undefined,
        version: Number(r.version ?? 1),
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      }));
    });
  }

  static async salvar(
    empresaId: string,
    usuarioId: string,
    input: {
      id?: string;
      fornecedorNome: string;
      numeroNota?: string;
      chaveNfe?: string;
      dataCompra: string;
      valorTotal: number;
      formaPagamento: string;
      status?: 'CONFIRMADA' | 'CANCELADA';
      observacoes?: string;
    }
  ): Promise<CompraDTO> {
    validarValorDespesa(input.valorTotal);
    const valor = roundCurrency(input.valorTotal);

    return withTenantContext(empresaId, async (sql) => {
      let r: any;
      if (isValidUuid(input.id)) {
        [r] = await sql`
          UPDATE compras
          SET
            fornecedor_nome = ${input.fornecedorNome.trim()},
            numero_nota = ${input.numeroNota || null},
            chave_nfe = ${input.chaveNfe || null},
            data_compra = ${input.dataCompra},
            valor_total = ${valor},
            forma_pagamento = ${input.formaPagamento},
            status = ${input.status || 'CONFIRMADA'},
            observacoes = ${input.observacoes || null},
            version = version + 1,
            updated_at = NOW()
          WHERE id = ${input.id}
            AND empresa_id = ${empresaId}
            AND is_deleted = FALSE
          RETURNING *
        `;
      } else {
        [r] = await sql`
          INSERT INTO compras (
            empresa_id,
            usuario_id,
            fornecedor_nome,
            numero_nota,
            chave_nfe,
            data_compra,
            valor_total,
            forma_pagamento,
            status,
            observacoes
          ) VALUES (
            ${empresaId},
            ${usuarioId},
            ${input.fornecedorNome.trim()},
            ${input.numeroNota || null},
            ${input.chaveNfe || null},
            ${input.dataCompra},
            ${valor},
            ${input.formaPagamento},
            ${input.status || 'CONFIRMADA'},
            ${input.observacoes || null}
          )
          RETURNING *
        `;
      }
      if (!r) throw new Error('Compra não encontrada.');

      return {
        id: r.id,
        empresaId: r.empresa_id,
        usuarioId: r.usuario_id,
        fornecedorNome: r.fornecedor_nome,
        numeroNota: r.numero_nota || undefined,
        chaveNfe: r.chave_nfe || undefined,
        dataCompra: toIsoDateString(r.data_compra),
        valorTotal: roundCurrency(Number(r.valor_total)),
        formaPagamento: r.forma_pagamento,
        status: r.status,
        observacoes: r.observacoes || undefined,
        version: Number(r.version ?? 1),
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      };
    });
  }

  static async softDelete(empresaId: string, compraId: string): Promise<void> {
    await withTenantContext(empresaId, async (sql) => {
      await sql`
        UPDATE compras
        SET is_deleted = TRUE, deleted_at = NOW(), updated_at = NOW()
        WHERE id = ${compraId} AND empresa_id = ${empresaId}
      `;
    });
  }
}

export class CaixaRepository {
  static async listar(empresaId: string): Promise<FechamentoCaixaDTO[]> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT * FROM fechamentos_caixa
        WHERE empresa_id = ${empresaId}
          AND is_deleted = FALSE
        ORDER BY data_fechamento DESC, created_at DESC
        LIMIT 60
      `;
      return rows.map((r: any) => ({
        id: r.id,
        empresaId: r.empresa_id,
        usuarioId: r.usuario_id,
        usuarioNome: r.usuario_nome,
        dataFechamento: toIsoDateString(r.data_fechamento),
        fundoTrocoInformado: roundCurrency(Number(r.fundo_troco_informado)),
        totalVendasDinheiro: roundCurrency(Number(r.total_vendas_dinheiro)),
        totalVendasPix: roundCurrency(Number(r.total_vendas_pix)),
        totalVendasDebito: roundCurrency(Number(r.total_vendas_debito)),
        totalVendasCredito: roundCurrency(Number(r.total_vendas_credito)),
        totalVendasPrazo: roundCurrency(Number(r.total_vendas_prazo)),
        totalSaidasDinheiro: roundCurrency(Number(r.total_saidas_dinheiro)),
        totalCancelamentos: roundCurrency(Number(r.total_cancelamentos)),
        totalDescontos: roundCurrency(Number(r.total_descontos)),
        numeroVendas: Number(r.numero_vendas),
        dinheiroEsperado: roundCurrency(Number(r.dinheiro_esperado)),
        dinheiroContado: roundCurrency(Number(r.dinheiro_contado)),
        diferencaQuebra: roundCurrency(Number(r.diferenca_quebra)),
        observacoes: r.observacoes || undefined,
        status: r.status,
        createdAt: new Date(r.created_at).toISOString(),
      }));
    });
  }

  static async criar(
    empresaId: string,
    fechamento: Omit<FechamentoCaixaDTO, 'id' | 'empresaId' | 'createdAt'>
  ): Promise<FechamentoCaixaDTO> {
    return withTenantContext(empresaId, async (sql) => {
      const [r] = await sql`
        INSERT INTO fechamentos_caixa (
          empresa_id,
          usuario_id,
          usuario_nome,
          data_fechamento,
          fundo_troco_informado,
          total_vendas_dinheiro,
          total_vendas_pix,
          total_vendas_debito,
          total_vendas_credito,
          total_vendas_prazo,
          total_saidas_dinheiro,
          total_cancelamentos,
          total_descontos,
          numero_vendas,
          dinheiro_esperado,
          dinheiro_contado,
          diferenca_quebra,
          observacoes,
          status
        ) VALUES (
          ${empresaId},
          ${fechamento.usuarioId},
          ${fechamento.usuarioNome},
          ${fechamento.dataFechamento},
          ${roundCurrency(fechamento.fundoTrocoInformado)},
          ${roundCurrency(fechamento.totalVendasDinheiro)},
          ${roundCurrency(fechamento.totalVendasPix)},
          ${roundCurrency(fechamento.totalVendasDebito)},
          ${roundCurrency(fechamento.totalVendasCredito)},
          ${roundCurrency(fechamento.totalVendasPrazo)},
          ${roundCurrency(fechamento.totalSaidasDinheiro)},
          ${roundCurrency(fechamento.totalCancelamentos)},
          ${roundCurrency(fechamento.totalDescontos)},
          ${fechamento.numeroVendas},
          ${roundCurrency(fechamento.dinheiroEsperado)},
          ${roundCurrency(fechamento.dinheiroContado)},
          ${roundCurrency(fechamento.diferencaQuebra)},
          ${fechamento.observacoes || null},
          'FECHADO'
        )
        RETURNING *
      `;
      return {
        ...fechamento,
        id: r.id,
        empresaId: r.empresa_id,
        createdAt: new Date(r.created_at).toISOString(),
      };
    });
  }
}

export class DevolucoesRepository {
  static async criar(
    empresaId: string,
    usuarioId: string,
    devolucao: Omit<DevolucaoDTO, 'id' | 'empresaId' | 'usuarioId' | 'dataHora'>
  ): Promise<DevolucaoDTO> {
    validarValorDespesa(devolucao.valorTotalEstornado);

    return withTenantContext(empresaId, async (sql) => {
      const [devRow] = await sql`
        INSERT INTO devolucoes (
          venda_id_original,
          empresa_id,
          usuario_id,
          motivo,
          valor_total_estornado,
          forma_estorno
        ) VALUES (
          ${devolucao.vendaIdOriginal},
          ${empresaId},
          ${usuarioId},
          ${devolucao.motivo},
          ${roundCurrency(devolucao.valorTotalEstornado)},
          ${devolucao.formaEstorno}
        )
        RETURNING *
      `;

      for (const item of devolucao.itens) {
        await sql`
          INSERT INTO itens_devolucao (
            devolucao_id,
            item_venda_id,
            produto_id,
            variacao_id,
            produto_nome,
            tamanho,
            cor,
            quantidade_devolvida,
            preco_unitario,
            custo_unitario_estorno,
            valor_total_devolvido
          ) VALUES (
            ${devRow.id},
            ${item.itemId || null},
            ${item.produtoId},
            ${item.variacaoId || null},
            ${item.produtoNome},
            ${item.tamanho || null},
            ${item.cor || null},
            ${item.quantidadeDevolvida},
            ${roundCurrency(item.precoUnitario)},
            ${roundCurrency(item.custoUnitarioEstorno)},
            ${roundCurrency(item.valorTotalDevolvido)}
          )
        `;

        if (item.variacaoId) {
          await sql`
            UPDATE produto_variacoes
            SET estoque_atual = estoque_atual + ${item.quantidadeDevolvida}, updated_at = NOW()
            WHERE id = ${item.variacaoId} AND empresa_id = ${empresaId}
          `;
        } else {
          await sql`
            UPDATE produtos
            SET estoque_atual = estoque_atual + ${item.quantidadeDevolvida}, updated_at = NOW()
            WHERE id = ${item.produtoId} AND empresa_id = ${empresaId}
          `;
        }

        await sql`
          INSERT INTO movimentos_estoque (empresa_id, usuario_id, produto_id, variacao_id, tipo, quantidade, motivo)
          VALUES (${empresaId}, ${usuarioId}, ${item.produtoId}, ${item.variacaoId || null}, 'DEVOLUCAO', ${item.quantidadeDevolvida}, ${devolucao.motivo})
        `;
      }

      return {
        id: devRow.id,
        vendaIdOriginal: devRow.venda_id_original,
        empresaId,
        usuarioId,
        motivo: devRow.motivo,
        valorTotalEstornado: roundCurrency(Number(devRow.valor_total_estornado)),
        formaEstorno: devRow.forma_estorno,
        dataHora: new Date(devRow.data_hora).toISOString(),
        itens: devolucao.itens,
      };
    });
  }
}

export class TitulosReceberRepository {
  static async listar(empresaId: string): Promise<TituloReceberDTO[]> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT
          t.*,
          COALESCE(
            json_agg(
              json_build_object(
                'data', r.data_recebimento,
                'valor', r.valor,
                'formaPagamento', r.forma_pagamento,
                'usuarioId', r.usuario_id
              ) ORDER BY r.data_recebimento DESC
            ) FILTER (WHERE r.id IS NOT NULL),
            '[]'::json
          ) AS historico
        FROM titulos_receber t
        LEFT JOIN recebimentos_fiado r ON r.titulo_id = t.id
        WHERE t.empresa_id = ${empresaId}
          AND t.is_deleted = FALSE
        GROUP BY t.id
        ORDER BY t.data_vencimento ASC
      `;

      const hoje = new Date().toISOString().substring(0, 10);
      return rows.map((row: any) => {
        const venc = toIsoDateString(row.data_vencimento);
        const saldo = roundCurrency(Number(row.saldo_restante));
        let status = row.status;
        if (saldo > 0 && status !== 'PAGO_TOTAL' && venc < hoje) {
          status = 'VENCIDO';
        }
        return {
          id: row.id,
          vendaId: row.venda_id,
          empresaId: row.empresa_id,
          clienteId: row.cliente_id || 'avulso',
          clienteNome: row.cliente_nome,
          clienteTelefone: row.cliente_telefone || undefined,
          valorTotal: roundCurrency(Number(row.valor_total)),
          saldoRestante: saldo,
          dataVenda: toIsoDateString(row.data_venda),
          dataVencimento: venc,
          status,
          historicoRecebimentos: (row.historico || []).map((h: any) => ({
            data: new Date(h.data).toISOString(),
            valor: roundCurrency(Number(h.valor)),
            formaPagamento: h.formaPagamento,
            usuarioId: h.usuarioId,
          })),
        };
      });
    });
  }

  static async baixar(
    empresaId: string,
    usuarioId: string,
    tituloId: string,
    valorRecebido: number,
    formaPagamento: string
  ): Promise<TituloReceberDTO> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT * FROM titulos_receber
        WHERE id = ${tituloId}
          AND empresa_id = ${empresaId}
          AND is_deleted = FALSE
        FOR UPDATE
      `;
      if (rows.length === 0) throw new Error('Título não encontrado.');
      const atual = rows[0];

      const { novoSaldoRestante, novoStatus } = calcularAmortizacaoTitulo(
        Number(atual.saldo_restante),
        valorRecebido
      );

      await sql`
        UPDATE titulos_receber
        SET saldo_restante = ${novoSaldoRestante}, status = ${novoStatus}, updated_at = NOW()
        WHERE id = ${tituloId} AND empresa_id = ${empresaId}
      `;

      await sql`
        INSERT INTO recebimentos_fiado (titulo_id, empresa_id, usuario_id, valor, forma_pagamento)
        VALUES (${tituloId}, ${empresaId}, ${usuarioId}, ${roundCurrency(valorRecebido)}, ${formaPagamento || 'DINHEIRO'})
      `;

      const atualizados = await TitulosReceberRepository.listar(empresaId);
      const encontrado = atualizados.find((t) => t.id === tituloId);
      if (!encontrado) throw new Error('Título atualizado não encontrado.');
      return encontrado;
    });
  }
}

export class NfeRepository {
  static async listar(empresaId: string): Promise<
    Array<{
      id: string;
      chaveAcesso: string;
      numeroNfe: string;
      razaoSocialEmitente: string;
      valorTotalNota: number;
      createdAt: string;
    }>
  > {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT id, chave_acesso, numero_nfe, razao_social_emitente, valor_total_nota, created_at
        FROM nfe_importadas
        WHERE empresa_id = ${empresaId}
        ORDER BY created_at DESC
        LIMIT 50
      `;
      return rows.map((r: any) => ({
        id: r.id,
        chaveAcesso: r.chave_acesso,
        numeroNfe: r.numero_nfe,
        razaoSocialEmitente: r.razao_social_emitente,
        valorTotalNota: roundCurrency(Number(r.valor_total_nota)),
        createdAt: new Date(r.created_at).toISOString(),
      }));
    });
  }

  static async importarAtomicamente(
    empresaId: string,
    usuarioId: string,
    dadosNfe: NfeCompraDTO,
    opcoes?: {
      cadastrarNovosProdutos?: boolean;
      margemLucroPadrao?: number;
      lancarContasAPagar?: boolean;
    }
  ): Promise<{
    itensAtualizados: number;
    itensCadastrados: number;
    itensIgnorados: number;
    contasAPagarGeradas: number;
    compraRegistrada: boolean;
    itensProcessados: Array<{
      descricao: string;
      quantidade: number;
      unidade: string;
      custoUnitario: number;
      precoVendaSugerido?: number;
      acao: 'ATUALIZADO' | 'CADASTRADO' | 'IGNORADO';
    }>;
  }> {
    const cadastrarNovos = opcoes?.cadastrarNovosProdutos ?? true;
    const margemPadrao = Math.max(0, Number(opcoes?.margemLucroPadrao ?? 50));
    const lancarContas = opcoes?.lancarContasAPagar ?? true;

    return withTenantContext(empresaId, async (sql) => {
      const existing = await sql`
        SELECT id FROM nfe_importadas
        WHERE empresa_id = ${empresaId} AND chave_acesso = ${dadosNfe.chaveAcesso}
        LIMIT 1
      `;
      if (existing.length > 0) {
        throw new Error(`Esta NF-e (Chave ${dadosNfe.chaveAcesso}) já foi importada anteriormente.`);
      }

      await sql`
        INSERT INTO nfe_importadas (
          empresa_id, usuario_id, chave_acesso, numero_nfe, razao_social_emitente, valor_total_nota
        ) VALUES (
          ${empresaId},
          ${usuarioId},
          ${dadosNfe.chaveAcesso},
          ${dadosNfe.numeroNfe},
          ${dadosNfe.razaoSocialEmitente},
          ${roundCurrency(dadosNfe.valorTotalNfe)}
        )
      `;

      // Cadastra automaticamente o fornecedor se ainda não existir em fornecedores
      if (dadosNfe.razaoSocialEmitente && dadosNfe.razaoSocialEmitente.trim().length >= 2) {
        const docEmit = cleanDocument(dadosNfe.cnpjEmitente || '');
        const docBlind = docEmit.length >= 11 ? generateBlindIndex(docEmit) : null;
        const docEnc = docEmit.length >= 11 ? encryptSensitive(docEmit) : null;
        const fornExiste = await sql`
          SELECT id FROM fornecedores
          WHERE empresa_id = ${empresaId}
            AND is_deleted = FALSE
            AND (
              (${docBlind}::text IS NOT NULL AND documento_blind_index = ${docBlind})
              OR LOWER(TRIM(nome)) = LOWER(TRIM(${dadosNfe.razaoSocialEmitente}))
              OR LOWER(TRIM(COALESCE(razao_social, ''))) = LOWER(TRIM(${dadosNfe.razaoSocialEmitente}))
            )
          LIMIT 1
        `;
        if (fornExiste.length === 0) {
          await sql`
            INSERT INTO fornecedores (
              empresa_id, nome, razao_social, documento_encrypted, documento_blind_index, categoria, observacoes
            ) VALUES (
              ${empresaId},
              ${dadosNfe.razaoSocialEmitente.slice(0, 180)},
              ${dadosNfe.razaoSocialEmitente.slice(0, 200)},
              ${docEnc},
              ${docBlind},
              'Fornecedor NF-e',
              ${`Cadastrado automaticamente via XML NF-e nº ${dadosNfe.numeroNfe}`}
            )
          `;
        }
      }

      // Registra também na tabela de compras para alimentar o módulo de Compras
      let compraRegistrada = false;
      if (dadosNfe.valorTotalNfe > 0) {
        validarValorDespesa(dadosNfe.valorTotalNfe);
        await sql`
          INSERT INTO compras (
            empresa_id,
            usuario_id,
            fornecedor_nome,
            numero_nota,
            chave_nfe,
            data_compra,
            valor_total,
            forma_pagamento,
            status,
            observacoes
          ) VALUES (
            ${empresaId},
            ${usuarioId},
            ${dadosNfe.razaoSocialEmitente},
            ${dadosNfe.numeroNfe},
            ${dadosNfe.chaveAcesso},
            ${dadosNfe.dataEmissao},
            ${roundCurrency(dadosNfe.valorTotalNfe)},
            ${dadosNfe.duplicatas.length > 0 ? 'BOLETO' : 'PIX'},
            'CONFIRMADA',
            ${`Importação automática via XML NF-e nº ${dadosNfe.numeroNfe} (${dadosNfe.itens.length} itens)`}
          )
        `;
        compraRegistrada = true;
      }

      let itensAtualizados = 0;
      let itensCadastrados = 0;
      let itensIgnorados = 0;
      const itensProcessados: Array<{
        descricao: string;
        quantidade: number;
        unidade: string;
        custoUnitario: number;
        precoVendaSugerido?: number;
        acao: 'ATUALIZADO' | 'CADASTRADO' | 'IGNORADO';
      }> = [];

      for (const itemXml of dadosNfe.itens) {
        const custo = roundCurrency(itemXml.valorUnitarioCusto);
        const unidadeSistema = itemXml.unidade.toUpperCase().startsWith('KG') ? 'kg' : 'un';

        const matched = await sql`
          SELECT id, preco_venda FROM produtos
          WHERE empresa_id = ${empresaId}
            AND is_deleted = FALSE
            AND (
              (${itemXml.codigoBarrasEan || null}::text IS NOT NULL AND codigo_barras = ${itemXml.codigoBarrasEan || null})
              OR LOWER(TRIM(nome)) = LOWER(TRIM(${itemXml.descricao}))
            )
          LIMIT 1
        `;

        if (matched.length > 0) {
          const prodId = matched[0].id;
          await sql`
            UPDATE produtos
            SET
              estoque_atual = estoque_atual + ${itemXml.quantidade},
              custo_unitario = ${custo},
              updated_at = NOW()
            WHERE id = ${prodId} AND empresa_id = ${empresaId}
          `;
          await sql`
            INSERT INTO movimentos_estoque (empresa_id, usuario_id, produto_id, tipo, quantidade, custo_unitario, motivo)
            VALUES (${empresaId}, ${usuarioId}, ${prodId}, 'ENTRADA_XML', ${itemXml.quantidade}, ${custo}, ${`NF-e ${dadosNfe.numeroNfe} - ${dadosNfe.razaoSocialEmitente}`})
          `;
          itensAtualizados++;
          itensProcessados.push({
            descricao: itemXml.descricao,
            quantidade: itemXml.quantidade,
            unidade: unidadeSistema,
            custoUnitario: custo,
            precoVendaSugerido: roundCurrency(Number(matched[0].preco_venda)),
            acao: 'ATUALIZADO',
          });
        } else if (cadastrarNovos) {
          const fator = new Decimal(1).plus(new Decimal(margemPadrao).div(100));
          const precoSugerido = roundCurrency(
            Decimal.max(new Decimal(0.01), new Decimal(custo).mul(fator))
          );

          const [criado] = await sql`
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
              ${itemXml.descricao.slice(0, 120)},
              'Mercadoria NF-e',
              ${itemXml.codigoBarrasEan || null},
              ${unidadeSistema},
              ${custo},
              ${precoSugerido},
              ${itemXml.quantidade},
              5,
              TRUE,
              FALSE
            )
            RETURNING id
          `;
          await sql`
            INSERT INTO movimentos_estoque (empresa_id, usuario_id, produto_id, tipo, quantidade, custo_unitario, motivo)
            VALUES (${empresaId}, ${usuarioId}, ${criado.id}, 'ENTRADA_XML', ${itemXml.quantidade}, ${custo}, ${`Cadastro + Entrada NF-e ${dadosNfe.numeroNfe}`})
          `;
          itensCadastrados++;
          itensProcessados.push({
            descricao: itemXml.descricao,
            quantidade: itemXml.quantidade,
            unidade: unidadeSistema,
            custoUnitario: custo,
            precoVendaSugerido: precoSugerido,
            acao: 'CADASTRADO',
          });
        } else {
          itensIgnorados++;
          itensProcessados.push({
            descricao: itemXml.descricao,
            quantidade: itemXml.quantidade,
            unidade: unidadeSistema,
            custoUnitario: custo,
            acao: 'IGNORADO',
          });
        }
      }

      let contasAPagarGeradas = 0;
      if (lancarContas) {
        if (dadosNfe.duplicatas.length > 0) {
          for (const dup of dadosNfe.duplicatas) {
            if (dup.valor > 0) {
              validarValorDespesa(dup.valor);
              await sql`
                INSERT INTO despesas (
                  empresa_id, descricao, tipo, categoria, valor, data_competencia, data_vencimento, status
                ) VALUES (
                  ${empresaId},
                  ${`Compra NF-e ${dadosNfe.numeroNfe}${dup.numero ? ` (Parc. ${dup.numero})` : ''} - ${dadosNfe.razaoSocialEmitente}`},
                  'VARIAVEL',
                  'MERCADORIA',
                  ${roundCurrency(dup.valor)},
                  ${dadosNfe.dataEmissao},
                  ${dup.dataVencimento},
                  'PENDENTE'
                )
              `;
              contasAPagarGeradas++;
            }
          }
        } else if (dadosNfe.valorTotalNfe > 0) {
          validarValorDespesa(dadosNfe.valorTotalNfe);
          await sql`
            INSERT INTO despesas (
              empresa_id, descricao, tipo, categoria, valor, data_competencia, data_vencimento, status
            ) VALUES (
              ${empresaId},
              ${`Compra Mercadoria NF-e ${dadosNfe.numeroNfe} - ${dadosNfe.razaoSocialEmitente}`},
              'VARIAVEL',
              'MERCADORIA',
              ${roundCurrency(dadosNfe.valorTotalNfe)},
              ${dadosNfe.dataEmissao},
              ${dadosNfe.dataEmissao},
              'PENDENTE'
            )
          `;
          contasAPagarGeradas++;
        }
      }

      return {
        itensAtualizados,
        itensCadastrados,
        itensIgnorados,
        contasAPagarGeradas,
        compraRegistrada,
        itensProcessados,
      };
    });
  }
}

export class AuditoriaRepository {
  static async registrar(params: {
    empresaId: string;
    usuarioId?: string;
    acao: string;
    tabelaAfetada: string;
    registroId?: string;
    detalhes?: string;
  }): Promise<void> {
    try {
      await withTenantContext(params.empresaId, async (sql) => {
        await sql`
          INSERT INTO auditoria_logs (
            empresa_id, usuario_id, acao, tabela_afetada, registro_id, detalhes
          ) VALUES (
            ${params.empresaId},
            ${params.usuarioId || null},
            ${params.acao},
            ${params.tabelaAfetada},
            ${params.registroId || null},
            ${params.detalhes || null}
          )
        `;
      });
    } catch {
      // Não interrompe operação crítica por erro secundário de auditoria
    }
  }
}

