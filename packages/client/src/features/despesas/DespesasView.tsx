import React, { useState, useMemo } from 'react';
import {
  Wallet,
  Plus,
  Edit3,
  Trash2,
  X,
  Check,
  AlertTriangle,
  RefreshCw,
  BarChart3,
  Layers,
} from 'lucide-react';
import {
  DespesaDTO,
  CategoriaDespesa,
  TipoDespesa,
  formatBRL,
  formatCompactBRL,
  calcularEvolucaoDespesas12Meses,
  TEXTOS_AJUDA_EMPREENDEDOR,
} from '@althus/shared';
import { IndicatorExplainer } from '../../components/IndicatorExplainer';
import { MetricValue } from '../../components/MetricValue';
import { MissingDataAlert } from '../../components/MissingDataAlert';
import { NumericInput } from '../../components/NumericInput';
import { TabId } from '../../components/Navigation';

function dataLocalYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatarDataBr(ymd?: string): string {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}/.test(ymd)) return ymd || '—';
  const [ano, mes, dia] = ymd.substring(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

function formatarCompetenciaBr(ymd?: string): string {
  if (!ymd || !/^\d{4}-\d{2}/.test(ymd)) return '—';
  const [ano, mes] = ymd.substring(0, 7).split('-');
  const nomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const idx = Math.max(0, Math.min(11, Number(mes) - 1));
  return `${nomes[idx]}/${ano.slice(-2)}`;
}

export interface DespesasViewProps {
  despesas: DespesaDTO[];
  onSalvarDespesa: (despesa: DespesaDTO) => void;
  onRequestSafeguard: (despesaId: string, descricao: string, valor: number) => void;
  onNavigate?: (tab: TabId) => void;
}

const TIPO_SUGERIDO_POR_CATEGORIA: Record<CategoriaDespesa, TipoDespesa> = {
  ALUGUEL: 'FIXA',
  PESSOAL: 'FIXA',
  ENERGIA_AGUA: 'FIXA',
  MANUTENCAO: 'FIXA',
  RETIRADA_DONO: 'FIXA',
  OUTRAS: 'FIXA',
  TAXAS_CARTAO: 'VARIAVEL',
  EMBALAGEM: 'VARIAVEL',
  FRETE: 'VARIAVEL',
  IMPOSTOS_TAXAS: 'VARIAVEL',
  MERCADORIA: 'VARIAVEL',
};

const CATEGORIA_LABEL: Record<CategoriaDespesa, string> = {
  MERCADORIA: 'Mercadoria p/ Revenda',
  PESSOAL: 'Salários e Equipe',
  ALUGUEL: 'Aluguel e Condomínio',
  ENERGIA_AGUA: 'Energia, Água e Internet',
  TAXAS_CARTAO: 'Taxas de Cartão / Maquininha',
  EMBALAGEM: 'Embalagens e Sacolas',
  FRETE: 'Fretes e Entregas',
  MANUTENCAO: 'Manutenção e Limpeza',
  IMPOSTOS_TAXAS: 'Impostos e Taxas',
  RETIRADA_DONO: 'Retirada do Dono',
  OUTRAS: 'Outras Despesas',
};

export const DespesasView: React.FC<DespesasViewProps> = ({
  despesas,
  onSalvarDespesa,
  onRequestSafeguard,
  onNavigate,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editandoVersion, setEditandoVersion] = useState<number>(1);
  const [conflitoVersao, setConflitoVersao] = useState(false);
  const [visaoGrafico, setVisaoGrafico] = useState<'TIPO' | 'CATEGORIA'>('TIPO');
  const [mesSelecionadoTooltip, setMesSelecionadoTooltip] = useState<string | null>(null);

  // Formulário
  const [descricao, setDescricao] = useState('');
  const [tipo, setTipo] = useState<TipoDespesa>('FIXA');
  const [categoria, setCategoria] = useState<CategoriaDespesa>('ALUGUEL');
  const [valor, setValor] = useState<number | undefined>(undefined);
  const [mesCompetencia, setMesCompetencia] = useState(dataLocalYmd().substring(0, 7));
  const [dataVencimento, setDataVencimento] = useState(dataLocalYmd());
  const [status, setStatus] = useState<'PENDENTE' | 'PAGA'>('PENDENTE');
  const [erroDescricao, setErroDescricao] = useState<string | null>(null);
  const [erroValor, setErroValor] = useState<string | null>(null);

  const ativas = useMemo(
    () => despesas.filter((d) => !d.deletedAt),
    [despesas]
  );

  // V-07: Compras de mercadoria para revenda ficam na tela de Compras e não entram nos 3 cartões de Despesas Operacionais
  const totalFixas = useMemo(
    () =>
      ativas
        .filter((d) => d.tipo === 'FIXA')
        .reduce((acc, d) => acc + d.valor, 0),
    [ativas]
  );

  const totalVariaveis = useMemo(
    () =>
      ativas
        .filter((d) => d.tipo === 'VARIAVEL')
        .reduce((acc, d) => acc + d.valor, 0),
    [ativas]
  );

  const totalDespesas = totalFixas + totalVariaveis;

  // V-15: Verificar se existe alguma despesa sem classificação definida
  const despesasSemTipo = useMemo(
    () => ativas.filter((d) => !d.tipo || (d.tipo !== 'FIXA' && d.tipo !== 'VARIAVEL')),
    [ativas]
  );

  const mesAtualYm = dataLocalYmd().substring(0, 7);

  // V-07: Evolução mensal de 12 meses (incluindo meses zerados e estendendo até o maior mês futuro cadastrado)
  const { evolucao12Meses, incluiMesesFuturos } = useMemo(() => {
    let refYm = mesAtualYm;
    for (const d of ativas) {
      if (d.categoria === 'MERCADORIA' || d.categoria === 'RETIRADA_DONO') continue;
      const compYm = (d.dataCompetencia || d.dataVencimento || '').substring(0, 7);
      if (/^\d{4}-\d{2}$/.test(compYm) && compYm > refYm) {
        refYm = compYm;
      }
    }
    const res = calcularEvolucaoDespesas12Meses(ativas, `${refYm}-15T12:00:00.000Z`);
    return {
      evolucao12Meses: res.meses,
      incluiMesesFuturos: refYm > mesAtualYm,
    };
  }, [ativas, mesAtualYm]);

  const despesasApenasEmMesFuturo = useMemo(() => {
    if (ativas.length === 0) return false;
    const temNoMesAtual = ativas.some((d) =>
      (d.dataCompetencia || d.dataVencimento || '').startsWith(mesAtualYm)
    );
    const temEmMesFuturo = ativas.some(
      (d) => (d.dataCompetencia || d.dataVencimento || '').substring(0, 7) > mesAtualYm
    );
    return !temNoMesAtual && temEmMesFuturo;
  }, [ativas, mesAtualYm]);

  const maxMensal = useMemo(() => {
    const maior = Math.max(...evolucao12Meses.map((m) => m.total), 100);
    return maior;
  }, [evolucao12Meses]);

  const abrirNova = () => {
    setEditandoId(null);
    setEditandoVersion(1);
    setConflitoVersao(false);
    setDescricao('');
    setTipo('FIXA');
    setCategoria('ALUGUEL');
    setValor(undefined);
    setMesCompetencia(dataLocalYmd().substring(0, 7));
    setDataVencimento(dataLocalYmd());
    setStatus('PENDENTE');
    setErroDescricao(null);
    setErroValor(null);
    setDrawerOpen(true);
  };

  const abrirEdicao = (d: DespesaDTO) => {
    setEditandoId(d.id);
    setEditandoVersion((d as any).version || 1);
    setConflitoVersao(false);
    setDescricao(d.descricao);
    setTipo(d.tipo || 'FIXA');
    setCategoria(d.categoria);
    setValor(d.valor);
    setMesCompetencia(
      /^\d{4}-\d{2}/.test(d.dataCompetencia || '')
        ? d.dataCompetencia.substring(0, 7)
        : /^\d{4}-\d{2}/.test(d.dataVencimento || '')
        ? d.dataVencimento.substring(0, 7)
        : dataLocalYmd().substring(0, 7)
    );
    setDataVencimento(
      /^\d{4}-\d{2}-\d{2}/.test(d.dataVencimento || '')
        ? d.dataVencimento.substring(0, 10)
        : dataLocalYmd()
    );
    setStatus(d.status === 'PAGA' ? 'PAGA' : 'PENDENTE');
    setErroDescricao(null);
    setErroValor(null);
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErroDescricao(null);
    setErroValor(null);

    if (descricao.trim().length < 2) {
      setErroDescricao('Informe a descrição da conta ou despesa.');
      return;
    }

    const valNum = Number(valor ?? 0);
    if (isNaN(valNum) || valNum <= 0) {
      setErroValor('Informe um valor positivo válido (maior que zero).');
      return;
    }

    const competenciaIso = /^\d{4}-\d{2}$/.test(mesCompetencia)
      ? `${mesCompetencia}-01`
      : dataVencimento;

    if (editandoId) {
      const atual = despesas.find((d) => d.id === editandoId);
      const versaoAtual = (atual as any)?.version || 1;
      if (atual && versaoAtual !== editandoVersion) {
        setConflitoVersao(true);
        return;
      }
      if (atual) {
        onSalvarDespesa({
          ...atual,
          descricao: descricao.trim(),
          tipo,
          categoria,
          valor: valNum,
          dataCompetencia: competenciaIso,
          dataVencimento,
          status,
          dataPagamento: status === 'PAGA' ? dataLocalYmd() : undefined,
          version: versaoAtual + 1,
        } as any);
      }
    } else {
      onSalvarDespesa({
        id: `d-${Date.now()}`,
        empresaId: '',
        descricao: descricao.trim(),
        tipo,
        categoria,
        valor: valNum,
        dataCompetencia: competenciaIso,
        dataVencimento,
        status,
        dataPagamento: status === 'PAGA' ? dataLocalYmd() : undefined,
        createdAt: new Date().toISOString(),
        version: 1,
      } as any);
    }

    setDrawerOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho com botão Novo (V-06) */}
      <div className="althus-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <div>
            <h2 className="font-bold text-[#1E293B] text-lg">
              Despesas Fixas e Variáveis (Contas a Pagar)
            </h2>
            <p className="text-xs text-[#64748B]">
              Controle suas contas operacionais do mês. Compras de mercadoria para revenda ficam em Compras.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={abrirNova}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-xl text-xs font-bold transition shadow-sm"
        >
          <Plus className="w-4 h-4" strokeWidth={1.8} />
          <span>Novo</span>
        </button>
      </div>

      {/* Aviso orientativo quando todas as despesas cadastradas estão em competência futura */}
      {despesasApenasEmMesFuturo && (
        <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-3 text-xs text-[#1E3A8A]">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#0056B3] shrink-0 mt-0.5" />
            <div>
              <strong>Suas contas cadastradas estão com competência em mês futuro.</strong>{' '}
              Por isso, o Ponto de Equilíbrio e o Painel Principal deste mês ({formatarCompetenciaBr(mesAtualYm)}) ainda não contabilizam esses valores. Se a despesa pertence a este mês (mesmo vencendo no próximo), clique em <strong>Editar</strong> e selecione <strong>Mês de Competência = {formatarCompetenciaBr(mesAtualYm)}</strong>.
            </div>
          </div>
        </div>
      )}

      {/* V-15: Estado de dado faltante se alguma despesa não tiver tipo */}
      {despesasSemTipo.length > 0 && (
        <MissingDataAlert
          indicador="Despesas Fixas vs. Variáveis"
          itensFaltantes={despesasSemTipo.map(
            (d) => `Classificar "${d.descricao}" como Fixa ou Variável`
          )}
          rotuloBotao="Classificar agora"
          onCorrigirAgora={() => abrirEdicao(despesasSemTipo[0])}
        />
      )}

      {/* V-07 + V-08 + V-09: 3 Cartões de Resumo (Fixas, Variáveis e Total) */}
      <div className="althus-card-grid grid-cols-1 md:grid-cols-3">
        {/* Cartão 1: Despesas Fixas */}
        <div className="althus-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Despesas fixas
            </span>
            <IndicatorExplainer
              titulo={TEXTOS_AJUDA_EMPREENDEDOR.DESPESAS_FIXAS.titulo}
              significado={TEXTOS_AJUDA_EMPREENDEDOR.DESPESAS_FIXAS.significado}
              comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.DESPESAS_FIXAS.comoCalculado}
              dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.DESPESAS_FIXAS.dadosUsados}
              limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.DESPESAS_FIXAS.limitacoes}
              onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
            />
          </div>
          <MetricValue value={totalFixas} type="currency" size="lg" />
          <p className="text-[11px] text-[#64748B] mt-2">
            Aluguel, salários, contador, internet e contas que se repetem todo mês.
          </p>
        </div>

        {/* Cartão 2: Despesas Variáveis */}
        <div className="althus-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Despesas variáveis
            </span>
            <IndicatorExplainer
              titulo={TEXTOS_AJUDA_EMPREENDEDOR.DESPESAS_VARIAVEIS.titulo}
              significado={TEXTOS_AJUDA_EMPREENDEDOR.DESPESAS_VARIAVEIS.significado}
              comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.DESPESAS_VARIAVEIS.comoCalculado}
              dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.DESPESAS_VARIAVEIS.dadosUsados}
              limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.DESPESAS_VARIAVEIS.limitacoes}
              onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
            />
          </div>
          <MetricValue value={totalVariaveis} type="currency" size="lg" />
          <p className="text-[11px] text-[#64748B] mt-2">
            Comissões, embalagens, fretes de entrega e gastos que acompanham as vendas.
          </p>
        </div>

        {/* Cartão 3: Total de Despesas (sem compras de mercadoria) */}
        <div className="althus-card p-5 flex flex-col justify-between border-l-4 border-l-[#0056B3]">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0056B3]">
              Total de despesas
            </span>
            <IndicatorExplainer
              titulo="Total de Despesas Operacionais"
              significado="Soma das despesas fixas e variáveis do período (sem incluir compras de mercadoria para revenda, que entram no CMV)."
              comoCalculado="Despesas Fixas + Despesas Variáveis."
              dadosUsados="Todos os lançamentos ativos na tela de Despesas."
              onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
            />
          </div>
          <MetricValue value={totalDespesas} type="currency" size="lg" />
          <p className="text-[11px] text-[#64748B] mt-2">
            Soma de fixas + variáveis. Compras de estoque ficam separadas.
          </p>
        </div>
      </div>

      {/* V-07: Gráfico de colunas empilhadas dos últimos 12 meses */}
      <div className="althus-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-[#1E293B] text-base flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#0056B3]" />
              <span>Evolução mensal das despesas (12 meses)</span>
            </h3>
            <p className="text-xs text-[#64748B]">
              Passe o mouse ou toque em cada mês para ver o valor completo. Meses sem lançamentos aparecem com R$ 0,00.
              {incluiMesesFuturos && ' (Exibindo lançamentos futuros cadastrados.)'}
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-[#F1F5F9] p-1 border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setVisaoGrafico('TIPO')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                visaoGrafico === 'TIPO'
                  ? 'bg-white text-[#0056B3] shadow-sm'
                  : 'text-[#64748B] hover:text-[#1E293B]'
              }`}
            >
              Fixas vs. Variáveis
            </button>
            <button
              type="button"
              onClick={() => setVisaoGrafico('CATEGORIA')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1 ${
                visaoGrafico === 'CATEGORIA'
                  ? 'bg-white text-[#0056B3] shadow-sm'
                  : 'text-[#64748B] hover:text-[#1E293B]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Por categoria
            </button>
          </div>
        </div>

        {visaoGrafico === 'TIPO' ? (
          <div className="space-y-3">
            {/* Legenda */}
            <div className="flex items-center gap-5 text-xs text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#0056B3]" />
                Despesas Fixas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#38BDF8]" />
                Despesas Variáveis
              </span>
            </div>

            {/* Grade do gráfico com eixo Y em R$ abreviado */}
            <div className="flex gap-3 pt-2">
              <div className="flex flex-col justify-between text-[11px] text-[#64748B] tabular-nums pr-2 border-r border-[#E2E8F0] h-44">
                <span>{formatCompactBRL(maxMensal).compactFull}</span>
                <span>{formatCompactBRL(maxMensal / 2).compactFull}</span>
                <span>R$ 0</span>
              </div>

              <div className="flex-1 grid grid-cols-12 gap-1.5 sm:gap-2.5 items-end h-44 pt-4">
                {evolucao12Meses.map((m) => {
                  const alturaFixaPct = maxMensal > 0 ? (m.fixas / maxMensal) * 100 : 0;
                  const alturaVarPct = maxMensal > 0 ? (m.variaveis / maxMensal) * 100 : 0;
                  const textoCompleto = `${m.rotuloMes}: Total ${formatBRL(m.total)} (Fixas: ${formatBRL(
                    m.fixas
                  )} | Variáveis: ${formatBRL(m.variaveis)})`;

                  return (
                    <div
                      key={m.competencia}
                      className="flex flex-col items-center h-full justify-end group relative"
                      title={textoCompleto}
                      onMouseEnter={() => setMesSelecionadoTooltip(textoCompleto)}
                      onMouseLeave={() => setMesSelecionadoTooltip(null)}
                    >
                      <div className="w-full max-w-[32px] flex flex-col justify-end h-32 bg-[#F8FAFC] rounded-t-md overflow-hidden border border-[#E2E8F0]">
                        {m.total === 0 ? (
                          <div className="w-full h-1 bg-[#CBD5E1]" />
                        ) : (
                          <>
                            {m.variaveis > 0 && (
                              <div
                                style={{ height: `${Math.max(alturaVarPct, 6)}%` }}
                                className="w-full bg-[#38BDF8] transition-all"
                              />
                            )}
                            {m.fixas > 0 && (
                              <div
                                style={{ height: `${Math.max(alturaFixaPct, 6)}%` }}
                                className="w-full bg-[#0056B3] transition-all"
                              />
                            )}
                          </>
                        )}
                      </div>
                      <span className="text-[10px] font-semibold text-[#64748B] mt-1.5 truncate max-w-full">
                        {m.rotuloMes}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {mesSelecionadoTooltip && (
              <div className="p-2.5 rounded-lg bg-[#0A1128] text-white text-xs font-medium text-center tabular-nums">
                {mesSelecionadoTooltip}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
            {(Object.keys(CATEGORIA_LABEL) as CategoriaDespesa[]).map((cat) => {
              const somaCat = ativas
                .filter((d) => d.categoria === cat)
                .reduce((acc, d) => acc + d.valor, 0);
              const pct = totalDespesas > 0 ? (somaCat / totalDespesas) * 100 : 0;
              return (
                <div
                  key={cat}
                  className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#1E293B]">{CATEGORIA_LABEL[cat]}</span>
                    <span className="font-semibold text-[#64748B] tabular-nums">
                      {pct.toFixed(1).replace('.', ',')}%
                    </span>
                  </div>
                  <div className="text-sm font-extrabold text-[#0056B3] tabular-nums">
                    {formatBRL(somaCat)}
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                    <div
                      className="h-full bg-[#0056B3]"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Tabela de Despesas com Editar e Excluir padronizados (V-06) */}
      <div className="althus-card p-5 overflow-hidden">
        {ativas.length === 0 ? (
          <div className="text-center py-12 px-4 bg-[#F8FAFC] rounded-xl border border-dashed border-[#CBD5E1]">
            <Wallet className="w-10 h-10 text-[#64748B] mx-auto mb-2" strokeWidth={1.6} />
            <h3 className="text-sm font-bold text-[#1E293B]">Nenhuma despesa cadastrada</h3>
            <p className="text-xs text-[#64748B] mt-1 max-w-md mx-auto">
              Cadastre suas contas fixas (aluguel, luz, contador) e variáveis para calcular seu ponto de equilíbrio e DRE.
            </p>
            <button
              type="button"
              onClick={abrirNova}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#0056B3] text-white rounded-xl text-xs font-bold hover:bg-[#004494] transition"
            >
              <Plus className="w-4 h-4" />
              Cadastrar primeira despesa
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] text-[#64748B] text-xs font-medium">
                <tr>
                  <th className="py-3 px-4">Descrição da Conta</th>
                  <th className="py-3 px-4">Classificação</th>
                  <th className="py-3 px-4">Categoria</th>
                  <th className="py-3 px-4">Competência</th>
                  <th className="py-3 px-4">Vencimento</th>
                  <th className="py-3 px-4">Situação</th>
                  <th className="py-3 px-4 text-right">Valor</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7] text-[13px]">
                {ativas.map((d) => (
                  <tr key={d.id} className="hover:bg-[#F8FAFC] transition">
                    <td className="py-3.5 px-4 font-semibold text-[#1E293B]">{d.descricao}</td>
                    <td className="py-3.5 px-4 text-xs">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md font-semibold ${
                          d.tipo === 'FIXA'
                            ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'bg-[#F0F9FF] text-[#0369A1]'
                        }`}
                      >
                        {d.tipo === 'FIXA' ? 'Despesa Fixa' : 'Despesa Variável'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#64748B]">
                      {CATEGORIA_LABEL[d.categoria] || d.categoria}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-[#1E293B] tabular-nums">
                      {formatarCompetenciaBr(d.dataCompetencia || d.dataVencimento)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#64748B] tabular-nums">
                      {formatarDataBr(d.dataVencimento)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          d.status === 'PAGA'
                            ? 'bg-[#D1FAE5] text-[#047857]'
                            : 'bg-[#FEF3C7] text-[#B45309]'
                        }`}
                      >
                        {d.status === 'PAGA' ? 'Paga' : 'A vencer'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-[#1E293B] tabular-nums">
                      {formatBRL(d.valor)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => abrirEdicao(d)}
                          aria-label={`Editar despesa ${d.descricao}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9] transition"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#0056B3]" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestSafeguard(d.id, d.descricao, d.valor)}
                          aria-label={`Excluir despesa ${d.descricao}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#FEE2E2] text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]/60 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Painel lateral de Cadastro / Edição de Despesa (V-06) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#0A1128]/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col justify-between overflow-y-auto">
            <form onSubmit={handleSubmit} className="p-6 space-y-5 flex-1">
              <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-4">
                <div>
                  <h3 className="font-bold text-[#1E293B] text-base">
                    {editandoId ? 'Editar despesa' : 'Nova despesa'}
                  </h3>
                  <p className="text-xs text-[#64748B]">Pressione Enter para salvar</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Fechar painel"
                  className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {conflitoVersao && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#FEF3C7] border border-[#F59E0B] text-xs text-[#92400E] space-y-2"
                >
                  <div className="flex items-center gap-2 font-bold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Outra pessoa alterou este registro; recarregue.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const atualizado = despesas.find((d) => d.id === editandoId);
                      if (atualizado) abrirEdicao(atualizado);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B45309] text-white font-bold text-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Recarregar dados
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Descrição da conta *
                </label>
                <input
                  type="text"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Ex.: Aluguel do Ponto Comercial"
                  autoFocus
                  className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm focus:outline-none ${
                    erroDescricao
                      ? 'border-[#EF4444] bg-[#FEF2F2]'
                      : 'border-[#CBD5E1] focus:border-[#0056B3]'
                  }`}
                />
                {erroDescricao && (
                  <p className="text-xs text-[#B91C1C] font-semibold mt-1">{erroDescricao}</p>
                )}
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Categoria *
                    </label>
                    <select
                      value={categoria}
                      onChange={(e) => {
                        const novaCat = e.target.value as CategoriaDespesa;
                        setCategoria(novaCat);
                        if (!editandoId) {
                          setTipo(TIPO_SUGERIDO_POR_CATEGORIA[novaCat] || 'FIXA');
                        }
                      }}
                      className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0056B3]"
                    >
                      {(Object.keys(CATEGORIA_LABEL) as CategoriaDespesa[]).map((cat) => (
                        <option key={cat} value={cat}>
                          {CATEGORIA_LABEL[cat]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Tipo de despesa *
                    </label>
                    <select
                      value={tipo}
                      onChange={(e) => setTipo(e.target.value as TipoDespesa)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0056B3]"
                    >
                      <option value="FIXA">Fixa (todo mês)</option>
                      <option value="VARIAVEL">Variável (por venda)</option>
                    </select>
                  </div>
                </div>
                <p className="text-[11px] text-[#64748B] leading-snug">
                  <strong>Fixa:</strong> aluguel, salários, luz, internet (independe de vender).{' '}
                  <strong>Variável:</strong> taxas de cartão, embalagens, frete, comissões (cresce conforme vende).
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Valor (R$) *
                  </label>
                  <div
                    className={`flex items-stretch rounded-xl border overflow-hidden transition ${
                      erroValor
                        ? 'border-[#EF4444] bg-[#FEF2F2]'
                        : 'border-[#CBD5E1] bg-white focus-within:border-[#0056B3]'
                    }`}
                  >
                    <span className="px-3 flex items-center justify-center bg-[#F1F5F9] border-r border-[#CBD5E1] text-xs font-extrabold text-[#0056B3] select-none">
                      R$
                    </span>
                    <NumericInput
                      allowEmpty
                      min={0}
                      value={valor}
                      onChangeOptional={(val) => setValor(val)}
                      placeholder="0,00"
                      className="w-full px-3 py-2.5 min-h-[44px] text-sm font-bold text-[#1E293B] focus:outline-none tabular-nums bg-transparent"
                    />
                  </div>
                  {erroValor && (
                    <p className="text-xs text-[#B91C1C] font-semibold mt-1">{erroValor}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Data de Vencimento *
                  </label>
                  <input
                    type="date"
                    value={dataVencimento}
                    onChange={(e) => setDataVencimento(e.target.value)}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Mês de Competência *
                  </label>
                  <input
                    type="month"
                    value={mesCompetencia}
                    onChange={(e) => setMesCompetencia(e.target.value)}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0056B3]"
                  />
                  <p className="text-[11px] text-[#64748B] mt-1">
                    Mês em que entra no Painel, DRE e Ponto de Equilíbrio.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Situação do pagamento
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'PENDENTE' | 'PAGA')}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0056B3]"
                  >
                    <option value="PENDENTE">A vencer / Pendente</option>
                    <option value="PAGA">Paga</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="flex-1 py-2.5 px-4 min-h-[44px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 min-h-[44px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
