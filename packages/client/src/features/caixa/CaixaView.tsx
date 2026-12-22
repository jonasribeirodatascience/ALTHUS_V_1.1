import React, { useMemo, useState } from 'react';
import { Receipt, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import {
  Decimal,
  FechamentoCaixaDTO,
  UserRole,
  VendaDTO,
  formatBRL,
  roundCurrency,
} from '@althus/shared';
import { IndicatorExplainer } from '../../components/IndicatorExplainer';
import { NumericInput } from '../../components/NumericInput';

export interface CaixaViewProps {
  role: UserRole;
  usuarioNome?: string;
  vendas?: VendaDTO[];
  fechamentos?: FechamentoCaixaDTO[];
  onConfirmFechamento: (
    fechamento: FechamentoCaixaDTO
  ) => Promise<FechamentoCaixaDTO | void> | void;
}

export const CaixaView: React.FC<CaixaViewProps> = ({
  role,
  usuarioNome = '',
  vendas = [],
  fechamentos = [],
  onConfirmFechamento,
}) => {
  const [fundoTroco, setFundoTroco] = useState<number>(0);
  const [dinheiroContado, setDinheiroContado] = useState<number>(0);
  const [observacoes, setObservacoes] = useState<string>('');
  const [salvando, setSalvando] = useState<boolean>(false);
  const [erroCaixa, setErroCaixa] = useState<string | null>(null);
  const [ultimoFechamento, setUltimoFechamento] = useState<FechamentoCaixaDTO | null>(null);

  const hojeIso = new Date().toISOString().substring(0, 10);

  const resumoHoje = useMemo(() => {
    const vendasHoje = vendas.filter(
      (v) => !v.deletedAt && v.status === 'CONFIRMADA' && v.dataHoraVenda.startsWith(hojeIso)
    );
    let dinheiro = new Decimal(0);
    let pix = new Decimal(0);
    let debito = new Decimal(0);
    let credito = new Decimal(0);
    let prazo = new Decimal(0);
    let descontos = new Decimal(0);

    for (const v of vendasHoje) {
      descontos = descontos.plus(v.valorDesconto || 0);
      if (v.formaPagamento === 'DINHEIRO') dinheiro = dinheiro.plus(v.valorLiquido);
      else if (v.formaPagamento === 'PIX') pix = pix.plus(v.valorLiquido);
      else if (v.formaPagamento === 'DEBITO') debito = debito.plus(v.valorLiquido);
      else if (v.formaPagamento === 'CREDITO') credito = credito.plus(v.valorLiquido);
      else if (v.formaPagamento === 'A_PRAZO') prazo = prazo.plus(v.valorLiquido);
    }

    return {
      numeroVendas: vendasHoje.length,
      dinheiro: roundCurrency(dinheiro),
      pix: roundCurrency(pix),
      debito: roundCurrency(debito),
      credito: roundCurrency(credito),
      prazo: roundCurrency(prazo),
      descontos: roundCurrency(descontos),
    };
  }, [vendas, hojeIso]);

  const dinheiroEsperado = roundCurrency(new Decimal(fundoTroco).plus(resumoHoje.dinheiro));
  const diferencaPrevia = roundCurrency(new Decimal(dinheiroContado).minus(dinheiroEsperado));

  const handleConfirmar = async () => {
    setErroCaixa(null);
    const contado = roundCurrency(dinheiroContado);
    const diferenca = roundCurrency(new Decimal(contado).minus(dinheiroEsperado));

    const novoFechamento: FechamentoCaixaDTO = {
      id: `fc-${Date.now()}`,
      empresaId: '',
      usuarioId: '',
      usuarioNome: usuarioNome || (role === 'DONO' ? 'Gestor' : 'Operador'),
      dataFechamento: hojeIso,
      fundoTrocoInformado: roundCurrency(fundoTroco),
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
      observacoes: observacoes.trim() || undefined,
      status: 'FECHADO',
      createdAt: new Date().toISOString(),
    };

    try {
      setSalvando(true);
      const salvo = await onConfirmFechamento(novoFechamento);
      setUltimoFechamento(salvo || novoFechamento);
      setDinheiroContado(0);
      setObservacoes('');
    } catch (err: any) {
      setErroCaixa(err?.message || 'Não foi possível registrar o fechamento de caixa.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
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

        {erroCaixa && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{erroCaixa}</span>
          </div>
        )}

        {ultimoFechamento && (
          <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#065F46] font-bold text-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Fechamento de caixa registrado com sucesso!</span>
              </div>
              <button
                type="button"
                onClick={() => setUltimoFechamento(null)}
                className="text-[11px] font-semibold text-[#047857] hover:underline"
              >
                Ocultar
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="bg-white/80 rounded-lg p-2.5 border border-[#A7F3D0]/60">
                <span className="text-[#64748B] block">Esperado na gaveta</span>
                <strong className="text-sm font-extrabold text-[#1E293B] tabular-nums">
                  {formatBRL(ultimoFechamento.dinheiroEsperado)}
                </strong>
              </div>
              <div className="bg-white/80 rounded-lg p-2.5 border border-[#A7F3D0]/60">
                <span className="text-[#64748B] block">Dinheiro contado</span>
                <strong className="text-sm font-extrabold text-[#1E293B] tabular-nums">
                  {formatBRL(ultimoFechamento.dinheiroContado)}
                </strong>
              </div>
              <div className="bg-white/80 rounded-lg p-2.5 border border-[#A7F3D0]/60">
                <span className="text-[#64748B] block">Diferença apurada</span>
                <strong
                  className={`text-sm font-extrabold tabular-nums ${
                    ultimoFechamento.diferencaQuebra === 0
                      ? 'text-[#059669]'
                      : ultimoFechamento.diferencaQuebra > 0
                        ? 'text-[#0056B3]'
                        : 'text-[#DC2626]'
                  }`}
                >
                  {formatBRL(ultimoFechamento.diferencaQuebra)}{' '}
                  {ultimoFechamento.diferencaQuebra === 0
                    ? '(Caixa batido)'
                    : ultimoFechamento.diferencaQuebra > 0
                      ? '(Sobra)'
                      : '(Falta)'}
                </strong>
              </div>
            </div>
          </div>
        )}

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
              {formatBRL(
                roundCurrency(
                  new Decimal(resumoHoje.pix).plus(resumoHoje.debito).plus(resumoHoje.credito)
                )
              )}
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
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                R$
              </span>
              <NumericInput
                min={0}
                placeholder="0,00"
                value={fundoTroco}
                onChange={(val) => setFundoTroco(val)}
                className="w-full pl-10 pr-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm font-bold text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-[#1E293B] block mb-1.5">
              Dinheiro Contado na Gaveta (R$)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                R$
              </span>
              <NumericInput
                min={0}
                placeholder="0,00"
                value={dinheiroContado}
                onChange={(val) => setDinheiroContado(val)}
                className="w-full pl-10 pr-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm font-bold text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#1E293B] block mb-1.5">
            Observações do turno (opcional)
          </label>
          <input
            type="text"
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            placeholder="Ex: Retirada de troco, conferência realizada pelo gerente..."
            className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
          <span className="text-[#64748B] font-medium">Prévia da diferença na gaveta:</span>
          <strong
            className={`font-extrabold tabular-nums ${
              diferencaPrevia === 0
                ? 'text-[#059669]'
                : diferencaPrevia > 0
                  ? 'text-[#0056B3]'
                  : 'text-[#DC2626]'
            }`}
          >
            {formatBRL(diferencaPrevia)}{' '}
            {diferencaPrevia === 0 ? '(Batido)' : diferencaPrevia > 0 ? '(Sobra)' : '(Falta)'}
          </strong>
        </div>

        <button
          type="button"
          disabled={salvando}
          onClick={handleConfirmar}
          className="w-full py-3 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] disabled:opacity-60 text-white rounded-xl text-xs font-bold transition shadow-sm"
        >
          {salvando ? 'Registrando fechamento...' : 'Confirmar Fechamento do Turno'}
        </button>
      </div>

      {fechamentos.length > 0 && (
        <div className="althus-card p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
            <Clock className="w-4 h-4 text-[#0056B3]" />
            <span>Fechamentos Registrados Recentemente</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                <tr>
                  <th className="py-2 pr-3">Data</th>
                  <th className="py-2 px-3 text-right">Esperado</th>
                  <th className="py-2 px-3 text-right">Contado</th>
                  <th className="py-2 pl-3 text-right">Diferença</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7]">
                {fechamentos.slice(0, 6).map((f) => (
                  <tr key={f.id}>
                    <td className="py-2.5 pr-3 text-[#1E293B] font-medium">
                      {new Date(f.createdAt).toLocaleString('pt-BR')}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#475569]">
                      {formatBRL(f.dinheiroEsperado)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#1E293B] font-semibold">
                      {formatBRL(f.dinheiroContado)}
                    </td>
                    <td
                      className={`py-2.5 pl-3 text-right tabular-nums font-bold ${
                        f.diferencaQuebra === 0
                          ? 'text-[#059669]'
                          : f.diferencaQuebra > 0
                            ? 'text-[#0056B3]'
                            : 'text-[#DC2626]'
                      }`}
                    >
                      {formatBRL(f.diferencaQuebra)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
