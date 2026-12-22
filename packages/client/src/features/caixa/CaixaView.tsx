import React, { useState } from 'react';
import { Receipt } from 'lucide-react';
import { FechamentoCaixaDTO, UserRole, formatBRL } from '@althus/shared';
import { IndicatorExplainer } from '../../components/IndicatorExplainer';
import { NumericInput } from '../../components/NumericInput';

export interface CaixaViewProps {
  role: UserRole;
  onConfirmFechamento: (fechamento: FechamentoCaixaDTO) => void;
}

export const CaixaView: React.FC<CaixaViewProps> = ({
  role,
  onConfirmFechamento,
}) => {
  const [fundoTroco, setFundoTroco] = useState<number>(100.0);
  const [dinheiroContado, setDinheiroContado] = useState<string>('');

  const handleConfirmar = () => {
    const contado = parseFloat(dinheiroContado.replace(',', '.')) || 0;
    const diferenca = contado - (fundoTroco + 149.9);

    const novoFechamento: FechamentoCaixaDTO = {
      id: `fc-${Date.now()}`,
      empresaId: 'demo',
      usuarioId: 'u1',
      usuarioNome: role === 'DONO' ? 'João Silva' : 'Mariana Costa',
      dataFechamento: new Date().toISOString().substring(0, 10),
      fundoTrocoInformado: fundoTroco,
      totalVendasDinheiro: 149.9,
      totalVendasPix: 0,
      totalVendasDebito: 0,
      totalVendasCredito: 0,
      totalVendasPrazo: 0,
      totalSaidasDinheiro: 0,
      totalCancelamentos: 0,
      totalDescontos: 9.9,
      numeroVendas: 1,
      dinheiroEsperado: fundoTroco + 149.9,
      dinheiroContado: contado,
      diferencaQuebra: diferenca,
      status: 'FECHADO',
      createdAt: new Date().toISOString(),
    };

    onConfirmFechamento(novoFechamento);
    alert(
      `Fechamento de caixa registrado!\nValor esperado na gaveta: ${formatBRL(fundoTroco + 149.9)}\nValor contado: ${formatBRL(contado)}\nDiferença apurada: ${formatBRL(diferenca)}`
    );
    setDinheiroContado('');
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="althus-card p-6 space-y-5">
        <div className="flex items-start gap-3.5 border-b border-[#EDF2F7] pb-4">
          <div className="w-11 h-11 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="font-bold text-[#1E293B] text-lg">
                Fechamento e Conferência de Caixa do Dia
              </h2>
              <IndicatorExplainer
                titulo="Conferência de Caixa (Sobra ou Falta)"
                significado="Compara o dinheiro que o sistema registrou nas vendas em espécie com o valor real contado na gaveta no fim do expediente."
                comoCalculado="Diferença de Caixa = Dinheiro Contado na Gaveta − (Fundo de Troco Inicial + Vendas em Dinheiro − Saídas em Espécie)."
              />
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              Informe o valor inicial de troco e o total em cédulas/moedas contado na gaveta ao
              encerrar o turno.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-[#1E293B] block mb-1.5">
              Fundo de Troco na Abertura (R$)
            </label>
            <NumericInput
              min={0}
              placeholder="0,00"
              value={fundoTroco}
              onChange={(val) => setFundoTroco(val)}
              className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm font-bold text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#1E293B] block mb-1.5">
              Dinheiro Contado na Gaveta (R$)
            </label>
            <input
              type="number"
              placeholder="Ex: 249.90"
              value={dinheiroContado}
              onChange={(e) => setDinheiroContado(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm font-bold text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleConfirmar}
          className="w-full py-3 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-xl text-xs font-bold transition shadow-sm"
        >
          Confirmar Fechamento do Turno
        </button>
      </div>
    </div>
  );
};
