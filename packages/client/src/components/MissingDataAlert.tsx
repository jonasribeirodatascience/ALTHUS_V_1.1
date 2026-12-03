import React from 'react';
import { AlertTriangle, Info, ArrowRight } from 'lucide-react';

export interface MissingDataAlertProps {
  /** Nome do indicador ou bloco (ex: 'Lucro líquido (gerencial)', 'CAC') */
  indicador: string;
  /** Variante: 'missing' (faltam dados obrigatórios) ou 'assumed' (valor assumido, ex: usamos zero para depreciação) */
  variant?: 'missing' | 'assumed';
  /** Lista do que falta informar (para variant = 'missing') */
  itensFaltantes?: string[];
  /** Texto informativo quando valor assumido (para variant = 'assumed') */
  mensagemAssumida?: string;
  /** Ação do botão "Corrigir agora" que leva à tela do dado */
  onCorrigirAgora?: () => void;
  rotuloBotao?: string;
  compact?: boolean;
}

/**
 * V-15 — Componente único de alerta de dado faltante (P1 / B-13):
 * Usado nos cards, na DRE, em Despesas e no Painel do Founder:
 * - Ícone + Título "Faltam dados para calcular [indicador]"
 * - Lista do que falta
 * - Botão "Corrigir agora" que leva à tela do dado
 * - Variante informativa para valor assumido ("usamos zero para depreciação")
 * - Cor e texto sempre juntos; não bloqueia o restante da tela; nunca mostra zero no lugar do aviso.
 */
export const MissingDataAlert: React.FC<MissingDataAlertProps> = ({
  indicador,
  variant = 'missing',
  itensFaltantes = [],
  mensagemAssumida,
  onCorrigirAgora,
  rotuloBotao = 'Corrigir agora',
  compact = false,
}) => {
  if (variant === 'assumed') {
    return (
      <div
        role="status"
        className={`rounded-xl bg-[#EFF6FF] border border-[#0056B3]/25 text-[#1E293B] flex items-start justify-between gap-2.5 ${
          compact ? 'p-2.5 text-[11px]' : 'p-3 text-xs'
        }`}
      >
        <div className="flex items-start gap-2 min-w-0">
          <Info className="w-4 h-4 text-[#0056B3] shrink-0 mt-0.5" strokeWidth={1.8} />
          <div className="leading-snug">
            <span className="font-bold text-[#0056B3] mr-1">Valor assumido:</span>
            <span className="text-[#1E293B]">
              {mensagemAssumida || 'Usamos zero para depreciação.'}
            </span>
          </div>
        </div>
        {onCorrigirAgora && (
          <button
            type="button"
            onClick={onCorrigirAgora}
            className="text-[11px] font-bold text-[#0056B3] hover:underline shrink-0 inline-flex items-center gap-0.5"
          >
            <span>Ajustar</span>
            <ArrowRight className="w-3 h-3" strokeWidth={2} />
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={`rounded-xl bg-[#FEF3C7]/80 border border-[#F59E0B]/50 text-[#1E293B] ${
        compact ? 'p-3 space-y-2' : 'p-3.5 space-y-2.5'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#B45309] flex items-center justify-center shrink-0">
          <AlertTriangle className="w-4 h-4" strokeWidth={2} />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="text-xs font-bold text-[#92400E] leading-snug">
            Faltam dados para calcular {indicador}
          </h4>
          {itensFaltantes.length > 0 && (
            <ul className="mt-1 space-y-0.5 text-[11px] text-[#78350F] list-disc list-inside">
              {itensFaltantes.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {onCorrigirAgora && (
        <div className="pt-1 flex justify-end">
          <button
            type="button"
            onClick={onCorrigirAgora}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-bold transition shadow-sm"
          >
            <span>{rotuloBotao}</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
        </div>
      )}
    </div>
  );
};

