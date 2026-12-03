/**
 * ALTHUS by DATALIS — Rotina Diária Idempotente de Ciclo de Trial (30 dias)
 *
 * - Promove trials expirados para TRIAL_EXPIRADO no banco (sem deletar dados — Regra 1)
 * - Dispara lembretes de fim de trial (dias 23, 27, 29 e 30) via EmailService
 */

import { AssinaturasRepository } from '../../db/repositories/assinaturasRepository.js';
import { EmailService } from '../email/emailService.js';

export async function executarCicloDiarioTrials(): Promise<{
  expiradas: number;
  avisosEnviados: number;
}> {
  const { expiradas, avisosElegiveis } =
    await AssinaturasRepository.processarCicloDiarioTrials();

  let avisosEnviados = 0;
  for (const item of avisosElegiveis) {
    const res = await EmailService.enviarAvisoFimTrial({
      email: item.emailDono,
      nome: item.nomeDono,
      nomeFantasia: item.nomeFantasia,
      diasRestantes: item.diasRestantes,
      trialFimIso: item.trialFim,
    });
    if (res.enviado) {
      await AssinaturasRepository.marcarAvisoTrialEnviado(item.empresaId, item.marcoAviso);
      avisosEnviados++;
    }
  }

  return { expiradas, avisosEnviados };
}

