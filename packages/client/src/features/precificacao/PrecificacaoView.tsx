import React from 'react';
import { Calculator } from 'lucide-react';
import { ParametrosPrecificacao, formatBRL } from '@althus/shared';

export interface PrecificacaoViewProps {
  calcParams: ParametrosPrecificacao;
  setCalcParams: React.Dispatch<React.SetStateAction<ParametrosPrecificacao>>;
  resultadoPrecificacao: { data: any; erro: string | null };
}

export const PrecificacaoView: React.FC<PrecificacaoViewProps> = ({
  calcParams,
  setCalcParams,
  resultadoPrecificacao,
}) => {
  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm max-w-2xl mx-auto space-y-4">
      <h3 className="font-bold text-slate-900 text-lg flex items-center space-x-2">
        <Calculator className="w-5 h-5 text-emerald-700" />
        <span>Calculadora por Markup Divisor (F-29)</span>
      </h3>
      <p className="text-xs text-slate-500">
        Calcula o preço de venda de forma matematicamente segura usando a fórmula do Markup Divisor com arredondamento comercial (,90).
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Custo Unitário (R$)</label>
          <input
            type="number"
            step="0.10"
            value={calcParams.custoUnitario}
            onChange={(e) =>
              setCalcParams((prev) => ({ ...prev, custoUnitario: parseFloat(e.target.value) || 0 }))
            }
            className="w-full p-2 border border-slate-300 rounded text-sm font-mono"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Despesas Variáveis (%)</label>
          <input
            type="number"
            step="0.5"
            value={calcParams.despesasVariaveisPercentual}
            onChange={(e) =>
              setCalcParams((prev) => ({
                ...prev,
                despesasVariaveisPercentual: parseFloat(e.target.value) || 0,
              }))
            }
            className="w-full p-2 border border-slate-300 rounded text-sm font-mono"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Despesas Fixas (%)</label>
          <input
            type="number"
            step="0.5"
            value={calcParams.despesasFixasPercentual}
            onChange={(e) =>
              setCalcParams((prev) => ({
                ...prev,
                despesasFixasPercentual: parseFloat(e.target.value) || 0,
              }))
            }
            className="w-full p-2 border border-slate-300 rounded text-sm font-mono"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Margem de Lucro Desejada (%)</label>
          <input
            type="number"
            step="0.5"
            value={calcParams.margemLucroDesejadaPercentual}
            onChange={(e) =>
              setCalcParams((prev) => ({
                ...prev,
                margemLucroDesejadaPercentual: parseFloat(e.target.value) || 0,
              }))
            }
            className="w-full p-2 border border-slate-300 rounded text-sm font-mono"
          />
        </div>
      </div>

      <div className="p-4 bg-slate-50 rounded-xl space-y-3">
        <div className="flex justify-between text-sm">
          <span>Custo: {formatBRL(calcParams.custoUnitario)}</span>
          <span>
            DV: {calcParams.despesasVariaveisPercentual}% | DF: {calcParams.despesasFixasPercentual}% | ML:{' '}
            {calcParams.margemLucroDesejadaPercentual}%
          </span>
        </div>
        {resultadoPrecificacao.erro && (
          <div className="p-2 bg-red-100 text-red-800 text-xs rounded font-medium">
            {resultadoPrecificacao.erro}
          </div>
        )}
        {resultadoPrecificacao.data && (
          <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
            <span className="font-bold text-slate-700">Preço Sugerido (Terminado em ,90):</span>
            <span className="text-2xl font-black text-emerald-800 font-mono">
              {formatBRL(resultadoPrecificacao.data.precoSugeridoFinal)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
