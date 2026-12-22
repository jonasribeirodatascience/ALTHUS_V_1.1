import React, { useState } from 'react';
import { RotateCcw, CheckCircle2, X, Check, Loader2 } from 'lucide-react';
import { FormaPagamento, VendaDTO, formatBRL } from '@althus/shared';

export interface DevolucoesViewProps {
  vendas: VendaDTO[];
  onRegistrarDevolucaoApi?: (
    vendaId: string,
    payload: {
      itensDevolvidos: Array<{ itemId: string; quantidade: number }>;
      motivo: string;
      formaEstorno: FormaPagamento;
    }
  ) => Promise<void>;
}

export const DevolucoesView: React.FC<DevolucoesViewProps> = ({
  vendas,
  onRegistrarDevolucaoApi,
}) => {
  const [vendaAlvo, setVendaAlvo] = useState<VendaDTO | null>(null);
  const [motivo, setMotivo] = useState('');
  const [formaEstorno, setFormaEstorno] = useState<FormaPagamento>('DINHEIRO');
  const [erroModal, setErroModal] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [avisoSucesso, setAvisoSucesso] = useState<string | null>(null);

  const vendasConfirmadas = vendas.filter((v) => !v.deletedAt && v.status === 'CONFIRMADA');

  const abrirModalDevolucao = (v: VendaDTO) => {
    setVendaAlvo(v);
    setMotivo('');
    setFormaEstorno(v.formaPagamento || 'DINHEIRO');
    setErroModal(null);
  };

  const handleConfirmarDevolucao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendaAlvo) return;
    if (motivo.trim().length < 3) {
      setErroModal('Informe o motivo da troca ou devolução (mínimo 3 caracteres).');
      return;
    }

    const itensDevolvidos = (vendaAlvo.itens || []).map((it) => ({
      itemId: it.id,
      quantidade: it.quantidade,
    }));

    if (itensDevolvidos.length === 0) {
      setErroModal('Esta venda não possui itens detalhados para devolução.');
      return;
    }

    setSalvando(true);
    setErroModal(null);
    try {
      if (onRegistrarDevolucaoApi) {
        await onRegistrarDevolucaoApi(vendaAlvo.id, {
          itensDevolvidos,
          motivo: motivo.trim(),
          formaEstorno,
        });
      }
      setAvisoSucesso(
        'Devolução registrada no banco! As unidades retornaram ao estoque e o estorno foi contabilizado.'
      );
      setTimeout(() => setAvisoSucesso(null), 5000);
      setVendaAlvo(null);
    } catch (err: any) {
      setErroModal(err?.message || 'Não foi possível registrar a devolução.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {avisoSucesso && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-[#D1FAE5] border border-[#10B981] text-xs font-bold text-[#047857] flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{avisoSucesso}</span>
          </div>
          <button type="button" onClick={() => setAvisoSucesso(null)} className="hover:underline">
            Fechar
          </button>
        </div>
      )}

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
              Selecione uma venda confirmada para registrar devolução. Os itens retornam
              automaticamente ao estoque e o estorno é gravado no banco de dados.
            </p>
          </div>
        </div>

        {vendasConfirmadas.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-center text-xs text-[#64748B]">
            Nenhuma venda confirmada disponível para troca ou devolução.
          </div>
        ) : (
          <div className="space-y-3">
            {vendasConfirmadas.map((v) => (
              <div
                key={v.id}
                className="p-4 bg-[#F4F6F9] rounded-xl border border-[#E2E8F0] flex flex-wrap justify-between items-center gap-4"
              >
                <div>
                  <div className="font-bold text-[#1E293B] text-sm">
                    Atendimento #{v.id.slice(-4)}
                  </div>
                  <div className="text-xs text-[#64748B] mt-0.5">
                    Data: {new Date(v.dataHoraVenda).toLocaleString('pt-BR')} · Valor Pago:{' '}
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
                  onClick={() => abrirModalDevolucao(v)}
                  className="px-4 py-2 min-h-[40px] bg-[#FEE2E2] hover:bg-[#EF4444] text-[#B91C1C] hover:text-white rounded-lg text-xs font-bold transition"
                >
                  Registrar Devolução
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {vendaAlvo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0A1128]/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmarDevolucao}
            className="bg-white rounded-2xl border border-[#E2E8F0] max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#1E293B]">Confirmar Devolução</h3>
                <p className="text-xs text-[#64748B]">
                  Atendimento #{vendaAlvo.id.slice(-4)} · {formatBRL(vendaAlvo.valorLiquido)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVendaAlvo(null)}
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

            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                Motivo da troca ou devolução *
              </label>
              <input
                type="text"
                required
                autoFocus
                placeholder="Ex.: Tamanho incorreto ou defeito de fábrica"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                Forma de estorno
              </label>
              <select
                value={formaEstorno}
                onChange={(e) => setFormaEstorno(e.target.value as FormaPagamento)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm bg-white"
              >
                <option value="DINHEIRO">Dinheiro</option>
                <option value="PIX">PIX</option>
                <option value="DEBITO">Cartão de Débito</option>
                <option value="CREDITO">Cartão de Crédito</option>
              </select>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                disabled={salvando}
                onClick={() => setVendaAlvo(null)}
                className="flex-1 py-2.5 px-4 min-h-[42px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#475569]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="flex-1 py-2.5 px-4 min-h-[42px] rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {salvando ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Confirmar estorno</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
