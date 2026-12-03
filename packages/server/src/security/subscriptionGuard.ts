/**
 * ALTHUS by DATALIS — Guard de Assinatura, Trial (30 dias) e Entitlements na Fonte (Regra 3)
 *
 * Regras:
 * - Durante os 30 dias de TRIAL: 100% das funcionalidades liberadas
 * - Após o Trial (status ATIVA): bloqueio estrito por plano (ESSENCIAL, PROFISSIONAL, ENTERPRISE)
 * - Se TRIAL_EXPIRADO / SUSPENSA / CANCELADA: bloqueio na fonte com HTTP 402 Payment Required
 *   (preservando 100% dos dados — Regra 1)
 */

import { FastifyReply, FastifyRequest } from 'fastify';
import {
  FeatureKey,
  avaliarAcessoAssinatura,
  empresaPossuiFuncionalidade,
  planoMinimoParaFuncionalidade,
} from '@althus/shared';
import { AssinaturasRepository } from '../db/repositories/assinaturasRepository.js';
import { isBillingLiveEnabled } from '../modules/billing/stripeService.js';

export function requireSubscriptionFeature(feature?: FeatureKey) {
  return async function subscriptionPreHandler(
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    if (!request.user) {
      reply.status(401).send({ error: 'Sessão não autenticada.' });
      return;
    }

    // Perfil FOUNDER acessa apenas rotas globais de métricas SaaS
    if (request.user.role === 'FOUNDER') {
      return;
    }

    const empresaId = request.user.empresaId;
    const assinatura = await AssinaturasRepository.obterPorEmpresa(empresaId);

    if (!assinatura) {
      reply.status(402).send({
        error: 'Assinatura não localizada para esta empresa.',
        code: 'SUBSCRIPTION_INACTIVE',
      });
      return;
    }

    const avaliacao = avaliarAcessoAssinatura(assinatura);

    // Promove status no banco caso o trial de 30 dias tenha acabado de vencer
    if (assinatura.status === 'TRIAL' && avaliacao.statusEfetivo === 'TRIAL_EXPIRADO') {
      await AssinaturasRepository.marcarTrialExpirado(empresaId);
    }

    if (!avaliacao.acessoPermitido) {
      // Marco 1 (antes de ligar o Stripe Live): se BILLING_LIVE_ENABLED=false e for apenas trial expirado,
      // evita travar o cliente sem ter checkout live disponível (a menos que ENFORCE_TRIAL_EXPIRY=true)
      const enforcePaywall =
        isBillingLiveEnabled() || process.env.ENFORCE_TRIAL_EXPIRY === 'true';

      if (enforcePaywall || avaliacao.statusEfetivo !== 'TRIAL_EXPIRADO') {
        reply.status(402).send({
          error:
            avaliacao.statusEfetivo === 'TRIAL_EXPIRADO'
              ? 'Seu período de teste grátis de 30 dias encerrou. Escolha um plano para continuar usando o ALTHUS — todos os seus dados estão preservados.'
              : 'Assinatura inativa ou suspensa. Regularize na aba Minha Assinatura para retomar o acesso.',
          code:
            avaliacao.statusEfetivo === 'TRIAL_EXPIRADO'
              ? 'TRIAL_EXPIRED'
              : 'SUBSCRIPTION_INACTIVE',
          trialFim: avaliacao.trialFim,
          statusAssinatura: avaliacao.statusEfetivo,
        });
        return;
      }
    }

    // Bloqueio por plano após o término do trial (Decisão 2)
    if (feature && !empresaPossuiFuncionalidade(assinatura, feature)) {
      const planoMinimo = planoMinimoParaFuncionalidade(feature);
      reply.status(403).send({
        error: `Esta funcionalidade está disponível a partir do Plano ${planoMinimo}. Faça upgrade na aba Minha Assinatura para liberar imediatamente.`,
        code: 'PLAN_UPGRADE_REQUIRED',
        funcionalidade: feature,
        planoAtual: assinatura.plano,
        planoMinimo,
      });
      return;
    }
  };
}

