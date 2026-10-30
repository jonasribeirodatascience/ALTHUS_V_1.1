import React from 'react';
import { FileCode, Upload } from 'lucide-react';

export interface NfeViewProps {
  onSimularXml?: () => void;
}

export const NfeView: React.FC<NfeViewProps> = ({ onSimularXml }) => {
  const handleSimular = () => {
    if (onSimularXml) {
      onSimularXml();
    } else {
      alert(
        'XML validado! 2 itens identificados no catálogo (Camiseta Polo e Arroz 5kg), estoque atualizado e 1 conta a pagar gerada para 25 dias.'
      );
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center space-x-3">
          <FileCode className="w-6 h-6 text-purple-700" />
          <div>
            <h3 className="font-bold text-slate-900 text-lg">Entrada de Estoque por XML da NF-e de Compra</h3>
            <p className="text-xs text-slate-500">
              Envie o arquivo XML da nota fiscal do fornecedor para dar entrada nas quantidades, atualizar o custo de reposição (S5) e gerar as contas a pagar automaticamente.
            </p>
          </div>
        </div>

        <div className="border-2 border-dashed border-purple-200 rounded-xl p-8 text-center bg-purple-50/50 hover:bg-purple-50 transition cursor-pointer">
          <Upload className="w-10 h-10 text-purple-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">
            Arraste o arquivo XML da NF-e de compra aqui ou clique para selecionar
          </p>
          <p className="text-xs text-slate-500 mt-1">Formato: .xml (Layout NF-e 4.00, Modelo 55)</p>
          <button
            onClick={handleSimular}
            className="mt-4 px-4 py-2 bg-purple-700 text-white text-xs font-semibold rounded-lg hover:bg-purple-800"
          >
            Simular Leitura de XML
          </button>
        </div>
      </div>
    </div>
  );
};
