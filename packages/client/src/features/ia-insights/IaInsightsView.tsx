import React, { useState } from 'react';
import {
  Sparkles,
  Send,
  AlertTriangle,
  Clock,
  TrendingUp,
  Target,
  Lock,
  Info,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { AlertaDTO } from '@althus/shared';
import { TabId } from '../../components/Navigation';

export interface IaInsightsViewProps {
  alertas?: AlertaDTO[];
  onNavigate?: (tab: TabId) => void;
}

/**
 * Ecrã IA & Insights
 * Exibe alertas reais e acionáveis calculados agora sobre os dados da loja,
 * além da prévia transparente do assistente de IA conversacional ("Em breve").
 */
export const IaInsightsView: React.FC<IaInsightsViewProps> = ({ alertas = [], onNavigate }) => {
  const [pergunta, setPergunta] = useState('');
  const [avisoInteracao, setAvisoInteracao] = useState(false);

  const handlePerguntar = (e: React.FormEvent) => {
    e.preventDefault();
    setAvisoInteracao(true);
  };

  return (
    <div className="space-y-6">
      {/* AVISO EXPLÍCITO DE FUNCIONALIDADE EM DESENVOLVIMENTO (NÃO DISPONÍVEL NO MVP) */}
      <div className="bg-[#EFF6FF] border border-[#0056B3]/30 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-card">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0056B3] text-white flex items-center justify-center shrink-0 mt-0.5">
            <Lock className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#0056B3]">
                Módulo em Desenvolvimento · Ainda Não Disponível nesta Versão (MVP)
              </span>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-[#FEF3C7] text-[#B45309]">
                Lançamento Futuro
              </span>
            </div>
            <p className="text-xs text-[#1E293B] mt-1 leading-relaxed">
              O motor de <strong>Inteligência Artificial Conversacional do ALTHUS</strong> ainda
              não foi desenvolvido e não faz parte desta versão inicial. Confira abaixo uma{' '}
              <strong>prévia demonstrativa</strong> de como ele responderá dúvidas sobre vendas,
              estoque e finanças nas próximas atualizações.
            </p>
          </div>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="px-3.5 py-2 min-h-[40px] rounded-lg bg-white border border-[#0056B3]/30 text-[#0056B3] text-xs font-semibold hover:bg-[#DBEAFE]/50 transition shrink-0"
          >
            Ver Indicadores Ativos Hoje
          </button>
        )}
      </div>

      {/* BANNER GRADIENTE AZUL-VERDE (Fiel a IA & Insights@2x.png) */}
      <section className="rounded-2xl p-6 lg:p-8 bg-gradient-to-r from-[#0A2540] via-[#0B4F6C] to-[#0B6E4F] text-white shadow-card relative overflow-hidden">
        <div className="max-w-2xl space-y-3 relative z-10">
          <div className="flex flex-wrap items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#00D2FF]" strokeWidth={2} />
            <h2 className="text-lg lg:text-xl font-bold tracking-tight">
              Pergunte à IA & Insights ALTHUS
            </h2>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/15 text-[#00D2FF] border border-white/20">
              Prévia · Em breve
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
            Sua inteligência para vender mais e lucrar melhor. Faça uma pergunta sobre vendas,
            estoque ou finanças.
          </p>

          <form onSubmit={handlePerguntar} className="pt-2">
            <div className="bg-white rounded-xl p-1.5 flex items-center gap-2 shadow-md max-w-xl">
              <input
                type="text"
                value={pergunta}
                onChange={(e) => setPergunta(e.target.value)}
                placeholder="Ex.: o que devo repor primeiro esta semana?"
                aria-label="Digite uma pergunta de teste para conhecer a futura IA do Althus"
                className="flex-1 px-3 py-2 text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none bg-transparent"
              />
              <button
                type="submit"
                aria-label="Testar prévia da pergunta"
                className="w-11 h-11 rounded-lg bg-[#0056B3] hover:bg-[#004494] text-white flex items-center justify-center transition shrink-0"
              >
                <Send className="w-4 h-4" strokeWidth={1.8} />
              </button>
            </div>
          </form>

          {avisoInteracao && (
            <div className="mt-3 p-3 rounded-xl bg-[#0A1128]/70 border border-[#00D2FF]/40 text-xs text-slate-100 flex items-center gap-2.5">
              <Info className="w-4 h-4 text-[#00D2FF] shrink-0" strokeWidth={1.8} />
              <span>
                <strong>Em breve no seu ALTHUS!</strong> O chat de Inteligência Artificial está em
                desenvolvimento e será liberado nas próximas versões. Enquanto isso, você já pode
                usar os <strong>Alertas Importantes</strong> e a <strong>Formação de Preços</strong>{' '}
                100% funcionais no sistema!
              </span>
            </div>
          )}
        </div>
      </section>

      {/* INSIGHTS E ALERTAS REAIS ATIVOS HOJE SOBRE OS DADOS DA SUA LOJA */}
      <section className="althus-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF2F7] pb-3">
          <div>
            <h3 className="text-sm font-bold text-[#1E293B]">
              Diagnóstico Automático Ativo Hoje ({alertas.length} ponto{alertas.length === 1 ? '' : 's'} de atenção)
            </h3>
            <p className="text-xs text-[#64748B]">
              Regras financeiras e de estoque executadas em tempo real sobre os dados reais da sua empresa.
            </p>
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0056B3] hover:underline"
            >
              <span>Abrir Painel Geral</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {alertas.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-xs font-medium flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Nenhum alerta crítico detectado neste momento! Conforme você registra vendas, produtos
              e despesas, os diagnósticos automáticos aparecem aqui.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {alertas.map((alerta) => (
              <div
                key={alerta.id}
                className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                  alerta.nivel === 'CRITICO'
                    ? 'bg-[#FEF2F2] border-[#FECACA]'
                    : alerta.nivel === 'ATENCAO'
                      ? 'bg-[#FFFBEB] border-[#FDE68A]'
                      : 'bg-[#EFF6FF] border-[#BFDBFE]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[#1E293B] font-bold">{alerta.titulo}</strong>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      alerta.nivel === 'CRITICO'
                        ? 'bg-[#FEE2E2] text-[#B91C1C]'
                        : alerta.nivel === 'ATENCAO'
                          ? 'bg-[#FEF3C7] text-[#B45309]'
                          : 'bg-[#DBEAFE] text-[#1D4ED8]'
                    }`}
                  >
                    {alerta.nivel === 'CRITICO'
                      ? 'Crítico'
                      : alerta.nivel === 'ATENCAO'
                        ? 'Atenção'
                        : 'Informativo'}
                  </span>
                </div>
                <p className="text-[#475569] leading-relaxed">{alerta.mensagem}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* CABEÇALHO DA VITRINE DE RECOMENDAÇÕES */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <h3 className="text-sm font-bold text-[#1E293B]">
            Exemplos de Recomendações Automáticas (Prévia da Futura IA)
          </h3>
          <p className="text-xs text-[#64748B]">
            Veja como o sistema cruzará dados de giro, margem e sazonalidade quando este módulo for
            lançado:
          </p>
        </div>
      </div>

      {/* GRELHA DE CARTÕES DE RECOMENDAÇÃO (Fiel a IA & Insights@2x.png) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Crítico */}
        <div className="althus-card p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" strokeWidth={1.8} />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#F4F6F9] text-[#64748B]">
                  Prévia
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FEE2E2] text-[#B91C1C]">
                  Crítico
                </span>
              </div>
            </div>

            <h4 className="text-base font-bold text-[#1E293B] leading-snug">
              Alertas inteligentes de reposição de estoque
            </h4>

            <p className="text-[13px] text-[#64748B] leading-5">
              Identificará automaticamente os itens mais vendidos que estão próximos de zerar na
              prateleira para evitar perda de vendas.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('produtos')}
              className="text-xs font-bold text-[#0056B3] hover:underline"
            >
              Ver estoque atual
            </button>
          </div>
        </div>

        {/* Card 2: Atenção (Estoque sem giro) */}
        <div className="althus-card p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center">
                <Clock className="w-5 h-5" strokeWidth={1.8} />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#F4F6F9] text-[#64748B]">
                  Prévia
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FEF3C7] text-[#B45309]">
                  Atenção
                </span>
              </div>
            </div>

            <h4 className="text-base font-bold text-[#1E293B] leading-snug">
              Detecção de capital parado em estoque sem giro
            </h4>

            <p className="text-[13px] text-[#64748B] leading-5">
              Sinalizará mercadorias há mais de 60 dias sem saída, sugerindo promoções ou kits com
              os itens de maior giro para liberar dinheiro no caixa.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('produtos')}
              className="text-xs font-bold text-[#0056B3] hover:underline"
            >
              Revisar produtos
            </button>
          </div>
        </div>

        {/* Card 3: Atenção (Custo de mercadorias) */}
        <div className="althus-card p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center">
                <TrendingUp className="w-5 h-5" strokeWidth={1.8} />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#F4F6F9] text-[#64748B]">
                  Prévia
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FEF3C7] text-[#B45309]">
                  Atenção
                </span>
              </div>
            </div>

            <h4 className="text-base font-bold text-[#1E293B] leading-snug">
              Monitoramento de variação no custo de compras
            </h4>

            <p className="text-[13px] text-[#64748B] leading-5">
              Avisará quando o custo de reposição de um fornecedor subir e mostrar o impacto direto
              na sua margem de lucro antes da próxima compra.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('nfe')}
              className="text-xs font-bold text-[#0056B3] hover:underline"
            >
              Ver compras
            </button>
          </div>
        </div>

        {/* Card 4: Meta */}
        <div className="althus-card p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-[#DBEAFE] text-[#0056B3] flex items-center justify-center">
                <Target className="w-5 h-5" strokeWidth={1.8} />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#F4F6F9] text-[#64748B]">
                  Prévia
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#DBEAFE] text-[#0056B3]">
                  Meta
                </span>
              </div>
            </div>

            <h4 className="text-base font-bold text-[#1E293B] leading-snug">
              Projeção automática de metas do mês
            </h4>

            <p className="text-[13px] text-[#64748B] leading-5">
              Comparará o ritmo diário real de vendas com a meta configurada pela loja, indicando o
              quanto falta para fechar o mês no azul.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('dashboard')}
              className="text-xs font-bold text-[#0056B3] hover:underline"
            >
              Ver metas no Painel
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

