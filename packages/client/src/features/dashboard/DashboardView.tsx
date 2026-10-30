import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { AlertaDTO, RelatorioIndicadoresDTO, formatBRL, formatPercent } from '@althus/shared';

export interface DashboardViewProps {
  alertas: AlertaDTO[];
  relatorioIndicadores: RelatorioIndicadoresDTO;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  alertas,
  relatorioIndicadores,
}) => {
  return (
    <div className="space-y-6">
      {/* ALERTAS DETERMINÍSTICOS (A1 - A10) */}
      {alertas.length > 0 && (
        <div className="bg-white border border-amber-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2 text-amber-900 font-bold">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              <span>Pontos de Atenção (Alertas por Regras Matemáticas)</span>
            </div>
            <span className="text-xs text-slate-500 bg-slate-100 px-2 py-1 rounded">Sem IA · 100% Transparente</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {alertas.map((alerta) => (
              <div
                key={alerta.id}
                className={`p-3.5 rounded-lg border text-sm ${
                  alerta.nivel === 'CRITICO'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold">{alerta.titulo}</span>
                  <span className="text-xs px-2 py-0.5 rounded font-mono font-bold bg-white/70">
                    Regra {alerta.id}
                  </span>
                </div>
                <p className="text-xs mt-1 leading-relaxed opacity-90">{alerta.mensagem}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CARDS DE INDICADORES */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 text-xs font-semibold uppercase block">Faturamento do Mês</span>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {formatBRL(relatorioIndicadores.faturamento.valor)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Ticket Médio: {formatBRL(relatorioIndicadores.ticketMedio.valor)}
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 text-xs font-semibold uppercase block">CMV (Custo Mercadoria)</span>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {formatBRL(relatorioIndicadores.cmv.valor)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Margem: {formatPercent(relatorioIndicadores.margemBrutaPercentual.valor)} ({formatBRL(relatorioIndicadores.lucroBruto.valor)})
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 text-xs font-semibold uppercase block">Resultado Gerencial</span>
          <div className="mt-2 text-2xl font-bold text-emerald-700">
            {formatBRL(relatorioIndicadores.resultadoGerencial.valor)}
          </div>
          <p className="text-xs text-slate-500 mt-1">Antes da retirada do dono</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 text-xs font-semibold uppercase block">Resultado Após Retirada</span>
          <div className="mt-2 text-2xl font-bold text-emerald-700">
            {formatBRL(relatorioIndicadores.resultadoAposRetirada.valor)}
          </div>
          <p className="text-xs text-slate-500 mt-1">Retirada: {formatBRL(3500)}</p>
        </div>
      </div>
    </div>
  );
};
