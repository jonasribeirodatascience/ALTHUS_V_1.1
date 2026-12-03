import React, { useState } from 'react';
import {
  HelpCircle,
  X,
  BookOpen,
  Calculator,
  Database,
  AlertCircle,
  GraduationCap,
} from 'lucide-react';

export interface IndicatorExplainerProps {
  titulo: string;
  significado: string;
  comoCalculado: string;
  dadosUsados?: string;
  limitacoes?: string;
  exemploPratico?: string;
  align?: 'left' | 'right';
  onOpenAcademy?: () => void;
}

/**
 * Padrão único de Ajuda "?" (Seção 2 e Seção 5):
 * Abre um quadro acessível com:
 * 1) O que significa
 * 2) Como é calculado
 * 3) Dados usados
 * 4) Limitações
 * 5) Ligação direta para os Conteúdos educativos (V-17)
 */
export const IndicatorExplainer: React.FC<IndicatorExplainerProps> = ({
  titulo,
  significado,
  comoCalculado,
  dadosUsados = 'Vendas confirmadas, custos de mercadorias e despesas registradas no período selecionado.',
  limitacoes = 'Cálculo gerencial para apoio à decisão rápida do empreendedor; depende do preenchimento atualizado dos lançamentos.',
  exemploPratico,
  onOpenAcademy,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="inline-block relative">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-label={`Ajuda sobre ${titulo}: o que significa, como é calculado, dados usados e limitações`}
        title="O que significa e como é calculado?"
        className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[#64748B] hover:text-[#0056B3] hover:bg-[#DBEAFE]/60 transition focus:outline-none focus:ring-2 focus:ring-[#0056B3]"
      >
        <HelpCircle className="w-4 h-4" strokeWidth={1.8} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="explainer-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1128]/50 backdrop-blur-[1px] p-4"
          onClick={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl max-w-lg w-full p-5 text-left space-y-3.5 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#EDF2F7] pb-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0056B3] bg-[#DBEAFE] px-2.5 py-0.5 rounded-md">
                  Explicação Simples
                </span>
                <h4 id="explainer-title" className="text-base font-bold text-[#1E293B] mt-1.5">
                  {titulo}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar explicação"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#1E293B] hover:bg-[#F4F6F9] focus:outline-none focus:ring-2 focus:ring-[#0056B3]"
              >
                <X className="w-4 h-4" strokeWidth={1.8} />
              </button>
            </div>

            <div className="space-y-2.5 text-[13px] leading-5">
              {/* 1. O que significa */}
              <div className="bg-[#F4F6F9] rounded-xl p-3 border border-[#EDF2F7]">
                <div className="flex items-center gap-1.5 font-bold text-[#1E293B] mb-1">
                  <BookOpen className="w-4 h-4 text-[#0056B3]" strokeWidth={1.8} />
                  <span>O que significa?</span>
                </div>
                <p className="text-[#1E293B]/90">{significado}</p>
              </div>

              {/* 2. Como é calculado */}
              <div className="bg-[#EFF6FF]/70 rounded-xl p-3 border border-[#DBEAFE]">
                <div className="flex items-center gap-1.5 font-bold text-[#0056B3] mb-1">
                  <Calculator className="w-4 h-4 text-[#0056B3]" strokeWidth={1.8} />
                  <span>Como é calculado?</span>
                </div>
                <p className="font-medium text-[#1E293B]">{comoCalculado}</p>
                {exemploPratico && (
                  <p className="text-xs text-[#64748B] mt-1.5 pt-1.5 border-t border-[#DBEAFE]">
                    {exemploPratico}
                  </p>
                )}
              </div>

              {/* 3. Dados usados */}
              <div className="bg-white rounded-xl p-3 border border-[#E2E8F0]">
                <div className="flex items-center gap-1.5 font-bold text-[#1E293B] mb-1 text-xs">
                  <Database className="w-3.5 h-3.5 text-[#047857]" strokeWidth={1.8} />
                  <span>Dados usados</span>
                </div>
                <p className="text-xs text-[#64748B]">{dadosUsados}</p>
              </div>

              {/* 4. Limitações */}
              <div className="bg-[#FEF3C7]/40 rounded-xl p-3 border border-[#F59E0B]/30">
                <div className="flex items-center gap-1.5 font-bold text-[#92400E] mb-1 text-xs">
                  <AlertCircle className="w-3.5 h-3.5 text-[#B45309]" strokeWidth={1.8} />
                  <span>Limitações</span>
                </div>
                <p className="text-xs text-[#78350F]">{limitacoes}</p>
              </div>
            </div>

            <div className="pt-2 border-t border-[#EDF2F7] flex flex-wrap items-center justify-between gap-2">
              {onOpenAcademy ? (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenAcademy();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0056B3] hover:underline"
                >
                  <GraduationCap className="w-4 h-4" strokeWidth={1.8} />
                  <span>Ver exemplo prático nos Conteúdos</span>
                </button>
              ) : (
                <span className="text-[11px] text-[#64748B]">
                  Consulte também a aba <strong>Conteúdos</strong> no menu lateral.
                </span>
              )}

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-2 bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-semibold rounded-lg min-h-[38px] transition focus:outline-none focus:ring-2 focus:ring-[#0056B3]"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
