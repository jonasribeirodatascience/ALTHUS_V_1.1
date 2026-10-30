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
      alert('Importação executada com sucesso! Vendas registradas e estoque atualizado.');
    }
  };

  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm max-w-xl mx-auto text-center space-y-4">
      <FileSpreadsheet className="w-12 h-12 text-emerald-700 mx-auto" />
      <h3 className="font-bold text-slate-900 text-lg">Importar Vendas por CSV ou Excel</h3>
      <p className="text-xs text-slate-500">Mapeamento dinâmico de colunas e baixa automática de estoque.</p>
      <button
        onClick={handleSimular}
        className="px-4 py-2 bg-emerald-700 text-white rounded-lg text-xs font-semibold hover:bg-emerald-800 transition shadow-sm"
      >
        Simular Importação
      </button>
    </div>
  );
};
