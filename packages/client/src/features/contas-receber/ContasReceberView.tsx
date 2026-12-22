import React, { useState } from 'react';
import { CreditCard, CheckCircle2, X, Check, Loader2 } from 'lucide-react';
import { FormaPagamento, TituloReceberDTO, formatBRL, roundCurrency } from '@althus/shared';
import { IndicatorExplainer } from '../../components/IndicatorExplainer';
import { NumericInput } from '../../components/NumericInput';

export interface ContasReceberViewProps {
  titulosReceber: TituloReceberDTO[];
  setTitulosReceber: React.Dispatch<React.SetStateAction<TituloReceberDTO[]>>;
  onBaixarTituloApi?: (
    tituloId: string,
    valorRecebido: number,
    formaPagamento: FormaPagamento
  ) => Promise<TituloReceberDTO>;
}

export const ContasReceberView: React.FC<ContasReceberViewProps> = ({
  titulosReceber,
  setTitulosReceber,
  onBaixarTituloApi,
}) => {
  const [tituloModal, setTituloModal] = useState<TituloReceberDTO | null>(null);
  const [valorRecebido, setValorRecebido] = useState<number | undefined>(undefined);
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>('PIX');
  const [erroModal, setErroModal] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [avisoSucesso, setAvisoSucesso] = useState<string | null>(null);

  const saldoTotalReceber = titulosReceber.reduce(
    (acc, t) => roundCurrency(acc + t.saldoRestante),
    0
  );

  const abrirModalRecebimento = (t: TituloReceberDTO) => {
    setTituloModal(t);
    setValorRecebido(t.saldoRestante);
    setFormaPagamento('PIX');
    setErroModal(null);
  };

  const handleConfirmarRecebimento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tituloModal) return;
    setErroModal(null);

    const valNum = roundCurrency(valorRecebido ?? 0);
    if (valNum <= 0 || valNum > tituloModal.saldoRestante) {
      setErroModal(
        `Informe um valor entre R$ 0,01 e ${formatBRL(tituloModal.saldoRestante)}.`
      );
      return;
    }

    setSalvando(true);
    try {
      if (onBaixarTituloApi) {
        const atualizado = await onBaixarTituloApi(tituloModal.id, valNum, formaPagamento);
        setTitulosReceber((prev) =>
          prev.map((item) => (item.id === atualizado.id ? atualizado : item))
        );
      } else {
        setTitulosReceber((prev) =>
          prev.map((item) =>
            item.id === tituloModal.id
              ? {
                  ...item,
                  saldoRestante: roundCurrency(item.saldoRestante - valNum),
                  status:
                    roundCurrency(item.saldoRestante - valNum) === 0
                      ? 'PAGO_TOTAL'
                      : 'PAGO_PARCIAL',
                }
              : item
          )
        );
      }

      setAvisoSucesso(
        `Recebimento de ${formatBRL(valNum)} (${tituloModal.clienteNome}) salvo no banco com sucesso!`
      );
      setTimeout(() => setAvisoSucesso(null), 4500);
      setTituloModal(null);
    } catch (err: any) {
      setErroModal(err?.message || 'Não foi possível registrar o recebimento.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-4">
      {avisoSucesso && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-[#D1FAE5] border border-[#10B981] text-xs font-bold text-[#047857] flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{avisoSucesso}</span>
          </div>
          <button
            type="button"
            onClick={() => setAvisoSucesso(null)}
            className="hover:underline"
          >
            Fechar
          </button>
        </div>
      )}

      <div className="althus-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EDF2F7] pb-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#B45309] text-white flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" strokeWidth={1.8} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="font-bold text-[#1E293B] text-lg">
                  Crediário da Loja &amp; Contas a Receber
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
            <strong className="text-2xl font-extrabold text-[#B91C1C] tabular-nums">
              {formatBRL(saldoTotalReceber)}
            </strong>
          </div>
        </div>

        {titulosReceber.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-center text-xs text-[#64748B]">
            Nenhuma conta a receber em aberto no momento. Vendas finalizadas como <strong>A Prazo</strong> no PDV aparecem automaticamente aqui.
          </div>
        ) : (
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
                    <td className="py-3.5 px-4 text-[#64748B] tabular-nums">{t.dataVencimento}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-[#B91C1C] tabular-nums">
                      {formatBRL(t.saldoRestante)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          t.status === 'PAGO_TOTAL'
                            ? 'bg-[#D1FAE5] text-[#047857]'
                            : t.status === 'VENCIDO'
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : 'bg-[#FEF3C7] text-[#B45309]'
                        }`}
                      >
                        {t.status === 'PAGO_TOTAL'
                          ? 'Quitado'
                          : t.status === 'VENCIDO'
                          ? 'Vencido'
                          : t.status === 'PAGO_PARCIAL'
                          ? 'Pago Parcial'
                          : 'Em Aberto'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {t.saldoRestante > 0 && (
                        <button
                          type="button"
                          onClick={() => abrirModalRecebimento(t)}
                          className="px-3 py-1.5 min-h-[36px] bg-[#047857] hover:bg-[#065F46] text-white rounded-lg text-xs font-bold transition"
                        >
                          Receber Pagamento
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Baixa de Recebimento */}
      {tituloModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0A1128]/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmarRecebimento}
            className="bg-white rounded-2xl border border-[#E2E8F0] max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#1E293B]">Registrar Recebimento</h3>
                <p className="text-xs text-[#64748B]">{tituloModal.clienteNome}</p>
              </div>
              <button
                type="button"
                onClick={() => setTituloModal(null)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F6F9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {erroModal && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold">
                {erroModal}
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
              <span className="text-[#64748B]">Saldo devedor atual</span>
              <strong className="text-sm font-extrabold text-[#B91C1C] tabular-nums">
                {formatBRL(tituloModal.saldoRestante)}
              </strong>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                Valor recebido agora (R$) *
              </label>
              <div className="flex items-stretch rounded-xl border border-[#CBD5E1] bg-white overflow-hidden focus-within:border-[#047857]">
                <span className="px-3 flex items-center justify-center bg-[#F1F5F9] border-r border-[#CBD5E1] text-xs font-extrabold text-[#047857]">
                  R$
                </span>
                <NumericInput
                  allowEmpty
                  min={0}
                  max={tituloModal.saldoRestante}
                  value={valorRecebido}
                  onChangeOptional={(val) => setValorRecebido(val)}
                  placeholder="0,00"
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm font-bold text-[#1E293B] tabular-nums focus:outline-none bg-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                Forma de recebimento
              </label>
              <select
                value={formaPagamento}
                onChange={(e) => setFormaPagamento(e.target.value as FormaPagamento)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm bg-white"
              >
                <option value="PIX">PIX</option>
                <option value="DINHEIRO">Dinheiro</option>
                <option value="DEBITO">Cartão de Débito</option>
                <option value="CREDITO">Cartão de Crédito</option>
              </select>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                disabled={salvando}
                onClick={() => setTituloModal(null)}
                className="flex-1 py-2.5 px-4 min-h-[42px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#475569]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="flex-1 py-2.5 px-4 min-h-[42px] rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {salvando ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Confirmar baixa</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
