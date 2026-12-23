import React, { useState } from 'react';
import { Target, CheckCircle2, Sparkles, Plus, Sliders } from 'lucide-react';
import { formatBRL } from '@althus/shared';
import { NumericInput } from '../../components/NumericInput';

export interface MetasPlanoAcaoViewProps {
  featureFlagAtiva: boolean;
  onToggleFeatureFlag?: (ativa: boolean) => void;
}

export const MetasPlanoAcaoView: React.FC<MetasPlanoAcaoViewProps> = ({
  featureFlagAtiva,
  onToggleFeatureFlag,
}) => {
  const [metaFaturamento, setMetaFaturamento] = useState(0);
  const [metaLucro, setMetaLucro] = useState(0);
  const [acoes, setAcoes] = useState<Array<{ id: string; texto: string; concluida: boolean }>>([]);
  const [novaAcao, setNovaAcao] = useState('');

  if (!featureFlagAtiva) {
    return (
      <div className="althus-card p-8 max-w-2xl mx-auto text-center space-y-5 my-6">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 text-xs font-extrabold uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Em breve</span>
        </div>

        <div className="w-28 h-28 mx-auto rounded-full bg-[#EFF6FF] flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="w-16 h-16 text-[#0056B3]" fill="none">
            <circle cx="50" cy="50" r="38" stroke="currentColor" strokeWidth="6" strokeOpacity="0.25" />
            <circle cx="50" cy="50" r="24" stroke="currentColor" strokeWidth="6" strokeOpacity="0.5" />
            <circle cx="50" cy="50" r="10" fill="currentColor" />
            <path d="M72 28L54 46" stroke="#10B981" strokeWidth="6" strokeLinecap="round" />
          </svg>
        </div>

        <div className="space-y-2 max-w-md mx-auto">
          <h2 className="text-xl font-extrabold text-[#1E293B]">Metas e Plano de Ação</h2>
          <p className="text-sm text-[#64748B] leading-relaxed">
            Defina metas mensais de vendas e lucro e acompanhe um passo a passo prático de ações
            para atingir os objetivos da sua loja.
          </p>
        </div>

        {onToggleFeatureFlag && (
          <div className="pt-4 border-t border-[#EDF2F7]">
            <button
              type="button"
              onClick={() => onToggleFeatureFlag(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold transition shadow-sm"
            >
              <Sliders className="w-4 h-4" />
              <span>Experimentar Metas (Acesso Antecipado)</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="althus-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-bold text-[#1E293B] text-lg">Metas do Mês e Plano de Ação</h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEF3C7] text-[#B45309]">
                Acesso Antecipado
              </span>
            </div>
            <p className="text-xs text-[#64748B]">
              Simule seus objetivos financeiros do mês e organize as ações práticas da equipe.
            </p>
          </div>
        </div>

        {onToggleFeatureFlag && (
          <button
            type="button"
            onClick={() => onToggleFeatureFlag(false)}
            className="px-3.5 py-2 min-h-[40px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#64748B] hover:text-[#1E293B] hover:bg-[#F8FAFC] transition"
          >
            Ocultar prévia
          </button>
        )}
      </div>

      <div className="althus-card-grid grid-cols-1 md:grid-cols-2">
        <div className="althus-card p-5 space-y-3">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Meta de Faturamento Mensal
          </label>
          <div className="flex items-center justify-between gap-3">
            <div className="text-2xl font-extrabold text-[#1E293B] tabular-nums">
              {formatBRL(metaFaturamento)}
            </div>
            <div className="relative w-36">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                R$
              </span>
              <NumericInput
                min={0}
                value={metaFaturamento}
                onChange={setMetaFaturamento}
                placeholder="0,00"
                className="w-full pl-9 pr-2.5 py-1.5 border border-[#CBD5E1] rounded-lg text-xs font-bold text-right text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
              />
            </div>
          </div>
          <input
            type="range"
            min="0"
            max="200000"
            step="1000"
            value={Math.min(metaFaturamento, 200000)}
            onChange={(e) => setMetaFaturamento(Number(e.target.value))}
            className="w-full accent-[#0056B3]"
          />
        </div>

        <div className="althus-card p-5 space-y-3">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Meta de Lucro Líquido Mensal
          </label>
          <div className="flex items-center justify-between gap-3">
            <div className="text-2xl font-extrabold text-[#047857] tabular-nums">
              {formatBRL(metaLucro)}
            </div>
            <div className="relative w-36">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                R$
              </span>
              <NumericInput
                min={0}
                value={metaLucro}
                onChange={setMetaLucro}
                placeholder="0,00"
                className="w-full pl-9 pr-2.5 py-1.5 border border-[#CBD5E1] rounded-lg text-xs font-bold text-right text-[#047857] focus:outline-none focus:border-[#047857]"
              />
            </div>
          </div>
          <input
            type="range"
            min="0"
            max="50000"
            step="500"
            value={Math.min(metaLucro, 50000)}
            onChange={(e) => setMetaLucro(Number(e.target.value))}
            className="w-full accent-[#047857]"
          />
        </div>
      </div>

      <div className="althus-card p-6 space-y-4">
        <h3 className="font-bold text-[#1E293B] text-base">Plano de Ação Prático</h3>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!novaAcao.trim()) return;
            setAcoes((prev) => [
              ...prev,
              { id: String(Date.now()), texto: novaAcao.trim(), concluida: false },
            ]);
            setNovaAcao('');
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={novaAcao}
            onChange={(e) => setNovaAcao(e.target.value)}
            placeholder="Adicionar nova ação para bater a meta..."
            className="flex-1 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
          />
          <button
            type="submit"
            className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" />
            Adicionar
          </button>
        </form>

        {acoes.length === 0 ? (
          <p className="text-xs text-[#64748B] py-2">
            Nenhuma ação cadastrada ainda. Adicione acima as tarefas práticas da semana para
            acompanhar o progresso.
          </p>
        ) : (
          <div className="divide-y divide-[#EDF2F7]">
            {acoes.map((a) => (
              <label
                key={a.id}
                className="py-3 flex items-center gap-3 text-sm cursor-pointer hover:bg-[#F8FAFC] px-2 rounded-lg"
              >
                <input
                  type="checkbox"
                  checked={a.concluida}
                  onChange={() =>
                    setAcoes((prev) =>
                      prev.map((item) =>
                        item.id === a.id ? { ...item, concluida: !item.concluida } : item
                      )
                    )
                  }
                  className="w-4 h-4 rounded text-[#0056B3]"
                />
                <span className={a.concluida ? 'line-through text-[#94A3B8]' : 'text-[#1E293B] font-medium'}>
                  {a.texto}
                </span>
                {a.concluida && <CheckCircle2 className="w-4 h-4 text-[#10B981] ml-auto" />}
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

