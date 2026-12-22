import React, { useMemo, useState } from 'react';
import {
  DollarSign,
  TrendingUp,
  Wallet,
  Users,
  Scale,
  Heart,
  AlertTriangle,
  Info,
  Package,
  ShoppingCart,
  Calendar,
  PlusSquare,
  CheckCircle2,
  Layers,
  Activity,
} from 'lucide-react';
import {
  AlertaDTO,
  RelatorioIndicadoresDTO,
  ProdutoDTO,
  VendaDTO,
  formatBRL,
  formatPercent,
  roundCurrency,
  TEXTOS_AJUDA_EMPREENDEDOR,
} from '@althus/shared';
import { IndicatorExplainer } from '../../components/IndicatorExplainer';
import { MetricValue } from '../../components/MetricValue';
import { MissingDataAlert } from '../../components/MissingDataAlert';
import { TabId } from '../../components/Navigation';

export interface DashboardViewProps {
  alertas: AlertaDTO[];
  relatorioIndicadores: RelatorioIndicadoresDTO;
  produtos?: ProdutoDTO[];
  vendas?: VendaDTO[];
  onNavigate?: (tab: TabId) => void;
  metasFeatureFlagAtiva?: boolean;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  alertas,
  relatorioIndicadores,
  produtos = [],
  vendas = [],
  onNavigate,
  metasFeatureFlagAtiva = false,
}) => {
  const [abaProdutos, setAbaProdutos] = useState<'vendidos' | 'lucrativos' | 'baixo'>('vendidos');

  const produtosAtivos = useMemo(
    () => produtos.filter((p) => !p.deletedAt && p.ativo),
    [produtos]
  );

  const vendasConfirmadas = useMemo(
    () => vendas.filter((v) => !v.deletedAt && v.status === 'CONFIRMADA'),
    [vendas]
  );

  // 100% dados reais calculados pelo motor financeiro (sem valores fictícios)
  const receitaValor = roundCurrency(relatorioIndicadores.faturamento.valor || 0);
  const lucroValor = roundCurrency(
    relatorioIndicadores.lucroLiquidoGerencial?.valor ??
      relatorioIndicadores.resultadoGerencial.valor ??
      0
  );
  const fluxoCaixaValor = roundCurrency(relatorioIndicadores.saldoCaixaAtual || 0);
  const ticketMedioValor = roundCurrency(relatorioIndicadores.ticketMedio.valor || 0);
  const pontoEquilibrioValor = roundCurrency(
    relatorioIndicadores.pontoEquilibrioMensal.valor || 0
  );
  const pctPontoEquilibrioAtingido = roundCurrency(
    relatorioIndicadores.percentualPontoEquilibrioAtingido?.valor || 0
  );
  const faltaPontoEquilibrio = roundCurrency(Math.max(0, pontoEquilibrioValor - receitaValor));
  const barraPeLarguraPct = Math.min(100, Math.max(0, pctPontoEquilibrioAtingido));
  const barraPeCor =
    pctPontoEquilibrioAtingido >= 100
      ? 'bg-[#10B981]'
      : pctPontoEquilibrioAtingido >= 60
      ? 'bg-[#0056B3]'
      : 'bg-[#F59E0B]';

  const margemContribuicaoPct = roundCurrency(
    relatorioIndicadores.margemContribuicaoPercentual?.valor ?? 0
  );
  const margemContribuicaoReais = roundCurrency(
    (relatorioIndicadores.lucroBruto?.valor ?? 0) -
      (relatorioIndicadores.despesasVariaveis?.valor ?? 0)
  );
  const capitalDeGiroObj = relatorioIndicadores.capitalDeGiro;
  const capitalDeGiroValor = roundCurrency(capitalDeGiroObj?.valor ?? 0);
  const ebitdaObj = relatorioIndicadores.ebitdaGerencial;
  const ebitdaValor = roundCurrency(ebitdaObj?.valor ?? 0);
  const lucroGerencialObj = relatorioIndicadores.lucroLiquidoGerencial;

  const estoqueTotalValor = roundCurrency(relatorioIndicadores.valorEstoqueCusto.valor || 0);
  const giroValor = roundCurrency(relatorioIndicadores.giroEstoque.valor || 0);
  const coberturaDias = Math.round(relatorioIndicadores.coberturaEstoqueDias.valor || 0);

  const produtosEstoqueBaixo = useMemo(
    () =>
      produtosAtivos
        .filter((p) => p.estoqueAtual <= p.estoqueMinimo)
        .sort((a, b) => a.estoqueAtual - b.estoqueAtual),
    [produtosAtivos]
  );
  const qtdEstoqueBaixo = produtosEstoqueBaixo.length;

  // Índice de Saúde da Empresa calculado apenas com dados reais
  const possuiDadosParaSaude = vendasConfirmadas.length > 0 || produtosAtivos.length > 0;
  const saudeNota = useMemo(() => {
    if (!possuiDadosParaSaude) return 0;
    let pontos = 0;
    if (fluxoCaixaValor > 0) pontos += 25;
    if (lucroValor > 0) pontos += 25;
    else if (lucroValor === 0 && receitaValor > 0) pontos += 10;

    if (pontoEquilibrioValor > 0) {
      const coberturaPe = Math.min(1, receitaValor / pontoEquilibrioValor);
      pontos += Math.round(coberturaPe * 25);
    } else if (receitaValor > 0) {
      pontos += 25;
    }

    if (produtosAtivos.length > 0) {
      const taxaOk = 1 - qtdEstoqueBaixo / produtosAtivos.length;
      pontos += Math.round(Math.max(0, taxaOk) * 25);
    } else {
      pontos += 15;
    }
    return Math.min(100, Math.max(0, pontos));
  }, [
    possuiDadosParaSaude,
    fluxoCaixaValor,
    lucroValor,
    receitaValor,
    pontoEquilibrioValor,
    produtosAtivos.length,
    qtdEstoqueBaixo,
  ]);

  const saudeStatus = useMemo(() => {
    if (!possuiDadosParaSaude) {
      return {
        label: 'Sem dados',
        badgeClass: 'bg-[#F1F5F9] text-[#64748B]',
        ringColor: '#CBD5E1',
        iconColor: 'text-[#64748B]',
      };
    }
    if (saudeNota >= 70) {
      return {
        label: 'Saudável',
        badgeClass: 'bg-[#D1FAE5] text-[#047857]',
        ringColor: '#10B981',
        iconColor: 'text-[#047857]',
      };
    }
    if (saudeNota >= 40) {
      return {
        label: 'Atenção',
        badgeClass: 'bg-[#FEF3C7] text-[#B45309]',
        ringColor: '#F59E0B',
        iconColor: 'text-[#B45309]',
      };
    }
    return {
      label: 'Crítico',
      badgeClass: 'bg-[#FEE2E2] text-[#B91C1C]',
      ringColor: '#EF4444',
      iconColor: 'text-[#B91C1C]',
    };
  }, [possuiDadosParaSaude, saudeNota]);

  const circunferencia = 2 * Math.PI * 58;
  const strokeDashoffset = possuiDadosParaSaude
    ? circunferencia - (saudeNota / 100) * circunferencia
    : circunferencia;

  // Evolução real da receita nas semanas do mês atual
  const evolucaoReceita = useMemo(() => {
    const agora = new Date();
    const anoAtual = agora.getFullYear();
    const mesAtual = agora.getMonth();
    const vendasMes = vendasConfirmadas.filter((v) => {
      const d = new Date(v.dataHoraVenda);
      return d.getFullYear() === anoAtual && d.getMonth() === mesAtual;
    });

    const semanas = [0, 0, 0, 0];
    const porDia = new Map<string, number>();

    for (const v of vendasMes) {
      const d = new Date(v.dataHoraVenda);
      const dia = d.getDate();
      const idxSemana = Math.min(3, Math.floor((dia - 1) / 7));
      semanas[idxSemana] = roundCurrency(semanas[idxSemana] + v.valorLiquido);
      const chaveDia = v.dataHoraVenda.slice(0, 10);
      porDia.set(chaveDia, roundCurrency((porDia.get(chaveDia) || 0) + v.valorLiquido));
    }

    const acumulado: number[] = [];
    let soma = 0;
    for (const val of semanas) {
      soma = roundCurrency(soma + val);
      acumulado.push(soma);
    }

    const maxAcumulado = Math.max(...acumulado, 0);
    const tetoGrafico = maxAcumulado > 0 ? Math.ceil(maxAcumulado / 1000) * 1000 : 1000;
    const diasComVenda = porDia.size;
    const maiorReceitaDia =
      diasComVenda > 0 ? roundCurrency(Math.max(...Array.from(porDia.values()))) : 0;
    const diasDecorridos = Math.max(1, agora.getDate());
    const receitaMediaDia =
      vendasMes.length > 0 ? roundCurrency(soma / diasDecorridos) : 0;

    return {
      acumulado,
      tetoGrafico,
      temVendas: vendasMes.length > 0,
      qtdVendasMes: vendasMes.length,
      receitaMediaDia,
      maiorReceitaDia,
    };
  }, [vendasConfirmadas]);

  // Ranking real de produtos em destaque
  const produtosDestaque = useMemo(() => {
    if (abaProdutos === 'baixo') {
      return produtosEstoqueBaixo.slice(0, 5).map((p) => ({
        nome: p.nome,
        qtd: `${p.estoqueAtual} ${p.unidade}`,
        total: roundCurrency(p.estoqueAtual * p.custoUnitario),
      }));
    }

    const mapaProdutos = new Map(produtos.map((p) => [p.id, p]));
    const agregado = new Map<
      string,
      { nome: string; qtd: number; unidade: string; receita: number; lucro: number }
    >();

    for (const v of vendasConfirmadas) {
      for (const item of v.itens || []) {
        const prod = mapaProdutos.get(item.produtoId);
        const custoUnit = prod?.custoUnitario ?? 0;
        const atual = agregado.get(item.produtoId) || {
          nome: item.produtoNome || prod?.nome || 'Produto',
          qtd: 0,
          unidade: prod?.unidade || 'un',
          receita: 0,
          lucro: 0,
        };
        atual.qtd = roundCurrency(atual.qtd + item.quantidade);
        atual.receita = roundCurrency(atual.receita + item.valorTotal);
        atual.lucro = roundCurrency(
          atual.lucro + (item.valorTotal - custoUnit * item.quantidade)
        );
        agregado.set(item.produtoId, atual);
      }
    }

    const lista = Array.from(agregado.values());
    if (abaProdutos === 'lucrativos') {
      return lista
        .sort((a, b) => b.lucro - a.lucro)
        .slice(0, 5)
        .map((i) => ({
          nome: i.nome,
          qtd: `${i.qtd} ${i.unidade}`,
          total: i.lucro,
        }));
    }

    return lista
      .sort((a, b) => b.qtd - a.qtd)
      .slice(0, 5)
      .map((i) => ({
        nome: i.nome,
        qtd: `${i.qtd} ${i.unidade}`,
        total: i.receita,
      }));
  }, [abaProdutos, produtos, produtosEstoqueBaixo, vendasConfirmadas]);

  // Feed real de atividades recentes (vendas e produtos reais cadastrados)
  const atividadesRecentes = useMemo(() => {
    type ItemAtividade = {
      id: string;
      tipo: 'venda' | 'produto';
      titulo: string;
      detalhe: string;
      dataIso: string;
    };

    const lista: ItemAtividade[] = [];

    for (const v of vendasConfirmadas.slice(0, 5)) {
      lista.push({
        id: `v-${v.id}`,
        tipo: 'venda',
        titulo: 'Venda realizada',
        detalhe: `PDV · ${formatBRL(v.valorLiquido)} (${v.formaPagamento})`,
        dataIso: v.dataHoraVenda,
      });
    }

    for (const p of produtosAtivos.slice(0, 5)) {
      lista.push({
        id: `p-${p.id}`,
        tipo: 'produto',
        titulo: 'Produto cadastrado',
        detalhe: `${p.nome} · Estoque: ${p.estoqueAtual} ${p.unidade}`,
        dataIso: p.createdAt || p.updatedAt || '',
      });
    }

    return lista
      .sort((a, b) => (b.dataIso || '').localeCompare(a.dataIso || ''))
      .slice(0, 5);
  }, [vendasConfirmadas, produtosAtivos]);

  const formatarDataCurta = (iso: string) => {
    if (!iso) return 'Recente';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Recente';
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Coordenadas reais do gráfico SVG de evolução da receita
  const pontosGrafico = useMemo(() => {
    const xs = [58, 137, 216, 295];
    const yBase = 160;
    const yTopo = 20;
    const altura = yBase - yTopo;
    return evolucaoReceita.acumulado.map((val, i) => {
      const ratio =
        evolucaoReceita.temVendas && evolucaoReceita.tetoGrafico > 0
          ? Math.min(1, Math.max(0, val / evolucaoReceita.tetoGrafico))
          : 0;
      return {
        x: xs[i],
        y: roundCurrency(yBase - ratio * altura),
      };
    });
  }, [evolucaoReceita]);

  const linhaSvg = pontosGrafico
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const areaSvg = `${linhaSvg} L ${pontosGrafico[3].x} 160 L ${pontosGrafico[0].x} 160 Z`;

  const formatarEixoY = (valor: number) => {
    if (valor === 0) return 'R$ 0';
    if (valor >= 1000) return `R$ ${(valor / 1000).toFixed(valor % 1000 === 0 ? 0 : 1)}k`;
    return `R$ ${Math.round(valor)}`;
  };

  const mesAtualLabel = new Date().toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-4">
      {/* Barra superior: Período */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#64748B]">
            Indicadores calculados em tempo real com base nos registros salvos da sua empresa.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[#64748B]">Período:</span>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 min-h-[36px] bg-white border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#1E293B] shadow-card capitalize">
            <Calendar className="w-3.5 h-3.5 text-[#64748B]" strokeWidth={1.8} />
            <span>{mesAtualLabel}</span>
          </div>
        </div>
      </div>

      {/* 1. FILA DE 5 KPIs PRINCIPAIS (Proporção horizontal compacta e título 100% legível) */}
      <section
        aria-label="Indicadores principais do mês"
        className="althus-card-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5"
      >
        {/* KPI 1: RECEITA (VENDAS) */}
        <div className="althus-card px-4 py-3.5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-8 h-8 rounded-xl bg-[#D1FAE5] text-[#047857] flex items-center justify-center shrink-0"
                >
                  <DollarSign className="w-4 h-4" strokeWidth={2.1} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#475569] leading-tight">
                  Receita (Vendas)
                </span>
              </div>
              <IndicatorExplainer
                titulo="Receita (Vendas)"
                significado="Representa todo o valor efetivamente vendido pela loja no período, já descontando os abatimentos concedidos no caixa."
                comoCalculado="Soma do valor bruto de todas as vendas confirmadas − Total de descontos concedidos."
                dadosUsados="Vendas confirmadas no PDV."
                onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
              />
            </div>
            <MetricValue value={receitaValor} type="currency" size="md" />
          </div>
          <div className="mt-2 pt-2 border-t border-[#EDF2F7] text-[11px] text-[#64748B]">
            {vendasConfirmadas.length > 0
              ? `${vendasConfirmadas.length} venda(s) confirmada(s)`
              : 'Sem vendas no período'}
          </div>
        </div>

        {/* KPI 2: LUCRO LÍQUIDO (GERENCIAL) */}
        <div className="althus-card px-4 py-3.5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-8 h-8 rounded-xl bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center shrink-0"
                >
                  <TrendingUp className="w-4 h-4" strokeWidth={2.1} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#475569] leading-tight">
                  Lucro Líquido Gerencial
                </span>
              </div>
              <IndicatorExplainer
                titulo={TEXTOS_AJUDA_EMPREENDEDOR.LUCRO_LIQUIDO_GERENCIAL.titulo}
                significado={TEXTOS_AJUDA_EMPREENDEDOR.LUCRO_LIQUIDO_GERENCIAL.significado}
                comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.LUCRO_LIQUIDO_GERENCIAL.comoCalculado}
                dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.LUCRO_LIQUIDO_GERENCIAL.dadosUsados}
                limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.LUCRO_LIQUIDO_GERENCIAL.limitacoes}
                onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
              />
            </div>
            <MetricValue value={lucroValor} type="currency" size="md" />
          </div>
          <div className="mt-2 pt-2 border-t border-[#EDF2F7] text-[11px] text-[#64748B]">
            Receita − CMV − Despesas
          </div>
        </div>

        {/* KPI 3: FLUXO DE CAIXA */}
        <div className="althus-card px-4 py-3.5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-8 h-8 rounded-xl bg-[#DBEAFE] text-[#0056B3] flex items-center justify-center shrink-0"
                >
                  <Wallet className="w-4 h-4" strokeWidth={2.1} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#475569] leading-tight">
                  Fluxo de Caixa
                </span>
              </div>
              <IndicatorExplainer
                titulo="Fluxo de Caixa Disponível"
                significado="Indica o dinheiro efetivamente disponível no caixa da empresa hoje, somando o saldo inicial com o que entrou de vendas e descontando as contas já pagas."
                comoCalculado="Saldo Inicial de Caixa + Entradas Recebidas no Período − Contas e Despesas Pagas."
                dadosUsados="Saldo inicial, vendas e contas pagas."
                onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
              />
            </div>
            <MetricValue value={fluxoCaixaValor} type="currency" size="md" />
          </div>
          <div className="mt-2 pt-2 border-t border-[#EDF2F7] text-[11px] text-[#64748B]">
            Saldo disponível atual
          </div>
        </div>

        {/* KPI 4: TICKET MÉDIO */}
        <div className="althus-card px-4 py-3.5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-8 h-8 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0"
                >
                  <Users className="w-4 h-4" strokeWidth={2.1} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#475569] leading-tight">
                  Ticket Médio
                </span>
              </div>
              <IndicatorExplainer
                titulo="Ticket Médio por Compra"
                significado="Mostra o valor médio que cada cliente gasta por compra na sua loja."
                comoCalculado="Receita Total de Vendas ÷ Quantidade Total de Vendas Confirmadas no período."
                dadosUsados="Vendas confirmadas no período."
                onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
              />
            </div>
            <MetricValue value={ticketMedioValor} type="currency" size="md" />
          </div>
          <div className="mt-2 pt-2 border-t border-[#EDF2F7] text-[11px] text-[#64748B]">
            Média por atendimento
          </div>
        </div>

        {/* KPI 5: PONTO DE EQUILÍBRIO */}
        <div className="althus-card px-4 py-3.5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-8 h-8 rounded-xl bg-[#CFFAFE] text-[#0E7490] flex items-center justify-center shrink-0"
                >
                  <Scale className="w-4 h-4" strokeWidth={2.1} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#475569] leading-tight">
                  Ponto de Equilíbrio
                </span>
              </div>
              <IndicatorExplainer
                titulo={TEXTOS_AJUDA_EMPREENDEDOR.PONTO_EQUILIBRIO.titulo}
                significado={TEXTOS_AJUDA_EMPREENDEDOR.PONTO_EQUILIBRIO.significado}
                comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.PONTO_EQUILIBRIO.comoCalculado}
                dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.PONTO_EQUILIBRIO.dadosUsados}
                limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.PONTO_EQUILIBRIO.limitacoes}
                onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
              />
            </div>
            {relatorioIndicadores.pontoEquilibrioMensal.disponivel ? (
              <div className="space-y-2">
                <MetricValue value={pontoEquilibrioValor} type="currency" size="md" />
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                    <span
                      className={
                        pctPontoEquilibrioAtingido >= 100
                          ? 'text-[#047857]'
                          : pctPontoEquilibrioAtingido >= 60
                          ? 'text-[#0056B3]'
                          : 'text-[#B45309]'
                      }
                    >
                      {formatPercent(pctPontoEquilibrioAtingido, 1)} atingido
                    </span>
                    <span className="text-[#64748B] font-semibold">
                      {pctPontoEquilibrioAtingido >= 100
                        ? 'Lucro!'
                        : `Faltam ${formatBRL(faltaPontoEquilibrio)}`}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Evolução do Ponto de Equilíbrio"
                    aria-valuenow={Math.round(barraPeLarguraPct)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="w-full h-2 rounded-full bg-[#E2E8F0] overflow-hidden"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barraPeCor}`}
                      style={{ width: `${barraPeLarguraPct}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-[#FEF3C7] text-[#B45309]">
                  {margemContribuicaoPct <= 0 && receitaValor > 0
                    ? 'Margem de contribuição negativa'
                    : 'Aguardando dados'}
                </span>
              </div>
            )}
          </div>
          <div className="mt-2 pt-2 border-t border-[#EDF2F7] flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span className="leading-snug">
              {relatorioIndicadores.pontoEquilibrioMensal.disponivel
                ? pctPontoEquilibrioAtingido >= 100
                  ? 'Custos fixos cobertos neste mês'
                  : 'Vendas necessárias p/ empatar'
                : relatorioIndicadores.pontoEquilibrioMensal.motivoIndisponibilidade ||
                  'Cadastre despesas fixas e vendas'}
            </span>
            {!relatorioIndicadores.pontoEquilibrioMensal.disponivel &&
              margemContribuicaoPct <= 0 &&
              receitaValor > 0 &&
              onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('despesas')}
                  className="font-bold text-[#0056B3] hover:underline shrink-0"
                >
                  Revisar despesas
                </button>
              )}
          </div>
        </div>
      </section>

      {/* 4 Cartões de Indicadores Gerenciais (Compactos e horizontais) */}
      <section
        aria-label="Indicadores gerenciais de rentabilidade e liquidez"
        className="althus-card-grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* 1. Margem de Contribuição */}
        <div className="althus-card px-4 py-3.5 flex flex-col justify-between min-w-0">
          <div className="space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#475569] leading-tight">
                Margem de Contribuição
              </span>
              <IndicatorExplainer
                titulo={TEXTOS_AJUDA_EMPREENDEDOR.MARGEM_CONTRIBUICAO.titulo}
                significado={TEXTOS_AJUDA_EMPREENDEDOR.MARGEM_CONTRIBUICAO.significado}
                comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.MARGEM_CONTRIBUICAO.comoCalculado}
                dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.MARGEM_CONTRIBUICAO.dadosUsados}
                limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.MARGEM_CONTRIBUICAO.limitacoes}
                onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
              />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <MetricValue value={margemContribuicaoReais} type="currency" size="md" />
              <MetricValue value={margemContribuicaoPct} type="percent" size="sm" />
            </div>
          </div>
          <div className="mt-2 pt-2 border-t border-[#EDF2F7] text-[11px] text-[#64748B]">
            Sobra p/ pagar despesas fixas
          </div>
        </div>

        {/* 2. Capital de Giro */}
        <div className="althus-card px-4 py-3.5 flex flex-col justify-between min-w-0">
          <div className="space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#475569] leading-tight">
                Capital de Giro
              </span>
              <IndicatorExplainer
                titulo={TEXTOS_AJUDA_EMPREENDEDOR.CAPITAL_DE_GIRO.titulo}
                significado={TEXTOS_AJUDA_EMPREENDEDOR.CAPITAL_DE_GIRO.significado}
                comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.CAPITAL_DE_GIRO.comoCalculado}
                dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.CAPITAL_DE_GIRO.dadosUsados}
                limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.CAPITAL_DE_GIRO.limitacoes}
                onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
              />
            </div>
            <MetricValue value={capitalDeGiroValor} type="currency" size="md" />
          </div>
          <div className="mt-2 pt-2 border-t border-[#EDF2F7] flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span>Caixa + Receber + Estoque − Pagar</span>
            {capitalDeGiroObj?.estado === 'INCOMPLETO' && onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('configuracoes')}
                className="font-bold text-[#B45309] hover:underline shrink-0"
              >
                Completar
              </button>
            )}
          </div>
        </div>

        {/* 3. Lucro Líquido (gerencial) */}
        <div className="althus-card px-4 py-3.5 flex flex-col justify-between min-w-0">
          <div className="space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#475569] leading-tight">
                  Lucro Líquido
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-[#EFF6FF] text-[#0056B3] text-[10px] font-bold">
                  gerencial
                </span>
              </div>
              <IndicatorExplainer
                titulo={TEXTOS_AJUDA_EMPREENDEDOR.LUCRO_LIQUIDO_GERENCIAL.titulo}
                significado={TEXTOS_AJUDA_EMPREENDEDOR.LUCRO_LIQUIDO_GERENCIAL.significado}
                comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.LUCRO_LIQUIDO_GERENCIAL.comoCalculado}
                dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.LUCRO_LIQUIDO_GERENCIAL.dadosUsados}
                limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.LUCRO_LIQUIDO_GERENCIAL.limitacoes}
                onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
              />
            </div>
            <MetricValue value={lucroValor} type="currency" size="md" />
            {lucroGerencialObj?.estado === 'ASSUMIDO' && vendasConfirmadas.length > 0 && (
              <MissingDataAlert
                variant="assumed"
                indicador="Lucro líquido (gerencial)"
                mensagemAssumida="Usamos zero para depreciação, juros e imposto sobre o lucro."
                rotuloBotao="Configurar na DRE"
                onCorrigirAgora={onNavigate ? () => onNavigate('dre') : undefined}
              />
            )}
          </div>
          <div className="mt-2 pt-2 border-t border-[#EDF2F7] text-[11px] text-[#64748B]">
            Resultado final gerencial
          </div>
        </div>

        {/* 4. EBITDA (gerencial) */}
        <div className="althus-card px-4 py-3.5 flex flex-col justify-between min-w-0">
          <div className="space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#475569] leading-tight">
                  EBITDA
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-[#EFF6FF] text-[#0056B3] text-[10px] font-bold">
                  gerencial
                </span>
              </div>
              <IndicatorExplainer
                titulo={TEXTOS_AJUDA_EMPREENDEDOR.EBITDA_GERENCIAL.titulo}
                significado={TEXTOS_AJUDA_EMPREENDEDOR.EBITDA_GERENCIAL.significado}
                comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.EBITDA_GERENCIAL.comoCalculado}
                dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.EBITDA_GERENCIAL.dadosUsados}
                limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.EBITDA_GERENCIAL.limitacoes}
                onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
              />
            </div>
            <MetricValue value={ebitdaValor} type="currency" size="md" />
          </div>
          <div className="mt-2 pt-2 border-t border-[#EDF2F7] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Geração operacional</span>
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('dre')}
              className="font-bold text-[#0056B3] hover:underline"
            >
              Ver DRE
            </button>
          </div>
        </div>
      </section>

      {/* 2. LINHA DE ANÁLISE (SAÚDE DA EMPRESA, ALERTAS IMPORTANTES, EVOLUÇÃO DA RECEITA) */}
      <section className="althus-card-grid grid-cols-1 lg:grid-cols-3">
        {/* COLUNA 1: SAÚDE DA EMPRESA + DESEMPENHO DO ESTOQUE */}
        <div className="space-y-3.5">
          <div className="althus-card p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#1E293B]">
                  SAÚDE DA EMPRESA
                </h2>
                <IndicatorExplainer
                  titulo="Índice de Saúde da Empresa (0 a 100)"
                  significado="Resume de 0 a 100 a situação geral do negócio para você saber rapidamente se a loja está saudável, em estado de atenção ou crítica."
                  comoCalculado="Combina a cobertura do ponto de equilíbrio, margem de lucro, saldo de caixa e regularidade do estoque."
                  dadosUsados="Vendas, despesas, caixa e estoque ativo."
                />
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${saudeStatus.badgeClass}`}>
                {saudeStatus.label}
              </span>
            </div>

            <div
              role="img"
              aria-label={
                possuiDadosParaSaude
                  ? `Saúde da empresa em ${saudeNota} de 100 pontos, classificada como ${saudeStatus.label}`
                  : 'Sem dados suficientes para calcular a saúde da empresa'
              }
              className="flex flex-col items-center justify-center py-2"
            >
              <div className="relative w-28 h-28 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140">
                  <circle
                    cx="70"
                    cy="70"
                    r="58"
                    stroke="#EDF2F7"
                    strokeWidth="12"
                    fill="none"
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r="58"
                    stroke={saudeStatus.ringColor}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={circunferencia}
                    strokeDashoffset={strokeDashoffset}
                    fill="none"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <Heart className={`w-4 h-4 ${saudeStatus.iconColor} mb-0.5`} strokeWidth={2} />
                  <span className="text-2xl font-extrabold text-[#1E293B] leading-none tabular-nums">
                    {possuiDadosParaSaude ? saudeNota : '—'}
                  </span>
                  <span className="text-[11px] text-[#64748B] mt-0.5">
                    {possuiDadosParaSaude ? 'de 100' : 'aguardando'}
                  </span>
                </div>
              </div>
            </div>

            {!possuiDadosParaSaude && (
              <p className="text-[11px] text-center text-[#64748B] pb-2">
                Cadastre seus produtos e registre as primeiras vendas para ativar o índice.
              </p>
            )}

            <div className="grid grid-cols-3 gap-2 pt-3 text-center text-xs">
              <div>
                <div className="h-1.5 rounded-full bg-[#EF4444] mb-1.5" />
                <div className="font-bold text-[#1E293B]">Crítico</div>
                <div className="text-[11px] text-[#64748B]">0–39</div>
              </div>
              <div>
                <div className="h-1.5 rounded-full bg-[#F59E0B] mb-1.5" />
                <div className="font-bold text-[#1E293B]">Atenção</div>
                <div className="text-[11px] text-[#64748B]">40–69</div>
              </div>
              <div>
                <div className="h-1.5 rounded-full bg-[#10B981] mb-1.5" />
                <div className="font-bold text-[#047857]">Saudável</div>
                <div className="text-[11px] text-[#64748B]">70–100</div>
              </div>
            </div>
          </div>

          <div className="althus-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#1E293B]">
                  DESEMPENHO DO ESTOQUE
                </h2>
                <IndicatorExplainer
                  titulo="Indicadores de Desempenho do Estoque"
                  significado="Mostra a velocidade de venda das mercadorias (Giro), quanto dinheiro está investido nas prateleiras (Estoque Total) e por quantos dias o estoque abastece a loja (Cobertura)."
                  comoCalculado="• Giro = CMV ÷ Valor Médio do Estoque a Custo | • Cobertura = Quantidade em Estoque ÷ Venda Média Diária."
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="p-3 rounded-xl border border-[#EDF2F7] bg-[#F8FAFC] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#D1FAE5] text-[#047857] flex items-center justify-center shrink-0">
                    <Package className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#1E293B]">Giro de Estoque</span>
                    <div className="text-[11px] text-[#64748B]">Velocidade de reposição</div>
                  </div>
                </div>
                <span className="text-sm font-extrabold text-[#1E293B] tabular-nums">
                  {giroValor.toString().replace('.', ',')} vezes
                </span>
              </div>

              <div className="p-3 rounded-xl border border-[#EDF2F7] bg-[#F8FAFC] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#D1FAE5] text-[#047857] flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#1E293B]">Estoque Total</span>
                    <div className="text-[11px] text-[#64748B]">Valor a preço de custo</div>
                  </div>
                </div>
                <span className="text-sm font-extrabold text-[#1E293B] tabular-nums">
                  {formatBRL(estoqueTotalValor)}
                </span>
              </div>

              <div className="p-3 rounded-xl border border-[#EDF2F7] bg-[#F8FAFC] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#DBEAFE] text-[#0056B3] flex items-center justify-center shrink-0">
                    <ShoppingCart className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#1E293B]">Cobertura de Estoque</span>
                    <div className="text-[11px] text-[#64748B]">Referência: 30 a 45 dias</div>
                  </div>
                </div>
                <span className="text-sm font-extrabold text-[#1E293B] tabular-nums">
                  {coberturaDias} dias
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* COLUNA 2: ALERTAS IMPORTANTES (100% REAIS) */}
        <div className="althus-card p-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#1E293B]">
                  ALERTAS IMPORTANTES
                </h2>
                <IndicatorExplainer
                  titulo="Alertas Importantes do Negócio"
                  significado="Avisos automáticos que monitoram estoque mínimo, margens e limites operacionais."
                  comoCalculado="Verificação em tempo real dos dados reais cadastrados na loja."
                />
              </div>
            </div>

            <div className="space-y-3">
              {qtdEstoqueBaixo > 0 && (
                <div className="p-3.5 rounded-xl border border-[#E2E8F0] bg-white flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center shrink-0 mt-0.5">
                      <AlertTriangle className="w-4 h-4" strokeWidth={1.8} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#1E293B]">
                        {qtdEstoqueBaixo}{' '}
                        {qtdEstoqueBaixo === 1
                          ? 'produto com estoque baixo'
                          : 'produtos com estoque baixo'}
                      </div>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        Evite falta de mercadoria nos itens cadastrados.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate && onNavigate('produtos')}
                    className="text-xs font-semibold text-[#0056B3] hover:underline shrink-0"
                  >
                    Ver estoque
                  </button>
                </div>
              )}

              {alertas.slice(0, 4).map((alerta) => (
                <div
                  key={alerta.id}
                  className="p-3.5 rounded-xl border border-[#E2E8F0] bg-white flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#DBEAFE] text-[#0056B3] flex items-center justify-center shrink-0 mt-0.5">
                      <Info className="w-4 h-4" strokeWidth={1.8} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#1E293B]">{alerta.titulo}</div>
                      <p className="text-[11px] text-[#64748B] mt-0.5 line-clamp-2">
                        {alerta.mensagem}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate && onNavigate('precificacao')}
                    className="text-xs font-semibold text-[#0056B3] hover:underline shrink-0"
                  >
                    Analisar
                  </button>
                </div>
              ))}

              {qtdEstoqueBaixo === 0 && alertas.length === 0 && (
                <div className="p-5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-center space-y-2">
                  <CheckCircle2 className="w-6 h-6 text-[#047857] mx-auto" strokeWidth={1.8} />
                  <div className="text-xs font-bold text-[#1E293B]">
                    Nenhum alerta crítico no momento
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    Conforme você cadastrar produtos, despesas e vendas, o ALTHUS exibirá aqui
                    avisos automáticos de estoque baixo e margem.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 mt-2 border-t border-[#EDF2F7]">
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('produtos')}
              className="text-xs font-semibold text-[#0056B3] hover:underline"
            >
              Gerenciar produtos e estoque
            </button>
          </div>
        </div>

        {/* COLUNA 3: EVOLUÇÃO DA RECEITA (100% REAL) */}
        <div className="althus-card p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#1E293B]">
                  EVOLUÇÃO DA RECEITA
                </h2>
                <IndicatorExplainer
                  titulo="Evolução da Receita"
                  significado="Acompanha o ritmo real de vendas acumuladas ao longo das semanas do mês atual."
                  comoCalculado="Receita Média/Dia = Receita Acumulada no Mês ÷ Dias Decorridos."
                />
              </div>
            </div>

            <div
              role="img"
              aria-label="Gráfico de evolução da receita real no mês"
              className="w-full pt-2 pb-4"
            >
              <svg viewBox="0 0 360 210" className="w-full h-auto overflow-visible">
                <defs>
                  <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0066FF" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#0066FF" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {[1, 0.75, 0.5, 0.25, 0].map((fator, idx) => {
                  const y = 20 + idx * 35;
                  const valEixo = evolucaoReceita.temVendas
                    ? evolucaoReceita.tetoGrafico * fator
                    : 0;
                  return (
                    <g key={idx}>
                      <text
                        x="42"
                        y={y + 4}
                        textAnchor="end"
                        className="text-[10px] fill-[#64748B]"
                      >
                        {idx === 4 || evolucaoReceita.temVendas ? formatarEixoY(valEixo) : ''}
                      </text>
                      <line
                        x1="48"
                        y1={y}
                        x2="345"
                        y2={y}
                        stroke="#EDF2F7"
                        strokeWidth="1"
                      />
                    </g>
                  );
                })}

                <path d={areaSvg} fill="url(#revAreaGrad)" />
                <path
                  d={linhaSvg}
                  fill="none"
                  stroke="#0066FF"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {pontosGrafico.map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r="4"
                    fill="#FFFFFF"
                    stroke="#0066FF"
                    strokeWidth="2.2"
                  />
                ))}

                {[
                  { x: 58, label: 'Sem 1' },
                  { x: 137, label: 'Sem 2' },
                  { x: 216, label: 'Sem 3' },
                  { x: 295, label: 'Sem 4' },
                ].map((tick, idx) => (
                  <text
                    key={idx}
                    x={tick.x}
                    y="182"
                    textAnchor="middle"
                    className="text-[10px] fill-[#64748B]"
                  >
                    {tick.label}
                  </text>
                ))}
              </svg>
              {!evolucaoReceita.temVendas && (
                <p className="text-[11px] text-center text-[#64748B] mt-1">
                  Sem vendas registradas neste mês ainda.
                </p>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-[#EDF2F7] grid grid-cols-3 gap-2 text-xs">
            <div>
              <span className="text-[11px] text-[#64748B] block">Receita média / dia</span>
              <strong className="text-sm font-extrabold text-[#1E293B] tabular-nums">
                {formatBRL(evolucaoReceita.receitaMediaDia)}
              </strong>
            </div>
            <div>
              <span className="text-[11px] text-[#64748B] block">Maior receita do dia</span>
              <strong className="text-sm font-extrabold text-[#047857] tabular-nums">
                {formatBRL(evolucaoReceita.maiorReceitaDia)}
              </strong>
            </div>
            <div>
              <span className="text-[11px] text-[#64748B] block">Vendas no mês</span>
              <strong className="text-sm font-extrabold text-[#1E293B] tabular-nums">
                {evolucaoReceita.qtdVendasMes}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* 3. LINHA INFERIOR */}
      <section
        className={`althus-card-grid grid-cols-1 ${
          metasFeatureFlagAtiva ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
        }`}
      >
        {metasFeatureFlagAtiva && (
          <div className="althus-card p-5 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-[15px] font-bold uppercase tracking-wide text-[#1E293B]">
                    METAS DO MÊS
                  </h2>
                  <IndicatorExplainer
                    titulo="Acompanhamento de Metas do Mês"
                    significado="Mostra o percentual já conquistado em relação aos objetivos financeiros definidos para a loja neste mês."
                    comoCalculado="Percentual Atingido = (Valor Realizado até Hoje ÷ Meta Planejada do Mês) × 100."
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate('metasPlanoAcao')}
                  className="text-xs font-semibold text-[#0056B3] hover:underline"
                >
                  Configurar metas
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] text-xs text-[#64748B] text-center space-y-2">
                <p>Defina suas metas reais de faturamento e lucro para acompanhar o progresso aqui.</p>
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate('metasPlanoAcao')}
                  className="text-xs font-bold text-[#0056B3] hover:underline"
                >
                  Abrir Metas e Plano de Ação
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Card: PRODUTOS EM DESTAQUE (100% REAL) */}
        <div className="althus-card p-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#1E293B]">
                  PRODUTOS EM DESTAQUE
                </h2>
                <IndicatorExplainer
                  titulo="Ranking de Produtos em Destaque"
                  significado="Lista os produtos campeões de venda em unidades, os que deixam maior lucro no caixa e os itens que precisam de reposição imediata."
                  comoCalculado="Ordenação automática das vendas confirmadas e do estoque atual."
                />
              </div>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('produtos')}
                className="text-xs font-semibold text-[#0056B3] hover:underline"
              >
                Ver todos
              </button>
            </div>

            <div className="grid grid-cols-3 bg-[#F4F6F9] p-1 rounded-xl border border-[#E2E8F0] text-xs">
              <button
                type="button"
                onClick={() => setAbaProdutos('vendidos')}
                className={`py-1.5 px-2 rounded-lg font-semibold transition min-h-[36px] ${
                  abaProdutos === 'vendidos'
                    ? 'bg-white text-[#0056B3] shadow-sm border border-[#0056B3]/20'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                Mais Vendidos
              </button>
              <button
                type="button"
                onClick={() => setAbaProdutos('lucrativos')}
                className={`py-1.5 px-2 rounded-lg font-semibold transition min-h-[36px] ${
                  abaProdutos === 'lucrativos'
                    ? 'bg-white text-[#0056B3] shadow-sm border border-[#0056B3]/20'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                Mais Lucrativos
              </button>
              <button
                type="button"
                onClick={() => setAbaProdutos('baixo')}
                className={`py-1.5 px-2 rounded-lg font-semibold transition min-h-[36px] ${
                  abaProdutos === 'baixo'
                    ? 'bg-white text-[#0056B3] shadow-sm border border-[#0056B3]/20'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                Estoque Baixo
              </button>
            </div>

            {produtosDestaque.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-center space-y-2">
                <p className="text-xs font-semibold text-[#1E293B]">
                  {abaProdutos === 'baixo'
                    ? 'Nenhum produto com estoque baixo.'
                    : 'Nenhuma venda registrada para montar o ranking.'}
                </p>
                <p className="text-[11px] text-[#64748B]">
                  {produtosAtivos.length === 0
                    ? 'Cadastre seus produtos para começar a acompanhar o desempenho.'
                    : 'Assim que as primeiras vendas forem finalizadas no PDV, o ranking aparecerá aqui.'}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate && onNavigate(produtosAtivos.length === 0 ? 'produtos' : 'pdv')
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0056B3] text-white text-xs font-bold hover:bg-[#004494] transition"
                >
                  {produtosAtivos.length === 0 ? 'Cadastrar produto' : 'Abrir PDV'}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#EDF2F7] text-xs">
                {produtosDestaque.map((item, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-[#F4F6F9] text-[#64748B] font-bold text-[11px] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-[#1E293B] truncate">{item.nome}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[#64748B] tabular-nums">{item.qtd}</span>
                      <strong className="font-bold text-[#1E293B] w-24 text-right tabular-nums">
                        {formatBRL(item.total)}
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Card: ATIVIDADES RECENTES (100% REAL) */}
        <div className="althus-card p-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[#0056B3]" />
                <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#1E293B]">
                  ATIVIDADES RECENTES
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('pdv')}
                className="text-xs font-semibold text-[#0056B3] hover:underline"
              >
                Abrir PDV
              </button>
            </div>

            {atividadesRecentes.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-center space-y-2">
                <p className="text-xs font-semibold text-[#1E293B]">
                  Nenhuma movimentação registrada ainda
                </p>
                <p className="text-[11px] text-[#64748B]">
                  Suas vendas realizadas e novos produtos cadastrados aparecerão automaticamente
                  nesta linha do tempo.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EDF2F7] text-xs">
                {atividadesRecentes.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          item.tipo === 'venda'
                            ? 'bg-[#D1FAE5] text-[#047857]'
                            : 'bg-[#DBEAFE] text-[#0056B3]'
                        }`}
                      >
                        {item.tipo === 'venda' ? (
                          <ShoppingCart className="w-4 h-4" strokeWidth={1.8} />
                        ) : (
                          <PlusSquare className="w-4 h-4" strokeWidth={1.8} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-[#1E293B]">{item.titulo}</div>
                        <div className="text-[11px] text-[#64748B] truncate">{item.detalhe}</div>
                      </div>
                    </div>
                    <span className="text-[11px] text-[#64748B] shrink-0 tabular-nums">
                      {formatarDataCurta(item.dataIso)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
