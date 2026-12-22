import React, { useState } from 'react';
import { Printer, Download, X, FileText, AlertOctagon, CheckCircle2 } from 'lucide-react';
import { VendaDTO, formatBRL } from '@althus/shared';
import {
  formatarDocumentoEmpresa,
  formatarFormaPagamento,
  gerarPdfComprovanteBlob,
  imprimirComprovanteHtml,
} from '../lib/pdfComprovante';

export interface ComprovanteModalProps {
  venda: VendaDTO | null;
  nomeEmpresa: string;
  documentoEmpresa?: string;
  clienteNome?: string;
  operadorNome?: string;
  onClose: () => void;
}

export const ComprovanteModal: React.FC<ComprovanteModalProps> = ({
  venda,
  nomeEmpresa,
  documentoEmpresa,
  clienteNome,
  operadorNome = 'Gestor',
  onClose,
}) => {
  const [formato, setFormato] = useState<'80mm' | 'A4'>('80mm');
  const [statusAcao, setStatusAcao] = useState<string | null>(null);

  if (!venda) return null;

  const numeroSeq = String(
    (venda as any).numeroSequencial || venda.id.replace(/\D/g, '').slice(-4) || '0001'
  ).padStart(4, '0');
  const nomeArquivoPadrao = `comprovante-venda-${numeroSeq}.pdf`;
  const isCancelada = venda.status === 'CANCELADA';
  const docInfo = formatarDocumentoEmpresa(documentoEmpresa);
  const dataObj = new Date(venda.dataHoraVenda);
  const dataFormatada = Number.isNaN(dataObj.getTime())
    ? '—'
    : dataObj.toLocaleDateString('pt-BR');
  const horaFormatada = Number.isNaN(dataObj.getTime())
    ? ''
    : dataObj.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      });

  const payloadPdf = {
    venda,
    numeroSeq,
    nomeEmpresa: nomeEmpresa || 'Minha Empresa',
    documentoEmpresa,
    clienteNome: clienteNome || 'Consumidor final',
    operadorNome,
    formato,
  };

  const handlePrint = () => {
    setStatusAcao(null);
    imprimirComprovanteHtml(payloadPdf);
  };

  const handleDownloadComprovante = () => {
    const blob = gerarPdfComprovanteBlob(payloadPdf);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nomeArquivoPadrao;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusAcao(`PDF "${nomeArquivoPadrao}" baixado com sucesso!`);
    setTimeout(() => setStatusAcao(null), 3500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1128]/60 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`bg-white rounded-2xl shadow-2xl border border-[#E2E8F0] w-full overflow-hidden transition-all ${
          formato === 'A4' ? 'max-w-2xl' : 'max-w-sm'
        }`}
      >
        {/* Barra superior de controle (não impressa) */}
        <div className="no-print bg-[#0A1128] px-5 py-3.5 text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#38BDF8]" />
            <span className="text-xs font-bold">Comprovante #{numeroSeq}</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg bg-white/10 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setFormato('80mm')}
                className={`px-2.5 py-1 rounded-md font-bold transition ${
                  formato === '80mm' ? 'bg-[#0056B3] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Bobina 80 mm
              </button>
              <button
                type="button"
                onClick={() => setFormato('A4')}
                className={`px-2.5 py-1 rounded-md font-bold transition ${
                  formato === 'A4' ? 'bg-[#0056B3] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Folha A4
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar comprovante"
              className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Corpo do Comprovante (imprimível em 80mm ou A4) */}
        <div
          id="althus-printable-receipt"
          className={`p-6 space-y-4 text-[#1E293B] ${
            formato === '80mm' ? 'print-receipt-80mm font-mono text-xs' : 'print-receipt-a4 text-sm'
          }`}
        >
          {/* Faixa CANCELADA quando aplicável */}
          {isCancelada && (
            <div className="p-3 rounded-xl bg-[#FEE2E2] border-2 border-[#B91C1C] text-[#B91C1C] text-center font-extrabold uppercase tracking-widest flex items-center justify-center gap-2">
              <AlertOctagon className="w-5 h-5 shrink-0" />
              <span>CANCELADA</span>
            </div>
          )}

          {/* Cabeçalho com Nome e CPF ou CNPJ real da empresa */}
          <div className="text-center border-b border-dashed border-[#CBD5E1] pb-3 space-y-0.5">
            <h3 className="font-extrabold text-base uppercase tracking-tight text-[#1E293B]">
              {nomeEmpresa || 'Minha Empresa'}
            </h3>
            {docInfo && (
              <p className="text-xs text-[#64748B] font-semibold">
                {docInfo.rotulo}: {docInfo.valor}
              </p>
            )}
            <p className="text-[11px] text-[#64748B]">
              Venda #{numeroSeq} · {dataFormatada}
              {horaFormatada ? ` às ${horaFormatada}` : ''}
            </p>
          </div>

          {/* Identificação do Cliente e Operador */}
          <div className="text-xs space-y-1 border-b border-dashed border-[#CBD5E1] pb-3">
            <div className="flex justify-between">
              <span className="text-[#64748B]">Cliente:</span>
              <strong className="font-bold text-[#1E293B]">
                {clienteNome || 'Consumidor final'}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">Atendente:</span>
              <span className="font-medium text-[#1E293B]">{operadorNome}</span>
            </div>
          </div>

          {/* Lista de Itens */}
          <div className="space-y-2 border-b border-dashed border-[#CBD5E1] pb-3">
            <div className="flex justify-between text-[11px] font-bold uppercase text-[#64748B]">
              <span>Item / Qtd</span>
              <span>Subtotal</span>
            </div>
            {(venda.itens || []).map((it, idx) => (
              <div key={idx} className="flex justify-between items-start gap-2 text-xs">
                <div>
                  <span className="font-bold text-[#1E293B]">{it.produtoNome}</span>
                  {it.tamanho && (
                    <span className="text-[#64748B]">
                      {' '}
                      ({it.tamanho}
                      {it.cor ? `/${it.cor}` : ''})
                    </span>
                  )}
                  <div className="text-[11px] text-[#64748B] tabular-nums">
                    {it.quantidade} × {formatBRL(it.precoUnitario)}
                  </div>
                </div>
                <strong className="font-bold text-[#1E293B] tabular-nums">
                  {formatBRL(it.valorTotal)}
                </strong>
              </div>
            ))}
          </div>

          {/* Totais e Forma de Pagamento */}
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-[#64748B]">
              <span>Subtotal bruto</span>
              <span className="tabular-nums">{formatBRL(venda.valorBruto)}</span>
            </div>
            {venda.valorDesconto > 0 && (
              <div className="flex justify-between text-[#B45309]">
                <span>Desconto concedido</span>
                <span className="tabular-nums">− {formatBRL(venda.valorDesconto)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-[#1E293B] pt-1 border-t border-[#E2E8F0]">
              <span>TOTAL</span>
              <span className="tabular-nums">{formatBRL(venda.valorLiquido)}</span>
            </div>
            <div className="flex justify-between text-xs text-[#64748B] pt-0.5">
              <span>Forma de pagamento</span>
              <strong className="text-[#1E293B]">
                {formatarFormaPagamento(venda.formaPagamento)}
              </strong>
            </div>
          </div>

          {/* Aviso destacado obrigatório no rodapé */}
          <div className="p-3 rounded-xl bg-[#FEF3C7] border border-[#F59E0B] text-center">
            <p className="text-xs font-extrabold text-[#92400E] uppercase tracking-wide">
              Comprovante de venda. Não é documento fiscal.
            </p>
          </div>
        </div>

        {/* Feedback de download */}
        {statusAcao && (
          <div className="no-print px-6 pb-2">
            <div className="p-2.5 rounded-xl bg-[#D1FAE5] text-[#047857] text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusAcao}</span>
            </div>
          </div>
        )}

        {/* Botões de ação (não impressos) */}
        <div className="no-print px-6 pb-6 pt-2 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadComprovante}
            className="flex-1 py-2.5 px-3 min-h-[44px] rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#1E293B] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
            title={`Salvar como ${nomeArquivoPadrao}`}
          >
            <Download className="w-4 h-4 text-[#0056B3]" />
            <span>Baixar PDF</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 py-2.5 px-3 min-h-[44px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>
    </div>
  );
};
