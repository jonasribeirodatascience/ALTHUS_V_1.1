/**
 * ALTHUS by DATALIS — Repositório de Empresas (Multi-Tenant + Cadastro Atômico com Trial de 30 Dias)
 *
 * Conformidade:
 * - Regra 1: Soft Delete universal (nenhum DELETE físico)
 * - Regra 3: RLS via withTenantContext; cadastro atômico via withSystemContext + trial_claims anti-abuso
 * - ADR-002 / LGPD: CPF/CNPJ criptografado com AES-256-GCM e busca exata via Blind Index (HMAC-SHA256)
 */

import crypto from 'node:crypto';
import {
  AssinaturaDTO,
  EmpresaDTO,
  PlanoAssinatura,
  StatusAssinatura,
  UsuarioDTO,
  avaliarAcessoAssinatura,
  calcularDataFimTrial,
  cleanDocument,
  roundCurrency,
  validarValorReceita,
} from '@althus/shared';
import {
  decryptSensitive,
  encryptSensitive,
  generateBlindIndex,
  hashPassword,
} from '../../security/crypto.js';
import { withSystemContext, withTenantContext } from '../supabase.js';

function maskDocument(cleanDoc: string): string {
  if (cleanDoc.length === 11) {
    return `***.${cleanDoc.slice(3, 6)}.${cleanDoc.slice(6, 9)}-**`;
  }
  if (cleanDoc.length === 14) {
    return `**.***.${cleanDoc.slice(5, 8)}/0001-**`;
  }
  return 'Documento protegido';
}

function mapEmpresaRow(row: any): EmpresaDTO {
  let docMasked = 'Documento protegido';
  try {
    if (row.documento_encrypted) {
      docMasked = maskDocument(decryptSensitive(row.documento_encrypted));
    }
  } catch {
    docMasked = 'Documento protegido';
  }

  const flags =
    typeof row.feature_flags === 'object' && row.feature_flags !== null
      ? row.feature_flags
      : { metas_plano_acao: false };

  return {
    id: row.id,
    nomeFantasia: row.nome_fantasia,
    razaoSocial: row.razao_social || row.nome_fantasia,
    codigoAcesso: row.codigo_acesso || undefined,
    documentoMasked: docMasked,
    estado: row.estado,
    tipoNegocio: row.tipo_negocio,
    regimeTributario: row.regime_tributario || 'Simples Nacional',
    saldoInicialCaixa: roundCurrency(Number(row.saldo_inicial_caixa ?? 0)),
    diasFuncionamentoMes: Number(row.dias_funcionamento_mes ?? 26),
    limiteDescontoOperador: Number(row.limite_desconto_operador ?? 10),
    retiradaMensalDono:
      row.retirada_mensal_dono !== null && row.retirada_mensal_dono !== undefined
        ? roundCurrency(Number(row.retirada_mensal_dono))
        : undefined,
    aliquotaImpostoLucro: Number(row.aliquota_imposto_lucro ?? 0),
    depreciacaoMensal:
      row.depreciacao_mensal !== null && row.depreciacao_mensal !== undefined
        ? roundCurrency(Number(row.depreciacao_mensal))
        : 0,
    jurosMensais:
      row.juros_mensais !== null && row.juros_mensais !== undefined
        ? roundCurrency(Number(row.juros_mensais))
        : 0,
    onboardingConcluido: Boolean(row.onboarding_concluido),
    onboardingEtapa: Number(row.onboarding_etapa ?? 1),
    featureFlags: {
      metasPlanoAcao: Boolean(flags.metas_plano_acao ?? flags.metasPlanoAcao),
    },
    planoAssinatura: (row.plano_assinatura || 'ENTERPRISE') as PlanoAssinatura,
    statusAssinatura: (row.status_assinatura || 'TRIAL') as StatusAssinatura,
    version: Number(row.version ?? 1),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

function gerarCodigoAcesso(): string {
  const num = crypto.randomInt(1000, 9999);
  const sufixo = crypto.randomBytes(1).toString('hex').toUpperCase();
  return `ALT-${num}${sufixo}`;
}

export interface CadastrarEmpresaTrialInput {
  nomeGestor: string;
  emailGestor: string;
  senha: string;
  nomeFantasia: string;
  razaoSocial?: string;
  documento: string;
  estado: string;
  tipoNegocio: string;
  regimeTributario?: string;
  saldoInicialCaixa?: number;
  diasFuncionamentoMes?: number;
  limiteDescontoOperador?: number;
  retiradaMensalDono?: number;
}

export class EmpresasRepository {
  /**
   * Cadastro atômico de nova empresa + usuário DONO + assinatura TRIAL (30 dias, 100% funcionalidades)
   * + registro anti-abuso em trial_claims na mesma transação ACID.
   */
  static async cadastrarEmpresaComTrial(input: CadastrarEmpresaTrialInput): Promise<{
    empresa: EmpresaDTO;
    usuario: UsuarioDTO;
    assinatura: AssinaturaDTO;
  }> {
    const cleanDoc = cleanDocument(input.documento);
    const blindIndex = generateBlindIndex(cleanDoc);
    const docEncrypted = encryptSensitive(cleanDoc);
    const emailLower = input.emailGestor.trim().toLowerCase();
    const senhaHash = await hashPassword(input.senha);

    const saldoInicial = roundCurrency(input.saldoInicialCaixa ?? 0);
    validarValorReceita(saldoInicial);
    const retirada =
      input.retiradaMensalDono !== undefined
        ? roundCurrency(input.retiradaMensalDono)
        : null;
    if (retirada !== null) validarValorReceita(retirada);

    const agora = new Date();
    const trialFim = calcularDataFimTrial(agora);

    return withSystemContext(async (sql) => {
      // 1. Verifica unicidade de CPF/CNPJ e de trial gratuito já concedido
      const existingEmp = await sql`
        SELECT id FROM empresas WHERE documento_blind_index = ${blindIndex} LIMIT 1
      `;
      if (existingEmp.length > 0) {
        throw new Error('Já existe uma empresa cadastrada com este CPF/CNPJ.');
      }

      const existingEmail = await sql`
        SELECT id FROM usuarios WHERE LOWER(email) = ${emailLower} AND is_deleted = FALSE LIMIT 1
      `;
      if (existingEmail.length > 0) {
        throw new Error('Este e-mail já está em uso por outra conta.');
      }

      const existingTrial = await sql`
        SELECT documento_blind_index FROM trial_claims WHERE documento_blind_index = ${blindIndex} LIMIT 1
      `;
      const jaUsouTrial = existingTrial.length > 0;
      const statusInicial: StatusAssinatura = jaUsouTrial ? 'TRIAL_EXPIRADO' : 'TRIAL';

      // 2. Cria empresa com código de acesso único
      const codigoAcesso = gerarCodigoAcesso();
      const [empRow] = await sql`
        INSERT INTO empresas (
          nome_fantasia,
          razao_social,
          codigo_acesso,
          documento_encrypted,
          documento_blind_index,
          estado,
          tipo_negocio,
          regime_tributario,
          saldo_inicial_caixa,
          dias_funcionamento_mes,
          limite_desconto_operador,
          retirada_mensal_dono,
          plano_assinatura,
          status_assinatura,
          onboarding_concluido,
          onboarding_etapa
        ) VALUES (
          ${input.nomeFantasia.trim()},
          ${(input.razaoSocial || input.nomeFantasia).trim()},
          ${codigoAcesso},
          ${docEncrypted},
          ${blindIndex},
          ${input.estado.toUpperCase()},
          ${input.tipoNegocio || 'Comércio Varejista'},
          ${input.regimeTributario || 'Simples Nacional'},
          ${saldoInicial},
          ${input.diasFuncionamentoMes ?? 26},
          ${input.limiteDescontoOperador ?? 10},
          ${retirada},
          'ENTERPRISE',
          ${statusInicial},
          FALSE,
          1
        )
        RETURNING *
      `;

      // 3. Cria usuário DONO
      const [userRow] = await sql`
        INSERT INTO usuarios (
          empresa_id,
          nome,
          email,
          senha_hash,
          role,
          ativo,
          email_confirmado
        ) VALUES (
          ${empRow.id},
          ${input.nomeGestor.trim()},
          ${emailLower},
          ${senhaHash},
          'DONO',
          TRUE,
          FALSE
        )
        RETURNING *
      `;

      // 4. Cria assinatura em período de teste grátis de 30 dias (Opção A — sem cartão)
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
          trial_utilizado
        ) VALUES (
          ${empRow.id},
          'ENTERPRISE',
          'MENSAL',
          ${statusInicial},
          0.00,
          0.00,
          'TRIAL_GRATIS',
          ${trialFim.toISOString().substring(0, 10)},
          ${agora.toISOString()},
          ${jaUsouTrial ? agora.toISOString() : trialFim.toISOString()},
          TRUE
        )
        RETURNING *
      `;

      // 5. Registra claim anti-abuso do trial
      if (!jaUsouTrial) {
        await sql`
          INSERT INTO trial_claims (documento_blind_index, empresa_id)
          VALUES (${blindIndex}, ${empRow.id})
        `;
      }

      const assinatura: AssinaturaDTO = {
        id: subRow.id,
        empresaId: subRow.empresa_id,
        plano: subRow.plano as PlanoAssinatura,
        periodicidade: 'MENSAL',
        status: subRow.status as StatusAssinatura,
        valorMensal: 0,
        valorCobranca: 0,
        metodoPagamento: subRow.metodo_pagamento,
        proximoVencimento: trialFim.toISOString().substring(0, 10),
        trialInicio: agora.toISOString(),
        trialFim: jaUsouTrial ? agora.toISOString() : trialFim.toISOString(),
        trialUtilizado: true,
        createdAt: new Date(subRow.created_at).toISOString(),
        updatedAt: new Date(subRow.updated_at).toISOString(),
      };
      assinatura.avaliacao = avaliarAcessoAssinatura(assinatura);

      return {
        empresa: mapEmpresaRow(empRow),
        usuario: {
          id: userRow.id,
          empresaId: userRow.empresa_id,
          nome: userRow.nome,
          email: userRow.email,
          role: userRow.role,
          ativo: userRow.ativo,
          emailConfirmado: Boolean(userRow.email_confirmado),
          createdAt: new Date(userRow.created_at).toISOString(),
        },
        assinatura,
      };
    });
  }

  /**
   * Busca empresa na camada pré-tenant para validação de login via CNPJ/CPF (blind index) ou código de acesso
   */
  static async buscarParaLogin(
    identificador: string
  ): Promise<{ id: string; nomeFantasia: string; codigoAcesso?: string } | null> {
    const trimmed = identificador.trim();
    if (!trimmed) return null;

    return withSystemContext(async (sql) => {
      if (/^[A-Za-z]/.test(trimmed)) {
        const rows = await sql`
          SELECT id, nome_fantasia, codigo_acesso
          FROM empresas
          WHERE UPPER(codigo_acesso) = UPPER(${trimmed})
            AND is_deleted = FALSE
          LIMIT 1
        `;
        return rows.length > 0
          ? {
              id: rows[0].id,
              nomeFantasia: rows[0].nome_fantasia,
              codigoAcesso: rows[0].codigo_acesso || undefined,
            }
          : null;
      }

      const cleanDoc = cleanDocument(trimmed);
      if (cleanDoc.length !== 11 && cleanDoc.length !== 14) return null;
      const blindIndex = generateBlindIndex(cleanDoc);

      const rows = await sql`
        SELECT id, nome_fantasia, codigo_acesso
        FROM empresas
        WHERE documento_blind_index = ${blindIndex}
          AND is_deleted = FALSE
        LIMIT 1
      `;
      return rows.length > 0
        ? {
            id: rows[0].id,
            nomeFantasia: rows[0].nome_fantasia,
            codigoAcesso: rows[0].codigo_acesso || undefined,
          }
        : null;
    });
  }

  /**
   * Obtém os dados da empresa autenticada respeitando RLS na fonte
   */
  static async obterPorId(empresaId: string): Promise<EmpresaDTO | null> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT *
        FROM empresas
        WHERE id = ${empresaId}
          AND is_deleted = FALSE
        LIMIT 1
      `;
      if (rows.length === 0) return null;
      return mapEmpresaRow(rows[0]);
    });
  }

  /**
   * Atualiza configurações operacionais da empresa (apenas DONO) respeitando RLS
   */
  static async atualizarOperacao(
    empresaId: string,
    dados: {
      nomeFantasia?: string;
      razaoSocial?: string;
      estado?: string;
      tipoNegocio?: string;
      regimeTributario?: string;
      saldoInicialCaixa?: number;
      diasFuncionamentoMes?: number;
      limiteDescontoOperador?: number;
      retiradaMensalDono?: number;
      aliquotaImpostoLucro?: number;
      depreciacaoMensal?: number;
      jurosMensais?: number;
      onboardingConcluido?: boolean;
      onboardingEtapa?: number;
      metasFeatureFlagAtiva?: boolean;
    }
  ): Promise<EmpresaDTO> {
    if (dados.saldoInicialCaixa !== undefined) validarValorReceita(dados.saldoInicialCaixa);
    if (dados.retiradaMensalDono !== undefined) validarValorReceita(dados.retiradaMensalDono);
    if (dados.depreciacaoMensal !== undefined) validarValorReceita(dados.depreciacaoMensal);
    if (dados.jurosMensais !== undefined) validarValorReceita(dados.jurosMensais);

    return withTenantContext(empresaId, async (sql) => {
      const featureFlags =
        dados.metasFeatureFlagAtiva !== undefined
          ? JSON.stringify({ metas_plano_acao: dados.metasFeatureFlagAtiva })
          : null;

      const [row] = await sql`
        UPDATE empresas
        SET
          nome_fantasia = COALESCE(${dados.nomeFantasia ?? null}, nome_fantasia),
          razao_social = COALESCE(${dados.razaoSocial ?? null}, razao_social),
          estado = COALESCE(${dados.estado ? dados.estado.toUpperCase() : null}, estado),
          tipo_negocio = COALESCE(${dados.tipoNegocio ?? null}, tipo_negocio),
          regime_tributario = COALESCE(${dados.regimeTributario ?? null}, regime_tributario),
          saldo_inicial_caixa = COALESCE(${dados.saldoInicialCaixa !== undefined ? roundCurrency(dados.saldoInicialCaixa) : null}, saldo_inicial_caixa),
          dias_funcionamento_mes = COALESCE(${dados.diasFuncionamentoMes ?? null}, dias_funcionamento_mes),
          limite_desconto_operador = COALESCE(${dados.limiteDescontoOperador ?? null}, limite_desconto_operador),
          retirada_mensal_dono = COALESCE(${dados.retiradaMensalDono !== undefined ? roundCurrency(dados.retiradaMensalDono) : null}, retirada_mensal_dono),
          aliquota_imposto_lucro = COALESCE(${dados.aliquotaImpostoLucro ?? null}, aliquota_imposto_lucro),
          depreciacao_mensal = COALESCE(${dados.depreciacaoMensal !== undefined ? roundCurrency(dados.depreciacaoMensal) : null}, depreciacao_mensal),
          juros_mensais = COALESCE(${dados.jurosMensais !== undefined ? roundCurrency(dados.jurosMensais) : null}, juros_mensais),
          onboarding_concluido = COALESCE(${dados.onboardingConcluido ?? null}, onboarding_concluido),
          onboarding_etapa = COALESCE(${dados.onboardingEtapa ?? null}, onboarding_etapa),
          feature_flags = COALESCE(${featureFlags}::jsonb, feature_flags),
          version = version + 1,
          updated_at = NOW()
        WHERE id = ${empresaId}
          AND is_deleted = FALSE
        RETURNING *
      `;

      if (!row) {
        throw new Error('Empresa não encontrada.');
      }

      return mapEmpresaRow(row);
    });
  }
}

