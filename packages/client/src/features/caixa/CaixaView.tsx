import React, { useMemo, useState } from 'react';
import { Receipt } from 'lucide-react';
import { FechamentoCaixaDTO, UserRole, VendaDTO, formatBRL, roundCurrency } from '@althus/shared';
import { IndicatorExplainer } from '../../components/IndicatorExplainer';
import { NumericInput } from '../../components/NumericInput';

export interface CaixaViewProps {
  role: UserRole;
  usuarioNome?: string;
  vendas?: VendaDTO[];
  onConfirmFechamento: (fechamento: FechamentoCaixaDTO) => void;
}

export const CaixaView: React.FC<CaixaViewProps> = ({
  role,
  usuarioNome = '',
  vendas = [],
  onConfirmFechamento,
}) => {
  const [fundoTroco, setFundoTroco] = useState<number>(0);
  const [dinheiroContado, setDinheiroContado] = useState<number>(0);

  const hojeIso = new Date().toISOString().substring(0, 10);

  const resumoHoje = useMemo(() => {
    const vendasHoje = vendas.filter(
      (v) => !v.deletedAt && v.status === 'CONFIRMADA' && v.dataHoraVenda.startsWith(hojeIso)
    );
    let dinheiro = 0;
    let pix = 0;
    let debito = 0;
    let credito = 0;
    let prazo = 0;
    let descontos = 0;

    for (const v of vendasHoje) {
      descontos = roundCurrency(descontos + (v.valorDesconto || 0));
      if (v.formaPagamento === 'DINHEIRO') dinheiro = roundCurrency(dinheiro + v.valorLiquido);
      else if (v.formaPagamento === 'PIX') pix = roundCurrency(pix + v.valorLiquido);
      else if (v.formaPagamento === 'DEBITO') debito = roundCurrency(debito + v.valorLiquido);
      else if (v.formaPagamento === 'CREDITO') credito = roundCurrency(credito + v.valorLiquido);
      else if (v.formaPagamento === 'A_PRAZO') prazo = roundCurrency(prazo + v.valorLiquido);
    }

    return {
      numeroVendas: vendasHoje.length,
      dinheiro,
      pix,
      debito,
      credito,
      prazo,
      descontos,
    };
  }, [vendas, hojeIso]);

  const dinheiroEsperado = roundCurrency(fundoTroco + resumoHoje.dinheiro);

  const handleConfirmar = () => {
    const contado = roundCurrency(dinheiroContado);
    const diferenca = roundCurrency(contado - dinheiroEsperado);

    const novoFechamento: FechamentoCaixaDTO = {
      id: `fc-${Date.now()}`,
      empresaId: '',
      usuarioId: '',
      usuarioNome: usuarioNome || (role === 'DONO' ? 'Gestor' : 'Operador'),
      dataFechamento: hojeIso,
      fundoTrocoInformado: fundoTroco,
      totalVendasDinheiro: resumoHoje.dinheiro,
      totalVendasPix: resumoHoje.pix,
      totalVendasDebito: resumoHoje.debito,
      totalVendasCredito: resumoHoje.credito,
      totalVendasPrazo: resumoHoje.prazo,
      totalSaidasDinheiro: 0,
      totalCancelamentos: 0,
      totalDescontos: resumoHoje.descontos,
      numeroVendas: resumoHoje.numeroVendas,
      dinheiroEsperado,
      dinheiroContado: contado,
      diferencaQuebra: diferenca,
      status: 'FECHADO',
      createdAt: new Date().toISOString(),
    };

    onConfirmFechamento(novoFechamento);
    alert(
      `Fechamento de caixa registrado!\nValor esperado na gaveta: ${formatBRL(dinheiroEsperado)}\nValor contado: ${formatBRL(contado)}\nDiferença apurada: ${formatBRL(diferenca)}`
    );
    setDinheiroContado(0);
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
          <div>
            <span className="text-[#64748B] block">Vendas em dinheiro hoje</span>
            <strong className="text-sm font-extrabold text-[#1E293B] tabular-nums">
              {formatBRL(resumoHoje.dinheiro)}
            </strong>
          </div>
          <div>
            <span className="text-[#64748B] block">PIX e Cartões hoje</span>
            <strong className="text-sm font-extrabold text-[#1E293B] tabular-nums">
              {formatBRL(roundCurrency(resumoHoje.pix + resumoHoje.debito + resumoHoje.credito))}
            </strong>
          </div>
          <div>
            <span className="text-[#64748B] block">Esperado na gaveta</span>
            <strong className="text-sm font-extrabold text-[#0056B3] tabular-nums">
              {formatBRL(dinheiroEsperado)}
            </strong>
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
            <NumericInput
              min={0}
              placeholder="0,00"
              value={dinheiroContado}
              onChange={(val) => setDinheiroContado(val)}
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
