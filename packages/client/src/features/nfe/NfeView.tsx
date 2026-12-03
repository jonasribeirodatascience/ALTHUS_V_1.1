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
        'Nota Fiscal lida com sucesso! 2 produtos identificados no catálogo (Camiseta Polo e Arroz 5kg), quantidades somadas ao estoque e conta a pagar agendada para 25 dias.'
      );
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="althus-card p-6 space-y-5">
        <div className="flex items-start gap-3.5 border-b border-[#EDF2F7] pb-4">
          <div className="w-11 h-11 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
            <FileCode className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <div>
            <h2 className="font-bold text-[#1E293B] text-lg">
              Entrada de Mercadorias por Nota Fiscal de Compra
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Envie o arquivo digital da nota fiscal enviada pelo seu fornecedor para abastecer o
              estoque, atualizar automaticamente o custo de compra dos produtos e agendar as
              parcelas nas contas a pagar.
            </p>
          </div>
        </div>

        <div className="border-2 border-dashed border-[#0056B3]/30 rounded-2xl p-8 text-center bg-[#F4F6F9] hover:bg-[#EFF6FF]/50 transition">
          <Upload className="w-10 h-10 text-[#0056B3] mx-auto mb-2.5" strokeWidth={1.8} />
          <p className="text-sm font-bold text-[#1E293B]">
            Arraste o arquivo da Nota Fiscal do fornecedor aqui ou clique abaixo
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            Aceita arquivos de Nota Fiscal Eletrônica (.xml) enviados pelo fornecedor
          </p>
          <button
            type="button"
            onClick={handleSimular}
            className="mt-5 px-5 py-2.5 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold rounded-xl shadow-sm transition"
          >
            Selecionar e Ler Nota Fiscal
          </button>
        </div>
      </div>
    </div>
  );
};
