/**
 * ALTHUS by DATALIS — Módulo de Salvaguarda Contra Exclusão Destrutiva (Regra 1)
 * Implementa a máquina de estados de verificação em 3 etapas consecutivas para operações de remoção física.
 * Promove e prioriza sistematicamente a alternativa não-destrutiva de Soft Delete.
 */

import crypto from 'node:crypto';
import {
  RecursoDestrutivel,
  DestructiveActionChallenge,
  DestructiveActionRequest,
  DestructiveActionResponse,
  DestructiveActionImpact,
} from '@althus/shared';
import { verifyPassword } from './crypto.js';

interface ChallengeState {
  challengeId: string;
  empresaId: string;
  usuarioId: string;
  recurso: RecursoDestrutivel;
  recursoId: string;
  etapaAtual: 1 | 2 | 3;
  impacto: DestructiveActionImpact;
  fraseEsperada: string;
  justificativa?: string;
  expiraEm: number;
}

// Armazena desafios ativos em memória (expiram em 10 minutos)
const desafiosAtivos = new Map<string, ChallengeState>();

/**
 * Inicia o protocolo de desafio de 3 etapas para exclusão destrutiva
 */
export function criarDesafioExclusao(
  empresaId: string,
  usuarioId: string,
  recurso: RecursoDestrutivel,
  recursoId: string,
  descricaoRecurso: string,
  registrosVinculados: number
): DestructiveActionChallenge {
  const challengeId = crypto.randomUUID();
  const fraseConfirmacao = `CONFIRMAR EXCLUSAO DEFINITIVA DE ${recurso} ${recursoId}`;

  const impacto: DestructiveActionImpact = {
    recurso,
    recursoId,
    descricaoRecurso,
    impactoDescricao: `A exclusão física de ${descricaoRecurso} é IRREVERSÍVEL e destruirá permanentemente dados históricos, relatórios e rastreabilidade fiscal. Registros vinculados potencialmente afetados: ${registrosVinculados}.`,
    registrosVinculadosImpactados: registrosVinculados,
    alternativaSugerida: 'SOFT_DELETE',
  };

  const expiraEm = Date.now() + 10 * 60 * 1000; // 10 minutos

  desafiosAtivos.set(challengeId, {
    challengeId,
    empresaId,
    usuarioId,
    recurso,
    recursoId,
    etapaAtual: 1,
    impacto,
    fraseEsperada: fraseConfirmacao,
    expiraEm,
  });

  return {
    challengeId,
    etapaAtual: 1,
    proximaEtapa: 2,
    impacto,
    fraseConfirmacaoObrigatoria: fraseConfirmacao,
    expiraEm: new Date(expiraEm).toISOString(),
  };
}

/**
 * Processa a progressão do desafio de 3 etapas consecutivas
 */
export async function processarDesafioExclusao(
  params: DestructiveActionRequest,
  empresaId: string,
  usuarioId: string,
  usuarioSenhaHash: string,
  onHardDeleteConfirmado: () => Promise<void>,
  onSoftDeleteEscolhido: () => Promise<void>
): Promise<DestructiveActionResponse> {
  const { challengeId, etapa, preferirSoftDelete, fraseDigitada, justificativa, senhaDono } = params;

  // Se o usuário optou pela alternativa não-destrutiva sugerida (Soft Delete)
  if (preferirSoftDelete) {
    if (challengeId) {
      desafiosAtivos.delete(challengeId);
    }
    await onSoftDeleteEscolhido();
    return {
      sucesso: true,
      operacaoRealizada: 'SOFT_DELETE',
      mensagem: 'Alternativa não-destrutiva executada com sucesso! O registro foi desativado/arquivado (Soft Delete) e seu histórico foi 100% preservado.',
    };
  }

  if (!challengeId) {
    throw new Error('Identificador do desafio de exclusão não informado.');
  }

  const desafio = desafiosAtivos.get(challengeId);
  if (!desafio) {
    throw new Error('Desafio de exclusão não encontrado ou expirado. Inicie um novo processo de verificação.');
  }

  if (Date.now() > desafio.expiraEm) {
    desafiosAtivos.delete(challengeId);
    throw new Error('O tempo para confirmação do desafio expirou por motivos de segurança. Inicie novamente.');
  }

  if (desafio.empresaId !== empresaId || desafio.usuarioId !== usuarioId) {
    throw new Error('Violação de segurança: o desafio pertence a outro usuário ou empresa.');
  }

  // --- ETAPA 1: Apresentação do Impacto e Confirmação da Leitura das Consequências ---
  if (etapa === 1) {
    desafio.etapaAtual = 2;
    return {
      sucesso: true,
      mensagem: 'Etapa 1/3 concluída: impacto compreendido. Proceda para a Etapa 2 digitando a frase de confirmação e justificativa.',
      desafio: {
        challengeId: desafio.challengeId,
        etapaAtual: 2,
        proximaEtapa: 3,
        impacto: desafio.impacto,
        fraseConfirmacaoObrigatoria: desafio.fraseEsperada,
        expiraEm: new Date(desafio.expiraEm).toISOString(),
      },
    };
  }

  // --- ETAPA 2: Digitação Exata da Frase de Confirmação e Justificativa Obrigatória ---
  if (etapa === 2) {
    if (!fraseDigitada || fraseDigitada.trim().toUpperCase() !== desafio.fraseEsperada.trim().toUpperCase()) {
      throw new Error(`Frase de confirmação incorreta. Você deve digitar exatamente: "${desafio.fraseEsperada}"`);
    }

    if (!justificativa || justificativa.trim().length < 10) {
      throw new Error('É obrigatório fornecer uma justificativa fundamentada de no mínimo 10 caracteres para fins de auditoria.');
    }

    desafio.justificativa = justificativa.trim();
    desafio.etapaAtual = 3;

    return {
      sucesso: true,
      mensagem: 'Etapa 2/3 concluída: frase e justificativa validadas. Proceda para a Etapa 3 informando a senha de autenticação administrativa do Dono.',
      desafio: {
        challengeId: desafio.challengeId,
        etapaAtual: 3,
        proximaEtapa: 'CONCLUIDO',
        impacto: desafio.impacto,
        fraseConfirmacaoObrigatoria: desafio.fraseEsperada,
        expiraEm: new Date(desafio.expiraEm).toISOString(),
      },
    };
  }

  // --- ETAPA 3: Validação de Credencial Administrativa e Execução Final ---
  if (etapa === 3) {
    if (!senhaDono) {
      throw new Error('Senha administrativa do Dono é obrigatória para a confirmação final.');
    }

    const senhaCorreta = await verifyPassword(senhaDono, usuarioSenhaHash);
    if (!senhaCorreta) {
      throw new Error('Senha administrativa incorreta. Operação destrutiva cancelada.');
    }

    // Executa a remoção física autorizada
    await onHardDeleteConfirmado();
    desafiosAtivos.delete(challengeId);

    return {
      sucesso: true,
      operacaoRealizada: 'HARD_DELETE',
      mensagem: 'Operação destrutiva validada em 3 etapas consecutivas e executada com registro de auditoria.',
    };
  }

  throw new Error(`Etapa de verificação inválida: ${etapa}`);
}
