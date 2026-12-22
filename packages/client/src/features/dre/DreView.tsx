import React, { useState, useMemo } from 'react';
import { FileSpreadsheet, ShieldAlert, Sliders } from 'lucide-react';
import {
  VendaDTO,
  DespesaDTO,
  calcularDreGerencial,
  formatBRL,
  TEXTOS_AJUDA_EMPREENDEDOR,
} from '@althus/shared';
import { IndicatorExplainer } from '../../components/IndicatorExplainer';
import { NumericInput } from '../../components/NumericInput';
import { MissingDataAlert } from '../../components/MissingDataAlert';
import { TabId } from '../../components/Navigation';

export interface DreViewProps {
  vendas: VendaDTO[];
  despesas: DespesaDTO[];
  onNavigate?: (tab: TabId) => void;
}

export const DreView: React.FC<DreViewProps> = ({ vendas, despesas, onNavigate }) => {
  const [periodo, setPeriodo] = useState<'MES' | 'TRIMESTRE' | 'ANO' | 'INTERVALO'>('MES');
  const [depreciacaoMensal, setDepreciacaoMensal] = useState<number>(0);
  const [jurosMensais, setJurosMensais] = useState<number>(0);
  const [aliquotaImpostoLucro, setAliquotaImpostoLucro] = useState<number>(0);
  const [mostrarAjustes, setMostrarAjustes] = useState<boolean>(false);

  // Filtra vendas e despesas reais do período atual vs período anterior real (sem simulação)
  const relatorioDre = useMemo(() => {
    const agora = new Date();
    const ano = agora.getFullYear();
    const mes = agora.getMonth();

    let inicioAtual: Date;
    let inicioAnterior: Date;
    let fimAnterior: Date;

    if (periodo === 'TRIMESTRE') {
      inicioAtual = new Date(ano, mes - 2, 1);
      inicioAnterior = new Date(ano, mes - 5, 1);
      fimAnterior = new Date(ano, mes - 2, 0, 23, 59, 59, 999);
    } else if (periodo === 'ANO') {
      inicioAtual = new Date(ano, 0, 1);
      inicioAnterior = new Date(ano - 1, 0, 1);
      fimAnterior = new Date(ano - 1, 11, 31, 23, 59, 59, 999);
    } else {
      inicioAtual = new Date(ano, mes, 1);
      inicioAnterior = new Date(ano, mes - 1, 1);
      fimAnterior = new Date(ano, mes, 0, 23, 59, 59, 999);
    }

    const estaNoIntervalo = (dataStr: string | undefined, ini: Date, fim?: Date) => {
      if (!dataStr) return false;
      const t = new Date(dataStr).getTime();
      if (Number.isNaN(t)) return false;
      if (t < ini.getTime()) return false;
      if (fim && t > fim.getTime()) return false;
      return true;
    };

    const vendasAtual = vendas.filter((v) => estaNoIntervalo(v.dataHoraVenda, inicioAtual));
    const vendasAnt = vendas.filter((v) =>
      estaNoIntervalo(v.dataHoraVenda, inicioAnterior, fimAnterior)
    );
    const despesasAtual = despesas.filter((d) =>
      estaNoIntervalo(d.dataPagamento || d.dataVencimento, inicioAtual)
    );
    const despesasAnt = despesas.filter((d) =>
      estaNoIntervalo(d.dataPagamento || d.dataVencimento, inicioAnterior, fimAnterior)
    );

    return calcularDreGerencial({
      vendasAtual,
      despesasAtual,
      vendasAnterior: vendasAnt,
      despesasAnterior: despesasAnt,
      depreciacaoMensal: depreciacaoMensal || undefined,
      jurosMensais: jurosMensais || undefined,
      aliquotaImpostoLucro: aliquotaImpostoLucro || undefined,
    });
  }, [vendas, despesas, periodo, depreciacaoMensal, jurosMensais, aliquotaImpostoLucro]);

  const linhasAssumidas = relatorioDre.linhas.filter((l) => l.estado === 'ASSUMIDO');

  return (
    <div className="space-y-6">
      {/* Aviso fixo obrigatório (V-13): "Demonstração gerencial, não substitui a contabilidade" */}
      <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#0056B3] text-white flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-extrabold text-[#1E3A8A] uppercase tracking-wide">
              Demonstração gerencial, não substitui a contabilidade
            </p>
            <p className="text-xs text-[#1E40AF]">
              Os números abaixo apoiam a tomada de decisão rápida do empreendedor. Para obrigações fiscais e balanço oficial, consulte seu contador.
            </p>
          </div>
        </div>

        <IndicatorExplainer
          titulo={TEXTOS_AJUDA_EMPREENDEDOR.DRE_GERENCIAL.titulo}
          significado={TEXTOS_AJUDA_EMPREENDEDOR.DRE_GERENCIAL.significado}
          comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.DRE_GERENCIAL.comoCalculado}
          dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.DRE_GERENCIAL.dadosUsados}
          limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.DRE_GERENCIAL.limitacoes}
          onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
        />
      </div>

      {/* Cabeçalho com seletor de período (Mês, Trimestre, Ano, Intervalo) e botão de premissas */}
      <div className="althus-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <FileSpreadsheet className="w-5 h-5 text-[#0056B3]" />
          <div>
            <h2 className="font-bold text-[#1E293B] text-base">
              DRE — Demonstração do Resultado do Exercício (Gerencial)
            </h2>
            <p className="text-xs text-[#64748B]">
              Estrutura passo a passo das receitas até o lucro líquido final
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-[#F1F5F9] p-1 border border-[#E2E8F0]">
            {(['MES', 'TRIMESTRE', 'ANO', 'INTERVALO'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriodo(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  periodo === p
                    ? 'bg-white text-[#0056B3] shadow-sm'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                {p === 'MES'
                  ? 'Mês'
                  : p === 'TRIMESTRE'
                  ? 'Trimestre'
                  : p === 'ANO'
                  ? 'Ano'
                  : 'Intervalo'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setMostrarAjustes((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            <Sliders className="w-3.5 h-3.5 text-[#0056B3]" />
            <span>Ajustar Depreciação / Juros</span>
          </button>
        </div>
      </div>

      {/* Alerta de valores assumidos ou faltantes (V-13 + V-15) */}
      {linhasAssumidas.length > 0 && (
        <MissingDataAlert
          variant="assumed"
          indicador="DRE Gerencial"
          mensagemAssumida="Usamos zero para depreciação, juros e imposto sobre o lucro."
          rotuloBotao="Informar valores reais"
          onCorrigirAgora={() => setMostrarAjustes(true)}
        />
      )}

      {mostrarAjustes && (
        <div className="althus-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#F8FAFC]">
          <div>
            <label className="block text-xs font-bold text-[#1E293B] mb-1">
              Depreciação mensal estimada (R$)
            </label>
            <NumericInput
              min={0}
              placeholder="0,00"
              value={depreciacaoMensal}
              onChange={(val) => setDepreciacaoMensal(val)}
              className="w-full px-3 py-2 min-h-[40px] rounded-xl border border-[#CBD5E1] text-xs bg-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#1E293B] mb-1">
              Juros / Despesas financeiras (R$)
            </label>
            <NumericInput
              min={0}
              placeholder="0,00"
              value={jurosMensais}
              onChange={(val) => setJurosMensais(val)}
              className="w-full px-3 py-2 min-h-[40px] rounded-xl border border-[#CBD5E1] text-xs bg-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#1E293B] mb-1">
              Imposto sobre o lucro (R$)
            </label>
            <NumericInput
              min={0}
              placeholder="0,00"
              value={aliquotaImpostoLucro}
              onChange={(val) => setAliquotaImpostoLucro(val)}
              className="w-full px-3 py-2 min-h-[40px] rounded-xl border border-[#CBD5E1] text-xs bg-white tabular-nums"
            />
          </div>
        </div>
      )}

      {/* Tabela Hierárquica da DRE com rolagem horizontal interna em 390px (V-13) */}
      <div className="althus-card overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-[#0A1128] text-white text-xs font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Estrutura da DRE</th>
                <th className="py-3.5 px-4 text-right">Período atual</th>
                <th className="py-3.5 px-4 text-right">Período anterior</th>
                <th className="py-3.5 px-4 text-right">Variação</th>
                <th className="py-3.5 px-4 text-right">% da Receita Líquida</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7] text-[13px]">
              {relatorioDre.linhas.map((linha) => {
                const isMemoria = linha.tipoLinha === 'MEMORIA';
                const isTotal = linha.tipoLinha === 'TOTAL' || linha.tipoLinha === 'SUBTOTAL';
                const isNegativo = linha.valorAtual < 0;

                return (
                  <tr
                    key={linha.codigo}
                    className={`transition ${
                      isMemoria
                        ? 'bg-[#EFF6FF]/70 font-bold text-[#1E3A8A]'
                        : isTotal
                        ? 'bg-[#F8FAFC] font-extrabold text-[#1E293B]'
                        : 'hover:bg-[#F8FAFC] text-[#334155]'
                    }`}
                  >
                    <td className="py-3.5 px-4">
                      <div
                        className="flex items-center gap-2"
                        style={{ paddingLeft: `${(linha.nivel - 1) * 16}px` }}
                      >
                        <span>{linha.titulo}</span>
                        {isMemoria && (
                          <span className="px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1D4ED8] text-[10px] font-extrabold uppercase">
                            Linha de memória
                          </span>
                        )}
                        {linha.estado === 'ASSUMIDO' && (
                          <span className="px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold">
                            Valor assumido (R$ 0,00)
                          </span>
                        )}
                        <IndicatorExplainer
                          titulo={linha.titulo}
                          significado={linha.ajuda.significado}
                          comoCalculado={linha.ajuda.comoCalculado}
                          dadosUsados={linha.ajuda.dadosUsados}
                          limitacoes={linha.ajuda.limitacoes}
                          onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
                        />
                      </div>
                    </td>

                    <td
                      className={`py-3.5 px-4 text-right tabular-nums ${
                        isNegativo ? 'text-[#B91C1C]' : 'text-[#1E293B]'
                      }`}
                    >
                      {isNegativo
                        ? `\u2212 ${formatBRL(Math.abs(linha.valorAtual))}`
                        : formatBRL(linha.valorAtual)}
                    </td>

                    <td className="py-3.5 px-4 text-right tabular-nums text-[#64748B]">
                      {linha.valorAnterior < 0
                        ? `\u2212 ${formatBRL(Math.abs(linha.valorAnterior))}`
                        : formatBRL(linha.valorAnterior)}
                    </td>

                    <td className="py-3.5 px-4 text-right tabular-nums">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold ${
                          linha.variacaoPct >= 0
                            ? 'bg-[#D1FAE5] text-[#047857]'
                            : 'bg-[#FEE2E2] text-[#B91C1C]'
                        }`}
                      >
                        {linha.variacaoPct >= 0 ? '+' : '\u2212'}
                        {Math.abs(linha.variacaoPct).toFixed(1).replace('.', ',')}%
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-[#475569]">
                      {linha.percentualReceitaLiquida.toFixed(1).replace('.', ',')}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
