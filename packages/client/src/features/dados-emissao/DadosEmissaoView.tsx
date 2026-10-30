import React from 'react';
import { FileText, Download, Copy } from 'lucide-react';
import { VendaDTO, formatBRL } from '@althus/shared';

export interface DadosEmissaoViewProps {
  vendas: VendaDTO[];
}

export const DadosEmissaoView: React.FC<DadosEmissaoViewProps> = ({ vendas }) => {
  const exportarCsv = () => {
    const csvRows = ['Data;Venda;Item;Quantidade;Unidade;PrecoUnitario;Total;FormaPagamento'];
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
    link.setAttribute('download', 'dados_para_emissao.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const copiarDados = (v: VendaDTO) => {
    const texto = `Venda: ${v.id}\nData: ${v.dataHoraVenda}\nItens:\n${v.itens
      ?.map((i) => `- ${i.quantidade}x ${i.produtoNome} - ${formatBRL(i.valorTotal)}`)
      .join('\n')}\nTotal: ${formatBRL(v.valorLiquido)}`;
    navigator.clipboard.writeText(texto);
    alert('Dados da venda copiados para a área de transferência!');
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-lg flex items-center space-x-2">
              <FileText className="w-5 h-5 text-emerald-700" />
              <span>Dados para Emissão de Nota Fiscal</span>
            </h3>
            <p className="text-xs text-slate-500">
              O ALTHUS não emite notas fiscais no MVP. Use este relatório para copiar ou exportar os dados das vendas para o seu emissor fiscal.
            </p>
          </div>
          <button
            onClick={exportarCsv}
            className="flex items-center space-x-1.5 px-3 py-2 bg-slate-800 text-white rounded-lg text-xs font-semibold hover:bg-slate-700 transition"
          >
            <Download className="w-4 h-4" />
            <span>Exportar CSV (Padrão BR)</span>
          </button>
        </div>

        {/* Aviso Fixo CA-04 */}
        <div className="p-3 bg-blue-50 border border-blue-200 text-blue-900 rounded-lg text-xs font-semibold">
          ⚠️ Relatório gerencial. Não é documento fiscal e não substitui a nota fiscal.
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs font-semibold uppercase">
              <tr>
                <th className="py-2.5 px-4">Data/Hora</th>
                <th className="py-2.5 px-4">Itens</th>
                <th className="py-2.5 px-4">Forma Pgto</th>
                <th className="py-2.5 px-4 text-right">Total</th>
                <th className="py-2.5 px-4 text-center">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {vendas
                .filter((v) => v.status === 'CONFIRMADA')
                .map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 text-slate-600 font-mono">
                      {new Date(v.dataHoraVenda).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      {v.itens?.map((it, idx) => (
                        <div key={idx} className="font-medium text-slate-800">
                          {it.quantidade}x {it.produtoNome} {it.tamanho ? `(${it.tamanho}/${it.cor})` : ''}
                        </div>
                      ))}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">{v.formaPagamento}</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                      {formatBRL(v.valorLiquido)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => copiarDados(v)}
                        className="flex items-center space-x-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-medium mx-auto"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar</span>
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
