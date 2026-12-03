import React, { useState, useEffect, useCallback } from 'react';
import {
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ShieldCheck,
  Download,
  RefreshCw,
  ExternalLink,
  Loader2,
  XCircle,
  Sparkles,
  Check,
  Clock,
} from 'lucide-react';
import {
  AssinaturaDTO,
  CATALOGO_PLANOS_ALTHUS,
  FaturaAssinaturaDTO,
  PeriodicidadePlano,
  PlanoAssinatura,
  StatusAssinatura,
  avaliarAcessoAssinatura,
  formatBRL,
  obterPlanoCatalogo,
} from '@althus/shared';
import { apiRequest, ApiError } from '../../lib/apiClient';

interface AssinaturaViewProps {
  assinaturaInicial?: AssinaturaDTO | null;
  modoPaywall?: boolean;
  onAssinaturaAtualizada?: (nova: AssinaturaDTO) => void;
}

function rotuloStatusAssinatura(
  status: StatusAssinatura,
  diasRestantesTrial?: number
): {
  texto: string;
  classes: string;
  icone: 'OK' | 'TRIAL' | 'ALERTA' | 'ERRO';
} {
  switch (status) {
    case 'TRIAL':
      return {
        texto:
          diasRestantesTrial !== undefined
            ? `Teste Grátis Ativo · ${diasRestantesTrial} dia(s) restante(s)`
            : 'Teste Grátis de 30 Dias Ativo',
        classes: 'bg-[#DBEAFE] text-[#1D4ED8]',
        icone: 'TRIAL',
      };
    case 'TRIAL_EXPIRADO':
      return {
        texto: 'Período de Teste Encerrado',
        classes: 'bg-[#FEE2E2] text-[#B91C1C]',
        icone: 'ERRO',
      };
    case 'ATIVA':
      return {
        texto: 'Assinatura Ativa e em Dia',
        classes: 'bg-[#D1FAE5] text-[#047857]',
        icone: 'OK',
      };
    case 'ATRASADA':
    case 'INADIMPLENTE':
      return {
        texto: 'Pagamento em Atraso',
        classes: 'bg-[#FEF3C7] text-[#B45309]',
        icone: 'ALERTA',
      };
    case 'SUSPENSA':
      return {
        texto: 'Assinatura Suspensa',
        classes: 'bg-[#FEE2E2] text-[#B91C1C]',
        icone: 'ERRO',
      };
    case 'CANCELADA':
      return {
        texto: 'Assinatura Cancelada',
        classes: 'bg-[#F1F5F9] text-[#475569]',
        icone: 'ERRO',
      };
  }
}

export const AssinaturaView: React.FC<AssinaturaViewProps> = ({
  assinaturaInicial = null,
  modoPaywall = false,
  onAssinaturaAtualizada,
}) => {
  const [assinatura, setAssinatura] = useState<AssinaturaDTO | null>(assinaturaInicial);
  const [faturas, setFaturas] = useState<FaturaAssinaturaDTO[]>([]);
  const [billingLiveEnabled, setBillingLiveEnabled] = useState<boolean>(false);
  const [carregando, setCarregando] = useState<boolean>(true);

  const [mostrarSeletorPlano, setMostrarSeletorPlano] = useState<boolean>(modoPaywall);
  const [planoSelecionado, setPlanoSelecionado] = useState<PlanoAssinatura>(
    assinaturaInicial?.plano || 'PROFISSIONAL'
  );
  const [periodicidade, setPeriodicidade] = useState<PeriodicidadePlano>('ANUAL');
  const [carregandoAcao, setCarregandoAcao] = useState<'checkout' | 'portal' | null>(null);
  const [feedback, setFeedback] = useState<{ tipo: 'sucesso' | 'info' | 'erro'; texto: string } | null>(
    null
  );

  const carregarAssinatura = useCallback(async () => {
    setCarregando(true);
    try {
      const data = await apiRequest<{
        assinatura: AssinaturaDTO | null;
        faturas: FaturaAssinaturaDTO[];
        billingLiveEnabled: boolean;
      }>('/api/assinatura');

      setAssinatura(data.assinatura);
      setFaturas(data.faturas || []);
      setBillingLiveEnabled(Boolean(data.billingLiveEnabled));
      if (data.assinatura) {
        setPlanoSelecionado(data.assinatura.plano);
        if (data.assinatura.periodicidade) {
          setPeriodicidade(data.assinatura.periodicidade);
        }
        if (
          data.assinatura.status === 'TRIAL' ||
          data.assinatura.status === 'TRIAL_EXPIRADO' ||
          data.assinatura.status === 'CANCELADA' ||
          data.assinatura.status === 'SUSPENSA'
        ) {
          setMostrarSeletorPlano(true);
        }
        onAssinaturaAtualizada?.(data.assinatura);
      }
    } catch (err: any) {
      setFeedback({
        tipo: 'erro',
        texto: err instanceof ApiError ? err.message : 'Não foi possível carregar os dados da assinatura.',
      });
    } finally {
      setCarregando(false);
    }
  }, [onAssinaturaAtualizada]);

  useEffect(() => {
    carregarAssinatura();

    const params = new URLSearchParams(window.location.search);
    const checkoutStatus = params.get('checkout');
    if (checkoutStatus === 'sucesso') {
      setFeedback({
        tipo: 'sucesso',
        texto: 'Pagamento recebido! Sua assinatura está sendo ativada automaticamente.',
      });
    } else if (checkoutStatus === 'cancelado') {
      setFeedback({
        tipo: 'info',
        texto: 'Checkout cancelado. Nenhuma cobrança foi realizada.',
      });
    }
  }, [carregarAssinatura]);

  const avaliacao = assinatura ? assinatura.avaliacao || avaliarAcessoAssinatura(assinatura) : null;
  const planoAtualInfo = obterPlanoCatalogo(assinatura?.plano || 'PROFISSIONAL');
  const badgeStatus = rotuloStatusAssinatura(
    avaliacao?.statusEfetivo || assinatura?.status || 'TRIAL',
    avaliacao?.diasRestantesTrial
  );

  const handleIniciarCheckout = async (planoDestino: PlanoAssinatura) => {
    setCarregandoAcao('checkout');
    setFeedback(null);

    try {
      const data = await apiRequest<{
        sucesso: boolean;
        modo: string;
        checkoutUrl?: string;
        mensagem?: string;
      }>('/api/assinatura/checkout', {
        method: 'POST',
        body: {
          plano: planoDestino,
          periodicidade,
          metodoPagamento: 'CARTAO',
        },
      });

      if (data.checkoutUrl && data.checkoutUrl.startsWith('https://')) {
        window.location.href = data.checkoutUrl;
        return;
      }

      setFeedback({
        tipo: 'info',
        texto:
          data.mensagem ||
          'Checkout online em ativação — você será avisado antes do término do período de 30 dias grátis.',
      });
    } catch (err: any) {
      setFeedback({
        tipo: 'erro',
        texto:
          err instanceof ApiError
            ? err.message
            : 'Erro de comunicação ao iniciar contratação do plano.',
      });
    } finally {
      setCarregandoAcao(null);
    }
  };

  const handleAbrirPortalCobranca = async () => {
    setCarregandoAcao('portal');
    setFeedback(null);
    try {
      const data = await apiRequest<{ portalUrl?: string }>('/api/assinatura/portal', {
        method: 'POST',
        body: {},
      });
      if (data.portalUrl && data.portalUrl.startsWith('https://')) {
        window.open(data.portalUrl, '_blank', 'noopener,noreferrer');
        setFeedback({
          tipo: 'sucesso',
          texto: 'Portal seguro de pagamento aberto em uma nova aba.',
        });
      }
    } catch (err: any) {
      setFeedback({
        tipo: 'erro',
        texto: err instanceof ApiError ? err.message : 'Não foi possível abrir o portal de cobrança.',
      });
    } finally {
      setCarregandoAcao(null);
    }
  };

  if (carregando) {
    return (
      <div className="althus-card p-10 flex items-center justify-center gap-2 text-sm text-[#64748B]">
        <Loader2 className="w-4 h-4 animate-spin text-[#0056B3]" />
        <span>Carregando dados da assinatura...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {modoPaywall && (
        <div className="p-5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] space-y-2">
          <h2 className="text-base font-extrabold text-[#991B1B] flex items-center gap-2">
            <Clock className="w-5 h-5" />
            <span>Seu período de teste grátis de 30 dias terminou</span>
          </h2>
          <p className="text-xs text-[#7F1D1D] leading-relaxed">
            <strong>Todos os seus produtos, vendas, clientes e relatórios estão 100% salvos e preservados.</strong>{' '}
            Escolha abaixo o plano ideal para a sua loja (Mensal ou Anual com 2 meses grátis) para
            liberar o acesso novamente na hora.
          </p>
        </div>
      )}

      <div className="althus-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-[#1E293B] text-lg">Minha Assinatura e Planos</h2>
            <p className="text-xs text-[#64748B]">
              Teste grátis de 30 dias com todas as funcionalidades. Após o período, escolha seu plano
              Mensal ou Anual (2 meses grátis).
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${badgeStatus.classes}`}
        >
          {badgeStatus.icone === 'OK' && <CheckCircle2 className="w-4 h-4" />}
          {badgeStatus.icone === 'TRIAL' && <Sparkles className="w-4 h-4" />}
          {badgeStatus.icone === 'ALERTA' && <AlertTriangle className="w-4 h-4" />}
          {badgeStatus.icone === 'ERRO' && <XCircle className="w-4 h-4" />}
          <span>{badgeStatus.texto}</span>
        </span>
      </div>

      {!billingLiveEnabled && (
        <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E3A8A] flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#0056B3] shrink-0 mt-0.5" />
          <div>
            <strong>Período de lançamento — Teste grátis de 30 dias ativo:</strong> aproveite 100%
            das funcionalidades sem cartão de crédito. O checkout online (Mensal ou Anual com 2
            meses grátis) será liberado automaticamente antes do final do seu período de teste.
          </div>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`p-4 rounded-xl text-xs font-bold border flex items-center justify-between gap-3 ${
            feedback.tipo === 'sucesso'
              ? 'bg-[#D1FAE5]/70 border-[#10B981]/40 text-[#047857]'
              : feedback.tipo === 'info'
                ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8]'
                : 'bg-[#FEE2E2]/80 border-[#EF4444]/40 text-[#B91C1C]'
          }`}
        >
          <span>{feedback.texto}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline opacity-80 hover:opacity-100"
          >
            Fechar
          </button>
        </div>
      )}

      {assinatura && (
        <div className="althus-card-grid grid-cols-1 md:grid-cols-2">
          <div className="althus-card p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#0056B3]">
                {avaliacao?.emPeriodoTeste ? 'Acesso Atual (Teste Grátis)' : 'Plano Atual'}
              </span>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xl font-extrabold text-[#1E293B]">
                  {avaliacao?.emPeriodoTeste
                    ? 'Acesso Completo (30 dias)'
                    : planoAtualInfo.nome}
                </h3>
                <span className="text-xl font-extrabold text-[#1E293B] tabular-nums">
                  {avaliacao?.emPeriodoTeste
                    ? 'Grátis'
                    : formatBRL(assinatura.valorCobranca ?? assinatura.valorMensal)}
                  {!avaliacao?.emPeriodoTeste && (
                    <span className="text-xs font-normal text-[#64748B]">
                      /{assinatura.periodicidade === 'ANUAL' ? 'ano' : 'mês'}
                    </span>
                  )}
                </span>
              </div>
              <p className="text-xs text-[#64748B]">
                {avaliacao?.emPeriodoTeste
                  ? `Todas as funcionalidades estão liberadas até ${
                      avaliacao.trialFim
                        ? new Date(avaliacao.trialFim).toLocaleDateString('pt-BR')
                        : 'o fim do teste'
                    }. Após o período, você escolhe o plano ideal.`
                  : planoAtualInfo.descricao}
              </p>
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={carregandoAcao !== null}
                onClick={() => setMostrarSeletorPlano((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#0056B3] hover:bg-[#004494] disabled:opacity-60 text-white text-xs font-bold transition shadow-sm"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {mostrarSeletorPlano
                    ? 'Ocultar Planos'
                    : avaliacao?.emPeriodoTeste
                      ? 'Escolher Plano'
                      : 'Alterar Plano'}
                </span>
              </button>
            </div>
          </div>

          <div className="althus-card p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Cobrança e Renovação
              </span>
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-bold text-[#1E293B]">
                  {assinatura.metodoPagamento === 'TRIAL_GRATIS'
                    ? 'Nenhum cartão cadastrado (Teste Grátis)'
                    : assinatura.metodoPagamento}
                </div>
                <ShieldCheck className="w-5 h-5 text-[#10B981] shrink-0" />
              </div>
              <p className="text-xs text-[#64748B]">
                {avaliacao?.emPeriodoTeste
                  ? `Fim do teste grátis: ${
                      avaliacao.trialFim
                        ? new Date(avaliacao.trialFim).toLocaleDateString('pt-BR')
                        : assinatura.proximoVencimento
                    }.`
                  : `Próximo vencimento previsto: ${assinatura.proximoVencimento}.`}
              </p>
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={carregandoAcao !== null || !billingLiveEnabled || !assinatura.stripeCustomerId}
                onClick={handleAbrirPortalCobranca}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] disabled:opacity-50 text-[#1E293B] text-xs font-bold transition"
              >
                {carregandoAcao === 'portal' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ExternalLink className="w-3.5 h-3.5 text-[#0056B3]" />
                )}
                <span>Gerenciar Pagamento / Cancelar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {mostrarSeletorPlano && (
        <div className="althus-card p-6 space-y-5 border border-[#0056B3]/30 bg-[#F8FAFC]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-[#1E293B] text-base">
                Planos de Assinatura ALTHUS
              </h3>
              <p className="text-xs text-[#64748B]">
                {avaliacao?.emPeriodoTeste
                  ? 'Se contratar durante o teste grátis, a primeira cobrança só ocorre após o dia 30.'
                  : 'Após o período de teste, o acesso às funcionalidades segue o plano escolhido.'}
              </p>
            </div>

            {/* Alternador Mensal vs. Anual (2 meses grátis) */}
            <div className="inline-flex rounded-xl bg-white p-1 border border-[#CBD5E1] shadow-sm">
              <button
                type="button"
                onClick={() => setPeriodicidade('MENSAL')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                  periodicidade === 'MENSAL'
                    ? 'bg-[#0056B3] text-white'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                Mensal
              </button>
              <button
                type="button"
                onClick={() => setPeriodicidade('ANUAL')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  periodicidade === 'ANUAL'
                    ? 'bg-[#0056B3] text-white'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                <span>Anual</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    periodicidade === 'ANUAL'
                      ? 'bg-[#10B981] text-white'
                      : 'bg-[#D1FAE5] text-[#047857]'
                  }`}
                >
                  2 meses grátis
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {CATALOGO_PLANOS_ALTHUS.map((plano) => {
              const selecionado = planoSelecionado === plano.codigo;
              const isAtual =
                assinatura?.status === 'ATIVA' && assinatura.plano === plano.codigo;

              return (
                <div
                  key={plano.codigo}
                  onClick={() => setPlanoSelecionado(plano.codigo)}
                  className={`cursor-pointer rounded-2xl p-5 bg-white border-2 transition flex flex-col justify-between space-y-4 ${
                    selecionado
                      ? 'border-[#0056B3] shadow-md'
                      : 'border-[#E2E8F0] hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[#1E293B]">{plano.nome}</span>
                      {isAtual ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#DBEAFE] text-[#1D4ED8] text-[10px] font-bold">
                          Atual
                        </span>
                      ) : plano.destaque ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] text-[10px] font-bold">
                          Mais Popular
                        </span>
                      ) : null}
                    </div>

                    {periodicidade === 'ANUAL' ? (
                      <div className="space-y-0.5">
                        <div className="text-2xl font-extrabold text-[#1E293B] tabular-nums">
                          {formatBRL(plano.valorMensalEquivalenteAnual)}
                          <span className="text-xs font-normal text-[#64748B]">/mês</span>
                        </div>
                        <div className="text-[11px] text-[#047857] font-bold tabular-nums">
                          {formatBRL(plano.valorAnual)}/ano · Economize {formatBRL(plano.economiaAnual)}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        <div className="text-2xl font-extrabold text-[#1E293B] tabular-nums">
                          {formatBRL(plano.valorMensal)}
                          <span className="text-xs font-normal text-[#64748B]">/mês</span>
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          Cobrança mensal sem fidelidade
                        </div>
                      </div>
                    )}

                    <ul className="space-y-1.5 pt-2 border-t border-[#F1F5F9]">
                      {plano.recursosResumo.map((rec) => (
                        <li key={rec} className="flex items-start gap-1.5 text-xs text-[#475569]">
                          <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={carregandoAcao !== null}
              onClick={() => handleIniciarCheckout(planoSelecionado)}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#0056B3] hover:bg-[#004494] disabled:opacity-60 text-white text-xs font-bold shadow-sm transition"
            >
              {carregandoAcao === 'checkout' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {billingLiveEnabled
                  ? `Assinar ${obterPlanoCatalogo(planoSelecionado).nome} (${
                      periodicidade === 'ANUAL' ? 'Anual' : 'Mensal'
                    })`
                  : `Selecionar ${obterPlanoCatalogo(planoSelecionado).nome} (${
                      periodicidade === 'ANUAL' ? 'Anual' : 'Mensal'
                    })`}
              </span>
            </button>
          </div>
        </div>
      )}

      <div className="althus-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#0056B3]" />
          <h3 className="font-bold text-[#1E293B] text-base">Histórico de Faturas</h3>
        </div>

        {faturas.length === 0 ? (
          <p className="text-xs text-[#64748B] py-4">
            Nenhuma fatura gerada até o momento. Durante o teste grátis de 30 dias não há cobranças.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] text-[#64748B] text-xs font-medium">
                <tr>
                  <th className="py-3 px-4">Competência</th>
                  <th className="py-3 px-4">Vencimento</th>
                  <th className="py-3 px-4">Situação</th>
                  <th className="py-3 px-4 text-right">Valor</th>
                  <th className="py-3 px-4 text-right">Recibo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7] text-xs">
                {faturas.map((f) => (
                  <tr key={f.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-4 font-bold text-[#1E293B]">{f.competencia}</td>
                    <td className="py-3.5 px-4 text-[#64748B] tabular-nums">{f.vencimento}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold ${
                          f.status === 'PAGA'
                            ? 'bg-[#D1FAE5] text-[#047857]'
                            : f.status === 'VENCIDA'
                              ? 'bg-[#FEE2E2] text-[#B91C1C]'
                              : 'bg-[#FEF3C7] text-[#B45309]'
                        }`}
                      >
                        {f.status === 'PAGA'
                          ? 'Paga'
                          : f.status === 'VENCIDA'
                            ? 'Vencida'
                            : f.status === 'CANCELADA'
                              ? 'Cancelada'
                              : 'Pendente'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-[#1E293B] tabular-nums">
                      {formatBRL(f.valor)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {f.faturaUrl && f.faturaUrl.startsWith('https://') ? (
                        <a
                          href={f.faturaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#0056B3] hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Abrir</span>
                        </a>
                      ) : (
                        <span className="text-[#94A3B8]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
