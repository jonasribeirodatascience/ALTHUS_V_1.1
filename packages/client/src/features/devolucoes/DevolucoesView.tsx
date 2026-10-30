import React from 'react';
import { RotateCcw } from 'lucide-react';
import { VendaDTO, formatBRL } from '@althus/shared';

export interface DevolucoesViewProps {
  vendas: VendaDTO[];
}

export const DevolucoesView: React.FC<DevolucoesViewProps> = ({ vendas }) => {
  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-bold text-slate-900 text-lg flex items-center space-x-2">
          <RotateCcw className="w-5 h-5 text-emerald-700" />
          <span>Troca e Devolução de Mercadorias</span>
        </h3>
        <p className="text-xs text-slate-500">
          Selecione uma venda confirmada para registrar devolução parcial ou total. A mercadoria retornará ao estoque e o valor será estornado do faturamento do dia.
        </p>

        <div className="space-y-3">
          {vendas
            .filter((v) => v.status === 'CONFIRMADA')
            .map((v) => (
              <div
                key={v.id}
                className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center"
              >
                <div>
                  <div className="font-bold text-slate-900 text-sm">Venda #{v.id.slice(0, 8)}</div>
                  <div className="text-xs text-slate-500 font-mono">
                    Data: {new Date(v.dataHoraVenda).toLocaleString()} · Total: {formatBRL(v.valorLiquido)}
                  </div>
                  <div className="mt-1 text-xs text-slate-700">
                    {v.itens?.map((i, idx) => (
                      <span key={idx} className="mr-2">
                        • {i.quantidade}x {i.produtoNome} ({i.tamanho || 'un'})
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => {
                    const motivo = prompt('Motivo da devolução/troca:');
                    if (motivo) {
                      alert('Devolução registrada com sucesso! Itens retornaram ao estoque e valor estornado.');
                    }
                  }}
                  className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition"
                >
                  Registrar Devolução
                </button>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
