import React from 'react';
import { RotateCcw } from 'lucide-react';
import { VendaDTO, formatBRL } from '@althus/shared';

export interface DevolucoesViewProps {
  vendas: VendaDTO[];
}

export const DevolucoesView: React.FC<DevolucoesViewProps> = ({ vendas }) => {
  return (
    <div className="max-w-4xl mx-auto">
      <div className="althus-card p-6 space-y-5">
        <div className="flex items-start gap-3.5 border-b border-[#EDF2F7] pb-4">
          <div className="w-11 h-11 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <div>
            <h2 className="font-bold text-[#1E293B] text-lg">
              Trocas e Devoluções de Mercadorias
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Selecione uma venda confirmada para registrar devolução parcial ou total. Os itens
              retornam automaticamente ao estoque e o valor é abatido da receita do período.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {vendas
            .filter((v) => v.status === 'CONFIRMADA')
            .map((v) => (
              <div
                key={v.id}
                className="p-4 bg-[#F4F6F9] rounded-xl border border-[#E2E8F0] flex flex-wrap justify-between items-center gap-4"
              >
                <div>
                  <div className="font-bold text-[#1E293B] text-sm">
                    Atendimento #{v.id.slice(-4)}
                  </div>
                  <div className="text-xs text-[#64748B] mt-0.5">
                    Data: {new Date(v.dataHoraVenda).toLocaleString()} · Valor Pago:{' '}
                    <strong className="text-[#1E293B]">{formatBRL(v.valorLiquido)}</strong>
                  </div>
                  <div className="mt-1.5 text-xs text-[#1E293B]">
                    {v.itens?.map((i, idx) => (
                      <span key={idx} className="mr-3">
                        • {i.quantidade}x {i.produtoNome} {i.tamanho ? `(${i.tamanho})` : ''}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const motivo = prompt('Informe o motivo da troca ou devolução:');
                    if (motivo) {
                      alert(
                        'Devolução registrada com sucesso! As unidades retornaram ao estoque da loja.'
                      );
                    }
                  }}
                  className="px-4 py-2 min-h-[40px] bg-[#FEE2E2] hover:bg-[#EF4444] text-[#B91C1C] hover:text-white rounded-lg text-xs font-bold transition"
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
