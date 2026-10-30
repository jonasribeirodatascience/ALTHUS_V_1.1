import React from 'react';
import { Archive } from 'lucide-react';
import { DespesaDTO, formatBRL } from '@althus/shared';

export interface DespesasViewProps {
  despesas: DespesaDTO[];
  onRequestSafeguard: (despesaId: string, descricao: string, valor: number) => void;
}

export const DespesasView: React.FC<DespesasViewProps> = ({
  despesas,
  onRequestSafeguard,
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-slate-500 text-xs font-semibold uppercase">
          <tr>
            <th className="py-3 px-4">Descrição</th>
            <th className="py-3 px-4">Tipo</th>
            <th className="py-3 px-4">Vencimento</th>
            <th className="py-3 px-4 text-right">Valor</th>
            <th className="py-3 px-4 text-center">Salvaguarda</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {despesas
            .filter((d) => !d.deletedAt)
            .map((d) => (
              <tr key={d.id}>
                <td className="py-3 px-4 font-semibold text-slate-900">{d.descricao}</td>
                <td className="py-3 px-4 text-xs">{d.tipo}</td>
                <td className="py-3 px-4 text-xs font-mono">{d.dataVencimento}</td>
                <td className="py-3 px-4 text-right font-mono font-bold">{formatBRL(d.valor)}</td>
                <td className="py-3 px-4 text-center">
                  <button
                    onClick={() => onRequestSafeguard(d.id, d.descricao, d.valor)}
                    className="text-slate-400 hover:text-amber-600 p-1.5 rounded-lg hover:bg-amber-50 transition"
                    title="Inativar com salvaguarda (Regra 1)"
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
};
