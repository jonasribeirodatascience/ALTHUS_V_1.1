import React, { useState } from 'react';
import { Receipt } from 'lucide-react';
import { FechamentoCaixaDTO, UserRole, formatBRL } from '@althus/shared';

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
    const contado = parseFloat(dinheiroContado) || 0;
    const diferenca = contado - (fundoTroco + 149.90);

    const novoFechamento: FechamentoCaixaDTO = {
      id: `fc-${Date.now()}`,
      empresaId: 'demo',
      usuarioId: 'u1',
      usuarioNome: role === 'DONO' ? 'Carlos Dono' : 'Mariana Operadora',
      dataFechamento: new Date().toISOString().substring(0, 10),
      fundoTrocoInformado: fundoTroco,
      totalVendasDinheiro: 149.90,
      totalVendasPix: 0,
      totalVendasDebito: 0,
      totalVendasCredito: 0,
      totalVendasPrazo: 0,
      totalSaidasDinheiro: 0,
      totalCancelamentos: 0,
      totalDescontos: 9.90,
      numeroVendas: 1,
      dinheiroEsperado: fundoTroco + 149.90,
      dinheiroContado: contado,
      diferencaQuebra: diferenca,
      status: 'FECHADO',
      createdAt: new Date().toISOString(),
    };

    onConfirmFechamento(novoFechamento);
    alert(
      `Caixa fechado com sucesso!\nEsperado: ${formatBRL(fundoTroco + 149.90)}\nContado: ${formatBRL(contado)}\nDiferença: ${formatBRL(diferenca)}`
    );
    setDinheiroContado('');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-bold text-slate-900 text-lg flex items-center space-x-2">
          <Receipt className="w-5 h-5 text-emerald-700" />
          <span>Fechamento de Caixa do Dia (Conferência Cega)</span>
        </h3>
        <p className="text-xs text-slate-500">
          Informe o fundo de troco e o total de dinheiro contado na gaveta para calcular a diferença (quebra/sobra).
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Fundo de Troco Inicial (R$)
            </label>
            <input
              type="number"
              value={fundoTroco}
              onChange={(e) => setFundoTroco(parseFloat(e.target.value) || 0)}
              className="w-full p-2.5 border border-slate-300 rounded-lg text-sm font-mono font-bold"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Dinheiro em Espécie Contado na Gaveta (R$)
            </label>
            <input
              type="number"
              placeholder="Ex: 249.90"
              value={dinheiroContado}
              onChange={(e) => setDinheiroContado(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-lg text-sm font-mono font-bold"
            />
          </div>
        </div>

        <button
          onClick={handleConfirmar}
          className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition"
        >
          Confirmar Fechamento de Caixa
        </button>
      </div>
    </div>
  );
};
