import React from 'react';
import { CreditCard } from 'lucide-react';
import { TituloReceberDTO, formatBRL } from '@althus/shared';

export interface ContasReceberViewProps {
  titulosReceber: TituloReceberDTO[];
  setTitulosReceber: React.Dispatch<React.SetStateAction<TituloReceberDTO[]>>;
}

export const ContasReceberView: React.FC<ContasReceberViewProps> = ({
  titulosReceber,
  setTitulosReceber,
}) => {
  const handleBaixarRecebimento = (t: TituloReceberDTO) => {
    const valor = prompt(
      `Valor a receber de ${t.clienteNome} (Saldo: ${formatBRL(t.saldoRestante)}):`,
      t.saldoRestante.toString()
    );
    if (valor) {
      const valNum = parseFloat(valor);
      if (valNum > 0 && valNum <= t.saldoRestante) {
        setTitulosReceber((prev) =>
          prev.map((item) =>
            item.id === t.id
              ? {
                  ...item,
                  saldoRestante: item.saldoRestante - valNum,
                  status: item.saldoRestante - valNum === 0 ? 'PAGO_TOTAL' : 'PAGO_PARCIAL',
                }
              : item
          )
        );
        alert(`Recebimento de ${formatBRL(valNum)} registrado com sucesso! Adicionado ao fluxo de caixa de hoje.`);
      }
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-lg flex items-center space-x-2">
              <CreditCard className="w-5 h-5 text-amber-600" />
              <span>Contas a Receber (Vendas a Prazo / Fiado)</span>
            </h3>
            <p className="text-xs text-slate-500">
              Acompanhe o saldo devedor por cliente, títulos vencidos (Alerta A9) e baixe recebimentos para alimentar o fluxo de caixa.
            </p>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs font-semibold uppercase">
              <tr>
                <th className="py-2.5 px-4">Cliente</th>
                <th className="py-2.5 px-4">Telefone</th>
                <th className="py-2.5 px-4">Vencimento</th>
                <th className="py-2.5 px-4 text-right">Saldo Devedor</th>
                <th className="py-2.5 px-4 text-center">Status</th>
                <th className="py-2.5 px-4 text-center">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {titulosReceber.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-bold text-slate-900">{t.clienteNome}</td>
                  <td className="py-3 px-4 text-slate-600">{t.clienteTelefone || '—'}</td>
                  <td className="py-3 px-4 text-slate-600 font-mono">{t.dataVencimento}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-red-700">
                    {formatBRL(t.saldoRestante)}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        t.status === 'VENCIDO' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {t.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <button
                      onClick={() => handleBaixarRecebimento(t)}
                      className="px-2.5 py-1 bg-emerald-700 text-white rounded font-semibold hover:bg-emerald-800 transition"
                    >
                      Baixar Recebimento
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
