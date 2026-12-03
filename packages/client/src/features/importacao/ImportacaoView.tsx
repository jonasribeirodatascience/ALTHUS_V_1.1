import React from 'react';
import { FileSpreadsheet } from 'lucide-react';

export interface ImportacaoViewProps {
  onSimularImportacao?: () => void;
}

export const ImportacaoView: React.FC<ImportacaoViewProps> = ({ onSimularImportacao }) => {
  const handleSimular = () => {
    if (onSimularImportacao) {
      onSimularImportacao();
    } else {
      alert(
        'Planilha importada com sucesso! As vendas foram adicionadas ao painel e o saldo em estoque foi atualizado.'
      );
    }
  };

  return (
    <div className="althus-card p-8 max-w-xl mx-auto text-center space-y-4">
      <div className="w-14 h-14 rounded-2xl bg-[#DBEAFE] text-[#0056B3] flex items-center justify-center mx-auto">
        <FileSpreadsheet className="w-7 h-7" strokeWidth={1.8} />
      </div>
      <h2 className="font-bold text-[#1E293B] text-lg">
        Importar Histórico de Vendas por Planilha
      </h2>
      <p className="text-xs text-[#64748B] leading-relaxed">
        Traga vendas anotadas em planilhas Excel ou de outros sistemas para atualizar seus
        indicadores financeiros e dar baixa automática nas quantidades em estoque.
      </p>
      <div className="pt-2">
        <button
          type="button"
          onClick={handleSimular}
          className="px-5 py-2.5 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-xl text-xs font-bold transition shadow-sm"
        >
          Selecionar Planilha de Vendas
        </button>
      </div>
    </div>
  );
};
