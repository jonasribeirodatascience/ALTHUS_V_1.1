import React from 'react';
import { CreditCard } from 'lucide-react';
import { TituloReceberDTO, formatBRL } from '@althus/shared';
import { IndicatorExplainer } from '../../components/IndicatorExplainer';

export interface ContasReceberViewProps {
  titulosReceber: TituloReceberDTO[];
  setTitulosReceber: React.Dispatch<React.SetStateAction<TituloReceberDTO[]>>;
}

export const ContasReceberView: React.FC<ContasReceberViewProps> = ({
  titulosReceber,
  setTitulosReceber,
}) => {
  const saldoTotalReceber = titulosReceber.reduce((acc, t) => acc + t.saldoRestante, 0);

  const handleBaixarRecebimento = (t: TituloReceberDTO) => {
    const valor = prompt(
      `Registrar recebimento de ${t.clienteNome} (Saldo em aberto: ${formatBRL(t.saldoRestante)}):`,
      t.saldoRestante.toString()
    );
    if (valor) {
      const valNum = parseFloat(valor.replace(',', '.'));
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
        alert(
          `Recebimento de ${formatBRL(valNum)} confirmado! O valor já entrou no fluxo de caixa de hoje.`
        );
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="althus-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EDF2F7] pb-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#B45309] text-white flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" strokeWidth={1.8} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="font-bold text-[#1E293B] text-lg">
                  Crediário da Loja & Contas a Receber
                </h2>
                <IndicatorExplainer
                  titulo="Saldo Total a Receber de Clientes"
                  significado="Representa o total vendido a prazo (crediário/fiado) que ainda aguarda pagamento pelos clientes."
                  comoCalculado="Soma do Valor Total das Vendas a Prazo − Pagamentos Parciais ou Totais já recebidos."
                />
              </div>
              <p className="text-xs text-[#64748B]">
                Acompanhe os valores em aberto por cliente e dê baixa nos recebimentos para atualizar
                o caixa.
              </p>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] block">
              SALDO TOTAL EM ABERTO
            </span>
            <strong className="text-2xl font-extrabold text-[#B91C1C]">
              {formatBRL(saldoTotalReceber)}
            </strong>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] text-[#64748B] text-xs font-medium">
              <tr>
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">Telefone</th>
                <th className="py-3 px-4">Vencimento</th>
                <th className="py-3 px-4 text-right">Saldo em Aberto</th>
                <th className="py-3 px-4">Situação</th>
                <th className="py-3 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7] text-[13px]">
              {titulosReceber.map((t) => (
                <tr key={t.id} className="hover:bg-[#F8FAFC] transition">
                  <td className="py-3.5 px-4 font-semibold text-[#1E293B]">{t.clienteNome}</td>
                  <td className="py-3.5 px-4 text-[#64748B]">{t.clienteTelefone || '—'}</td>
                  <td className="py-3.5 px-4 text-[#64748B]">{t.dataVencimento}</td>
                  <td className="py-3.5 px-4 text-right font-bold text-[#B91C1C]">
                    {formatBRL(t.saldoRestante)}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        t.status === 'VENCIDO'
                          ? 'bg-[#FEE2E2] text-[#B91C1C]'
                          : t.status === 'PAGO_TOTAL'
                          ? 'bg-[#D1FAE5] text-[#047857]'
                          : 'bg-[#FEF3C7] text-[#B45309]'
                      }`}
                    >
                      {t.status === 'VENCIDO'
                        ? 'Em atraso'
                        : t.status === 'PAGO_TOTAL'
                        ? 'Quitado'
                        : 'Em aberto'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {t.saldoRestante > 0 && (
                      <button
                        type="button"
                        onClick={() => handleBaixarRecebimento(t)}
                        className="px-3.5 py-2 min-h-[38px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-lg text-xs font-semibold transition"
                      >
                        Receber pagamento
                      </button>
                    )}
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
