import React from 'react';
import { FileText, Download, Copy, Info } from 'lucide-react';
import { VendaDTO, formatBRL } from '@althus/shared';

export interface DadosEmissaoViewProps {
  vendas: VendaDTO[];
}

export const DadosEmissaoView: React.FC<DadosEmissaoViewProps> = ({ vendas }) => {
  const exportarCsv = () => {
    const csvRows = ['Data;Atendimento;Produto;Quantidade;Unidade;PrecoUnitario;Total;FormaPagamento'];
    vendas.forEach((v) => {
      v.itens?.forEach((i) => {
        csvRows.push(
          `${v.dataHoraVenda};${v.id};${i.produtoNome};${i.quantidade};un;${formatBRL(i.precoUnitario)};${formatBRL(i.valorTotal)};${v.formaPagamento}`
        );
      });
    });
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'relatorio_vendas_para_contador.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const copiarDados = (v: VendaDTO) => {
    const texto = `Atendimento: ${v.id}\nData: ${v.dataHoraVenda}\nItens:\n${v.itens
      ?.map((i) => `- ${i.quantidade}x ${i.produtoNome} - ${formatBRL(i.valorTotal)}`)
      .join('\n')}\nTotal: ${formatBRL(v.valorLiquido)}`;
    navigator.clipboard.writeText(texto);
    alert('Resumo da venda copiado! Agora basta colar no seu emissor de nota fiscal.');
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="althus-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EDF2F7] pb-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" strokeWidth={1.8} />
            </div>
            <div>
              <h2 className="font-bold text-[#1E293B] text-lg">
                Relatório de Vendas para Emissão de Nota Fiscal e Contabilidade
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Copie rapidamente os itens de cada venda ou baixe a planilha consolidada para enviar
                ao seu contador ou preencher seu emissor fiscal.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={exportarCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Download className="w-4 h-4" strokeWidth={1.8} />
            <span>Baixar Planilha para Contabilidade</span>
          </button>
        </div>

        {/* Aviso comercial claro */}
        <div className="p-3.5 bg-[#EFF6FF] border border-[#0056B3]/20 text-[#0056B3] rounded-xl text-xs font-medium flex items-center gap-2.5">
          <Info className="w-4 h-4 shrink-0" strokeWidth={1.8} />
          <span>
            Este resumo gerencial facilita a conferência das suas vendas e o preenchimento rápido no
            emissor de nota fiscal da sua preferência.
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] text-[#64748B] text-xs font-medium">
              <tr>
                <th className="py-3 px-4">Data e Horário</th>
                <th className="py-3 px-4">Produtos Vendidos</th>
                <th className="py-3 px-4">Pagamento</th>
                <th className="py-3 px-4 text-right">Valor Total</th>
                <th className="py-3 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7] text-[13px]">
              {vendas
                .filter((v) => v.status === 'CONFIRMADA')
                .map((v) => (
                  <tr key={v.id} className="hover:bg-[#F8FAFC] transition">
                    <td className="py-3.5 px-4 text-[#64748B]">
                      {new Date(v.dataHoraVenda).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      {v.itens?.map((it, idx) => (
                        <div key={idx} className="font-semibold text-[#1E293B]">
                          {it.quantidade}x {it.produtoNome}{' '}
                          {it.tamanho ? `(${it.tamanho}/${it.cor})` : ''}
                        </div>
                      ))}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs bg-[#F4F6F9] text-[#1E293B] font-semibold">
                        {v.formaPagamento}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-[#1E293B]">
                      {formatBRL(v.valorLiquido)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => copiarDados(v)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] bg-[#F4F6F9] hover:bg-[#EFF6FF] hover:text-[#0056B3] text-[#1E293B] rounded-lg text-xs font-semibold transition"
                      >
                        <Copy className="w-3.5 h-3.5" strokeWidth={1.8} />
                        <span>Copiar dados</span>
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
