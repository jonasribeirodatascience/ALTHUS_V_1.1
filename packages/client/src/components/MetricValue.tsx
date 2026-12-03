import React from 'react';
import { formatCompactBRL, formatPercent, Decimal } from '@althus/shared';
import { TrendingDown } from 'lucide-react';

export interface MetricValueProps {
  value: number | Decimal | string | null | undefined;
  type?: 'currency' | 'percent' | 'integer' | 'decimal';
  suffix?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  abbreviateThreshold?: number;
  className?: string;
  showNegativeBadge?: boolean;
}

/**
 * V-08 — Números nos cards sem ultrapassá-los (P0):
 * - Algarismos tabulares (tabular-nums)
 * - Tamanho de fonte fluido dentro de limites (clamp) conforme a largura do card
 * - Valores grandes abreviados (R$ 1,2 mil; R$ 3,4 mi; R$ 9,9 bi) com valor completo em dica (title) e leitor de tela (aria-label)
 * - Nunca corta dígitos nem quebra o número em duas linhas (whitespace-nowrap)
 * - Unidade (R$, %) menor ao lado do número
 * - Negativos com sinal explícito (−) e texto/ícone, não só cor
 */
export const MetricValue: React.FC<MetricValueProps> = ({
  value,
  type = 'currency',
  suffix,
  size = 'lg',
  abbreviateThreshold = 100000,
  className = '',
  showNegativeBadge = true,
}) => {
  const sizeClass =
    size === 'sm'
      ? 'text-[clamp(0.95rem,1.2vw,1.125rem)]'
      : size === 'md'
      ? 'text-[clamp(1.1rem,1.4vw,1.35rem)]'
      : size === 'xl'
      ? 'text-[clamp(1.35rem,2vw,1.85rem)]'
      : 'text-[clamp(1.15rem,1.6vw,1.5rem)]';

  if (type === 'currency') {
    const formatted = formatCompactBRL(value, abbreviateThreshold);
    return (
      <div className={`inline-flex flex-wrap items-baseline gap-1.5 max-w-full ${className}`}>
        <span
          title={formatted.fullTooltip}
          aria-label={formatted.fullTooltip}
          className={`inline-flex items-baseline whitespace-nowrap tabular-nums font-extrabold tracking-tight leading-tight ${sizeClass} ${
            formatted.isNegative ? 'text-[#B91C1C]' : 'text-[#1E293B]'
          }`}
        >
          {formatted.sign && (
            <span className="mr-0.5 font-extrabold" aria-hidden="true">
              {formatted.sign}
            </span>
          )}
          <span
            className="text-[0.68em] font-bold text-[#64748B] mr-1 select-none"
            aria-hidden="true"
          >
            {formatted.unit}
          </span>
          <span aria-hidden="true">{formatted.numericText}</span>
        </span>

        {formatted.isNegative && showNegativeBadge && (
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#FEE2E2] text-[#B91C1C] shrink-0">
            <TrendingDown className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
            <span>Negativo</span>
          </span>
        )}
      </div>
    );
  }

  if (type === 'percent') {
    const num = value instanceof Decimal ? value.toNumber() : Number(value || 0);
    const isNeg = num < 0;
    const absPct = formatPercent(Math.abs(num), 1).replace('%', '');
    const fullLabel = `${isNeg ? '−' : ''}${absPct}%`;

    return (
      <div className={`inline-flex flex-wrap items-baseline gap-1.5 max-w-full ${className}`}>
        <span
          title={fullLabel}
          aria-label={fullLabel}
          className={`inline-flex items-baseline whitespace-nowrap tabular-nums font-extrabold tracking-tight leading-tight ${sizeClass} ${
            isNeg ? 'text-[#B91C1C]' : 'text-[#1E293B]'
          }`}
        >
          {isNeg && (
            <span className="mr-0.5" aria-hidden="true">
              −
            </span>
          )}
          <span aria-hidden="true">{absPct}</span>
          <span
            className="text-[0.68em] font-bold text-[#64748B] ml-0.5 select-none"
            aria-hidden="true"
          >
            %
          </span>
        </span>
        {isNeg && showNegativeBadge && (
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#FEE2E2] text-[#B91C1C] shrink-0">
            <TrendingDown className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
            <span>Negativo</span>
          </span>
        )}
      </div>
    );
  }

  const num = value instanceof Decimal ? value.toNumber() : Number(value || 0);
  const isNeg = num < 0;
  const formattedInt = new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: type === 'decimal' ? 2 : 0,
  }).format(Math.abs(num));
  const fullText = `${isNeg ? '−' : ''}${formattedInt}${suffix ? ` ${suffix}` : ''}`;

  return (
    <span
      title={fullText}
      aria-label={fullText}
      className={`inline-flex items-baseline whitespace-nowrap tabular-nums font-extrabold tracking-tight leading-tight ${sizeClass} ${
        isNeg ? 'text-[#B91C1C]' : 'text-[#1E293B]'
      } ${className}`}
    >
      {isNeg && <span className="mr-0.5">−</span>}
      <span>{formattedInt}</span>
      {suffix && <span className="text-[0.68em] font-bold text-[#64748B] ml-1">{suffix}</span>}
    </span>
  );
};

