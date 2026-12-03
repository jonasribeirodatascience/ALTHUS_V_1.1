import React from 'react';
import {
  Sparkles,
  Lock,
  ArrowRight,
  Clock,
  ShieldCheck,
  Crown,
} from 'lucide-react';
import {
  AssinaturaDTO,
  FeatureKey,
  PlanoAssinatura,
  avaliarAcessoAssinatura,
  obterPlanoCatalogo,
  planoMinimoParaFuncionalidade,
  formatBRL,
} from '@althus/shared';

interface TrialBannerProps {
  assinatura: AssinaturaDTO | null;
  onIrParaAssinatura: () => void;
}

export const TrialBanner: React.FC<TrialBannerProps> = ({
  assinatura,
  onIrParaAssinatura,
}) => {
  if (!assinatura) return null;
  const avaliacao = assinatura.avaliacao || avaliarAcessoAssinatura(assinatura);
  if (!avaliacao.emPeriodoTeste) return null;

  const urgente = avaliacao.diasRestantesTrial <= 7;
  const dataFimBr = avaliacao.trialFim
    ? new Date(avaliacao.trialFim).toLocaleDateString('pt-BR')
    : '';

  return (
    <div
      role="status"
      className={`px-4 lg:px-7 py-2.5 text-xs flex flex-wrap items-center justify-between gap-3 border-b ${
        urgente
          ? 'bg-[#FEF3C7] border-[#F59E0B]/40 text-[#92400E]'
          : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
      }`}
    >
      <div className="flex items-center gap-2 font-medium">
        {urgente ? (
          <Clock className="w-4 h-4 text-[#B45309] shrink-0" />
        ) : (
          <Sparkles className="w-4 h-4 text-[#0056B3] shrink-0" />
        )}
        <span>
          <strong>
            Teste grátis de 30 dias ativo ·{' '}
            {avaliacao.diasRestantesTrial === 1
              ? 'Último dia restante'
              : `${avaliacao.diasRestantesTrial} dias restantes`}
          </strong>{' '}
          (até {dataFimBr}) — 100% das funcionalidades liberadas.
        </span>
      </div>

      <button
        type="button"
        onClick={onIrParaAssinatura}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
          urgente
            ? 'bg-[#B45309] hover:bg-[#92400E] text-white'
            : 'bg-[#0056B3] hover:bg-[#004494] text-white'
        }`}
      >
        <span>Ver Planos (Mensal ou Anual · 2 meses grátis)</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

interface PlanUpgradePromptProps {
  feature: FeatureKey;
  tituloFuncionalidade: string;
  planoAtual: PlanoAssinatura;
  onIrParaAssinatura: () => void;
}

export const PlanUpgradePrompt: React.FC<PlanUpgradePromptProps> = ({
  feature,
  tituloFuncionalidade,
  planoAtual,
  onIrParaAssinatura,
}) => {
  const planoMinimo = planoMinimoParaFuncionalidade(feature);
  const infoMinimo = obterPlanoCatalogo(planoMinimo);

  return (
    <div className="max-w-xl mx-auto my-8 althus-card p-8 text-center space-y-5 border border-[#CBD5E1]">
      <div className="w-14 h-14 rounded-2xl bg-[#DBEAFE] text-[#0056B3] flex items-center justify-center mx-auto">
        <Crown className="w-7 h-7" />
      </div>

      <div className="space-y-2">
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F1F5F9] text-[#475569] text-[11px] font-bold">
          <Lock className="w-3 h-3" />
          Disponível a partir do {infoMinimo.nome}
        </span>
        <h2 className="text-xl font-extrabold text-[#1E293B]">
          {tituloFuncionalidade}
        </h2>
        <p className="text-sm text-[#64748B] leading-relaxed">
          Seu plano atual é o <strong>Plano {planoAtual}</strong>. Para utilizar{' '}
          <strong>{tituloFuncionalidade}</strong> após o período de teste, faça upgrade para o{' '}
          <strong>{infoMinimo.nome}</strong> (a partir de{' '}
          <strong>{formatBRL(infoMinimo.valorMensalEquivalenteAnual)}/mês</strong> no plano anual
          com 2 meses grátis ou <strong>{formatBRL(infoMinimo.valorMensal)}/mês</strong> no mensal).
        </p>
      </div>

      <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] flex items-center justify-center gap-2">
        <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
        <span>Todos os seus dados cadastrados durante o teste estão 100% preservados.</span>
      </div>

      <button
        type="button"
        onClick={onIrParaAssinatura}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-sm font-bold shadow-sm transition"
      >
        <span>Ver Planos e Fazer Upgrade</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
};

