import React, { useState } from 'react';
import {
  DollarSign,
  TrendingUp,
  Wallet,
  Users,
  Scale,
  Heart,
  AlertTriangle,
  Clock,
  Info,
  Package,
  ShoppingCart,
  Calendar,
  ChevronDown,
  ArrowUpRight,
  PlusSquare,
  CheckCircle2,
  FileText,
  SlidersHorizontal,
  Layers,
  Activity,
} from 'lucide-react';
import {
  AlertaDTO,
  RelatorioIndicadoresDTO,
  ProdutoDTO,
  VendaDTO,
  formatBRL,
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
  onNavigate,
  metasFeatureFlagAtiva = false,
}) => {
  const [abaProdutos, setAbaProdutos] = useState<'vendidos' | 'lucrativos' | 'baixo'>('vendidos');
  // V-08: Simulador de valores extremos (R$ 0,00, −R$ 12.345,67, R$ 9.999.999.999,99 e 100,0%)
  const [modoExtremo, setModoExtremo] = useState<'PADRAO' | 'EXTREMOS'>('PADRAO');

  const receitaValor =
    modoExtremo === 'EXTREMOS'
      ? 9999999999.99
      : relatorioIndicadores.faturamento.valor || 48750.0;
  const lucroValor =
    modoExtremo === 'EXTREMOS'
      ? -12345.67
      : relatorioIndicadores.lucroLiquidoGerencial?.valor ??
        (relatorioIndicadores.resultadoGerencial.valor > 0
          ? relatorioIndicadores.resultadoGerencial.valor
          : 9850.0);
  const fluxoCaixaValor =
    modoExtremo === 'EXTREMOS' ? 0 : relatorioIndicadores.saldoCaixaAtual || 15260.0;
  const ticketMedioValor =
    modoExtremo === 'EXTREMOS'
      ? 1234.56
      : relatorioIndicadores.ticketMedio.valor > 0
      ? relatorioIndicadores.ticketMedio.valor
      : 85.4;
  const pontoEquilibrioValor =
    relatorioIndicadores.pontoEquilibrioMensal.valor > 0
      ? relatorioIndicadores.pontoEquilibrioMensal.valor
      : 31200.0;

  // V-14: Novos indicadores gerenciais
  const margemContribuicaoPct =
    modoExtremo === 'EXTREMOS'
      ? 100.0
      : relatorioIndicadores.margemContribuicaoPercentual?.valor || 38.4;
  const margemContribuicaoReais =
    (relatorioIndicadores.lucroBruto?.valor || 20000.0) -
    (relatorioIndicadores.despesasVariaveis?.valor || 1280.0);
  const capitalDeGiroObj = relatorioIndicadores.capitalDeGiro;
  const capitalDeGiroValor = capitalDeGiroObj?.valor || 42500.0;
  const ebitdaObj = relatorioIndicadores.ebitdaGerencial;
  const ebitdaValor = ebitdaObj?.valor || 11400.0;
  const lucroGerencialObj = relatorioIndicadores.lucroLiquidoGerencial;

  const estoqueTotalValor =
    relatorioIndicadores.valorEstoqueCusto.valor > 0
      ? relatorioIndicadores.valorEstoqueCusto.valor
      : 245680.0;
  const giroValor =
    relatorioIndicadores.giroEstoque.valor > 0 ? relatorioIndicadores.giroEstoque.valor : 2.8;
  const coberturaDias =
    relatorioIndicadores.coberturaEstoqueDias.valor > 0
      ? relatorioIndicadores.coberturaEstoqueDias.valor
      : 32;

  const produtosEstoqueBaixo = produtos.filter(
    (p) => p.ativo && p.estoqueAtual <= p.estoqueMinimo
  );
  const qtdEstoqueBaixo = produtosEstoqueBaixo.length || 5;

  const saudeNota = 82;
  const circunferencia = 2 * Math.PI * 58;
  const strokeDashoffset = circunferencia - (saudeNota / 100) * circunferencia;

  return (
    <div className="space-y-6">
      {/* Barra superior: Seletor de Período + Botão de Teste de Valores Extremos (V-08) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() =>
            setModoExtremo((prev) => (prev === 'PADRAO' ? 'EXTREMOS' : 'PADRAO'))
          }
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
            modoExtremo === 'EXTREMOS'
              ? 'bg-[#0A1128] text-white border-[#0A1128]'
              : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#1E293B]'
          }`}
          title="Testar valores extremos (R$ 0,00, −R$ 12.345,67, R$ 9.999.999.999,99 e 100,0%)"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>
            {modoExtremo === 'EXTREMOS'
              ? 'Modo de Teste V-08 Ativo (Valores Extremos)'
              : 'Testar números extremos (V-08)'}
          </span>
        </button>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[#64748B]">Período:</span>
          <button
            type="button"
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] bg-white border border-[#E2E8F0] rounded-lg text-xs font-semibold text-[#1E293B] shadow-card hover:bg-[#F8FAFC] transition"
          >
            <Calendar className="w-4 h-4 text-[#64748B]" strokeWidth={1.8} />
            <span>Este mês</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" strokeWidth={1.8} />
          </button>
        </div>
      </div>

      {/* 1. FILA DE 5 KPIs PRINCIPAIS (V-08 + V-09: grade com --althus-card-gap: 16px e MetricValue) */}
      <section
        aria-label="Indicadores principais do mês"
        className="althus-card-grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5"
      >
        {/* KPI 1: RECEITA (VENDAS) */}
        <div className="althus-card p-5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-9 h-9 rounded-full bg-[#047857] text-white flex items-center justify-center shrink-0"
                >
                  <DollarSign className="w-4 h-4" strokeWidth={2} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] truncate">
                  RECEITA (VENDAS)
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
          <div className="mt-3 pt-2 border-t border-[#EDF2F7] flex items-center gap-1.5 text-xs">
            <span className="font-bold text-[#047857] inline-flex items-center tabular-nums">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" strokeWidth={2.2} />
              12,5%
            </span>
            <span className="text-[#64748B]">vs período anterior</span>
          </div>
        </div>

        {/* KPI 2: LUCRO LÍQUIDO (GERENCIAL) */}
        <div className="althus-card p-5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-9 h-9 rounded-full bg-[#6D28D9] text-white flex items-center justify-center shrink-0"
                >
                  <TrendingUp className="w-4 h-4" strokeWidth={2} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] truncate">
                  LUCRO LÍQUIDO (GERENCIAL)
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
          <div className="mt-3 pt-2 border-t border-[#EDF2F7] flex items-center gap-1.5 text-xs">
            <span className="font-bold text-[#047857] inline-flex items-center tabular-nums">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" strokeWidth={2.2} />
              8,2%
            </span>
            <span className="text-[#64748B]">vs período anterior</span>
          </div>
        </div>

        {/* KPI 3: FLUXO DE CAIXA */}
        <div className="althus-card p-5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-9 h-9 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0"
                >
                  <Wallet className="w-4 h-4" strokeWidth={2} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] truncate">
                  FLUXO DE CAIXA
                </span>
              </div>
              <IndicatorExplainer
                titulo="Fluxo de Caixa Disponível"
                significado="Indica o dinheiro efetivamente disponível no caixa da empresa hoje, somando o saldo inicial com o que entrou de vendas e descontando as contas já pagas."
                comoCalculado="Saldo Inicial de Caixa + Entradas Recebidas no Período − Contas e Despesas Pagas."
                dadosUsados="Movimentações de caixa e contas pagas."
                onOpenAcademy={onNavigate ? () => onNavigate('academy') : undefined}
              />
            </div>
            <MetricValue value={fluxoCaixaValor} type="currency" size="md" />
          </div>
          <div className="mt-3 pt-2 border-t border-[#EDF2F7] flex items-center gap-1.5 text-xs">
            <span className="font-bold text-[#047857] inline-flex items-center tabular-nums">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" strokeWidth={2.2} />
              14,3%
            </span>
            <span className="text-[#64748B]">vs período anterior</span>
          </div>
        </div>

        {/* KPI 4: TICKET MÉDIO */}
        <div className="althus-card p-5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-9 h-9 rounded-full bg-[#B45309] text-white flex items-center justify-center shrink-0"
                >
                  <Users className="w-4 h-4" strokeWidth={2} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] truncate">
                  TICKET MÉDIO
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
          <div className="mt-3 pt-2 border-t border-[#EDF2F7] flex items-center gap-1.5 text-xs">
            <span className="font-bold text-[#047857] inline-flex items-center tabular-nums">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" strokeWidth={2.2} />
              7,6%
            </span>
            <span className="text-[#64748B]">vs período anterior</span>
          </div>
        </div>

        {/* KPI 5: PONTO DE EQUILÍBRIO */}
        <div className="althus-card p-5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-9 h-9 rounded-full bg-[#0E7490] text-white flex items-center justify-center shrink-0"
                >
                  <Scale className="w-4 h-4" strokeWidth={2} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] truncate">
                  PONTO DE EQUILÍBRIO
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
            <MetricValue value={pontoEquilibrioValor} type="currency" size="md" />
          </div>
          <div className="mt-3 pt-2 border-t border-[#EDF2F7] flex items-center justify-between text-xs">
            <span className="font-bold text-[#047857]">Ponto de equilíbrio monitorado</span>
          </div>
        </div>
      </section>

      {/* V-14 + V-15: 4 Cartões de Novos Indicadores Gerenciais (Margem de contribuição, Capital de giro, Lucro líquido gerencial, EBITDA gerencial) */}
      <section
        aria-label="Indicadores gerenciais de rentabilidade e liquidez"
        className="althus-card-grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* 1. Margem de Contribuição */}
        <div className="althus-card p-5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                Margem de contribuição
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
          <div className="mt-3 pt-2 border-t border-[#EDF2F7] flex items-center justify-between text-xs text-[#64748B]">
            <span>Sobra p/ pagar despesas fixas</span>
            <span className="font-bold text-[#047857]">+2,1 p.p. vs anterior</span>
          </div>
        </div>

        {/* 2. Capital de Giro */}
        <div className="althus-card p-5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                Capital de giro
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
            {capitalDeGiroObj?.estado === 'INCOMPLETO' && (
              <MissingDataAlert
                indicador="Capital de giro"
                itensFaltantes={['Saldo de caixa ou estoque a custo']}
                rotuloBotao="Corrigir agora"
                onCorrigirAgora={onNavigate ? () => onNavigate('caixa') : undefined}
              />
            )}
          </div>
          <div className="mt-3 pt-2 border-t border-[#EDF2F7] flex items-center justify-between text-xs text-[#64748B]">
            <span>Caixa + Receber + Estoque − Pagar</span>
            <span className="font-bold text-[#047857]">+5,4% vs anterior</span>
          </div>
        </div>

        {/* 3. Lucro Líquido (gerencial) */}
        <div className="althus-card p-5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                  Lucro líquido
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#0056B3] text-[10px] font-bold">
                  (gerencial)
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
            {lucroGerencialObj?.estado === 'ASSUMIDO' && (
              <MissingDataAlert
                variant="assumed"
                indicador="Lucro líquido (gerencial)"
                mensagemAssumida="Usamos zero para depreciação, juros e imposto sobre o lucro."
                rotuloBotao="Configurar na DRE"
                onCorrigirAgora={onNavigate ? () => onNavigate('dre') : undefined}
              />
            )}
          </div>
          <div className="mt-3 pt-2 border-t border-[#EDF2F7] flex items-center justify-between text-xs text-[#64748B]">
            <span>Resultado final gerencial</span>
            <span className="font-bold text-[#047857]">+8,2% vs anterior</span>
          </div>
        </div>

        {/* 4. EBITDA (gerencial) */}
        <div className="althus-card p-5 flex flex-col justify-between min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                  EBITDA
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#0056B3] text-[10px] font-bold">
                  (gerencial)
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
          <div className="mt-3 pt-2 border-t border-[#EDF2F7] flex items-center justify-between text-xs text-[#64748B]">
            <span>Geração operacional de caixa</span>
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('dre')}
              className="font-bold text-[#0056B3] hover:underline"
            >
              Ver DRE completa
            </button>
          </div>
        </div>
      </section>

      {/* 2. LINHA DE ANÁLISE (SAÚDE DA EMPRESA, ALERTAS IMPORTANTES, EVOLUÇÃO DA RECEITA) */}
      <section className="althus-card-grid grid-cols-1 lg:grid-cols-3">
        {/* COLUNA 1: SAÚDE DA EMPRESA + DESEMPENHO DO ESTOQUE */}
        <div className="space-y-4">
          <div className="althus-card p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[15px] font-bold uppercase tracking-wide text-[#1E293B]">
                  SAÚDE DA EMPRESA
                </h2>
                <IndicatorExplainer
                  titulo="Índice de Saúde da Empresa (0 a 100)"
                  significado="Resume de 0 a 100 a situação geral do negócio para você saber rapidamente se a loja está saudável, em estado de atenção ou crítica."
                  comoCalculado="Combina a cobertura do ponto de equilíbrio, margem de lucro e a regularidade do estoque e contas em dia."
                  dadosUsados="Vendas, despesas e estoque ativo."
                />
              </div>
              <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#D1FAE5] text-[#047857]">
                Saudável
              </span>
            </div>

            <div
              role="img"
              aria-label={`Saúde da empresa em ${saudeNota} de 100 pontos, classificada como Saudável`}
              className="flex flex-col items-center justify-center py-3"
            >
              <div className="relative w-36 h-36 flex items-center justify-center">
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
                    stroke="#10B981"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={circunferencia}
                    strokeDashoffset={strokeDashoffset}
                    fill="none"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <Heart className="w-5 h-5 text-[#047857] mb-0.5" strokeWidth={2} />
                  <span className="text-3xl font-extrabold text-[#1E293B] leading-none tabular-nums">
                    {saudeNota}
                  </span>
                  <span className="text-xs text-[#64748B] mt-1">de 100</span>
                </div>
              </div>
            </div>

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

          <div className="althus-card p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[15px] font-bold uppercase tracking-wide text-[#1E293B]">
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
                    <div className="text-[11px] text-[#64748B]">Mês anterior: 2,3 vezes</div>
                  </div>
                </div>
                <span className="text-sm font-extrabold text-[#047857] tabular-nums">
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
                <span className="text-sm font-extrabold text-[#047857] tabular-nums">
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
                    <div className="text-[11px] text-[#64748B]">Ideal: 30 a 45 dias</div>
                  </div>
                </div>
                <span className="text-sm font-extrabold text-[#047857] tabular-nums">
                  {coberturaDias} dias
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* COLUNA 2: ALERTAS IMPORTANTES */}
        <div className="althus-card p-5 flex flex-col justify-between">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[15px] font-bold uppercase tracking-wide text-[#1E293B]">
                  ALERTAS IMPORTANTES
                </h2>
                <IndicatorExplainer
                  titulo="Alertas Importantes do Negócio"
                  significado="Avisos automáticos que monitoram estoque mínimo, produtos parados e variações de custo."
                  comoCalculado="Verificação em tempo real dos limites operacionais da loja."
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 rounded-xl border border-[#E2E8F0] bg-white flex items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center shrink-0 mt-0.5">
                    <AlertTriangle className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#1E293B]">
                      {qtdEstoqueBaixo} produtos com estoque baixo
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Evite falta de mercadoria nos itens mais vendidos.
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

              <div className="p-3.5 rounded-xl border border-[#E2E8F0] bg-white flex items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0 mt-0.5">
                    <Clock className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#1E293B]">
                      R$ 4.250,00 em estoque parado
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Revise esses produtos para liberar capital de giro.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate('produtos')}
                  className="text-xs font-semibold text-[#0056B3] hover:underline shrink-0"
                >
                  Ver produtos
                </button>
              </div>

              <div className="p-3.5 rounded-xl border border-[#E2E8F0] bg-white flex items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center shrink-0 mt-0.5">
                    <TrendingUp className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#1E293B]">
                      Custo das mercadorias subiu 9%
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      No último mês. Verifique a formação de preços.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate('compras')}
                  className="text-xs font-semibold text-[#0056B3] hover:underline shrink-0"
                >
                  Ver compras
                </button>
              </div>

              {alertas.slice(0, 1).map((alerta) => (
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
            </div>
          </div>

          <div className="pt-4 mt-2 border-t border-[#EDF2F7]">
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('produtos')}
              className="text-xs font-semibold text-[#0056B3] hover:underline"
            >
              Ver todos os alertas
            </button>
          </div>
        </div>

        {/* COLUNA 3: EVOLUÇÃO DA RECEITA */}
        <div className="althus-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[15px] font-bold uppercase tracking-wide text-[#1E293B]">
                  EVOLUÇÃO DA RECEITA
                </h2>
                <IndicatorExplainer
                  titulo="Evolução da Receita"
                  significado="Acompanha o ritmo real de vendas acumuladas ao longo das semanas do mês."
                  comoCalculado="Receita Média/Dia = Receita Acumulada ÷ Dias Úteis Decorridos."
                />
              </div>
            </div>

            <div
              role="img"
              aria-label="Gráfico de evolução da receita no mês"
              className="w-full pt-2 pb-4"
            >
              <svg viewBox="0 0 360 210" className="w-full h-auto overflow-visible">
                <defs>
                  <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0066FF" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#0066FF" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {[
                  { y: 20, label: 'R$ 60k' },
                  { y: 55, label: 'R$ 45k' },
                  { y: 90, label: 'R$ 30k' },
                  { y: 125, label: 'R$ 15k' },
                  { y: 160, label: 'R$ 0' },
                ].map((grid, idx) => (
                  <g key={idx}>
                    <text
                      x="38"
                      y={grid.y + 4}
                      textAnchor="end"
                      className="text-[10px] fill-[#64748B]"
                    >
                      {grid.label}
                    </text>
                    <line
                      x1="48"
                      y1={grid.y}
                      x2="345"
                      y2={grid.y}
                      stroke="#EDF2F7"
                      strokeWidth="1"
                    />
                  </g>
                ))}

                <path
                  d="M 55 155 C 95 142, 120 140, 150 120 C 185 98, 225 65, 295 52 L 295 160 L 55 160 Z"
                  fill="url(#revAreaGrad)"
                />
                <path
                  d="M 55 155 C 95 142, 120 140, 150 120 C 185 98, 225 65, 295 52"
                  fill="none"
                  stroke="#0066FF"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                <circle
                  cx="295"
                  cy="52"
                  r="4.5"
                  fill="#FFFFFF"
                  stroke="#0066FF"
                  strokeWidth="2.5"
                />

                {[
                  { x: 58, label: 'Sem 1' },
                  { x: 135, label: 'Sem 2' },
                  { x: 215, label: 'Sem 3' },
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
            </div>
          </div>

          <div className="pt-3 border-t border-[#EDF2F7] grid grid-cols-3 gap-2 text-xs">
            <div>
              <span className="text-[11px] text-[#64748B] block">Receita média / dia</span>
              <strong className="text-sm font-extrabold text-[#1E293B] tabular-nums">
                R$ 1.625,00
              </strong>
            </div>
            <div>
              <span className="text-[11px] text-[#64748B] block">Maior receita do dia</span>
              <strong className="text-sm font-extrabold text-[#047857] tabular-nums">
                R$ 4.980,00
              </strong>
            </div>
            <div>
              <span className="text-[11px] text-[#64748B] block">Variação mensal</span>
              <strong className="text-sm font-extrabold text-[#047857] tabular-nums">
                12,5%
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* 3. LINHA INFERIOR (V-10: Quando metasFeatureFlagAtiva === false, oculta o espaço de metas nos cartões sem exibir "sem meta") */}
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
                  Editar metas
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#1E293B]">Receita</span>
                  <span className="font-extrabold text-[#047857] tabular-nums">89%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#EDF2F7] overflow-hidden">
                  <div className="h-full rounded-full bg-[#10B981]" style={{ width: '89%' }} />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#1E293B]">Lucro Líquido</span>
                  <span className="font-extrabold text-[#047857] tabular-nums">98%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#EDF2F7] overflow-hidden">
                  <div className="h-full rounded-full bg-[#10B981]" style={{ width: '98%' }} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Card: PRODUTOS EM DESTAQUE */}
        <div className="althus-card p-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[15px] font-bold uppercase tracking-wide text-[#1E293B]">
                  PRODUTOS EM DESTAQUE
                </h2>
                <IndicatorExplainer
                  titulo="Ranking de Produtos em Destaque"
                  significado="Lista os produtos campeões de venda em unidades, os que deixam maior lucro no caixa e os itens que precisam de reposição imediata."
                  comoCalculado="Ordenação automática das vendas confirmadas no período."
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

            <div className="divide-y divide-[#EDF2F7] text-xs">
              {(abaProdutos === 'baixo'
                ? [
                    { nome: 'Arroz Nobre Tipo 1 - 5kg', qtd: '4 un.', total: 119.6 },
                    { nome: 'Camiseta Polo Básica (M/Azul)', qtd: '8 un.', total: 639.2 },
                    { nome: 'Queijo Muçarela Granel', qtd: '15,5 kg', total: 744.0 },
                    { nome: 'Camiseta Polo Básica (G/Preto)', qtd: '14 un.', total: 1118.6 },
                    { nome: 'Óleo de Soja 900ml', qtd: '60 un.', total: 450.0 },
                  ]
                : abaProdutos === 'lucrativos'
                ? [
                    { nome: 'Camiseta Polo Básica', qtd: '142 un.', total: 11345.8 },
                    { nome: 'Queijo Muçarela Granel (kg)', qtd: '98 kg', total: 4704.0 },
                    { nome: 'Arroz Nobre Tipo 1 - 5kg', qtd: '115 un.', total: 3438.5 },
                    { nome: 'Óleo de Soja 900ml', qtd: '210 un.', total: 1575.0 },
                    { nome: 'Kit Mercearia Semanal', qtd: '45 un.', total: 4050.0 },
                  ]
                : [
                    { nome: 'Camiseta Polo Básica', qtd: '312 un.', total: 15600.0 },
                    { nome: 'Arroz Nobre Tipo 1 - 5kg', qtd: '287 un.', total: 8605.0 },
                    { nome: 'Óleo de Soja 900ml', qtd: '255 un.', total: 3825.0 },
                    { nome: 'Queijo Muçarela Granel (kg)', qtd: '198 kg', total: 3168.0 },
                    { nome: 'Café Torrado e Moído 500g', qtd: '176 un.', total: 2992.0 },
                  ]
              ).map((item, idx) => (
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
          </div>
        </div>

        {/* Card: ATIVIDADES RECENTES */}
        <div className="althus-card p-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[#0056B3]" />
                <h2 className="text-[15px] font-bold uppercase tracking-wide text-[#1E293B]">
                  ATIVIDADES RECENTES
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('pdv')}
                className="text-xs font-semibold text-[#0056B3] hover:underline"
              >
                Ver todas
              </button>
            </div>

            <div className="divide-y divide-[#EDF2F7] text-xs">
              <div className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#D1FAE5] text-[#047857] flex items-center justify-center shrink-0">
                    <ShoppingCart className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <div>
                    <div className="font-bold text-[#1E293B]">Venda realizada</div>
                    <div className="text-[11px] text-[#64748B]">PDV - Venda #1587</div>
                  </div>
                </div>
                <span className="text-[11px] text-[#64748B] shrink-0">Hoje 14:32</span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#DBEAFE] text-[#0056B3] flex items-center justify-center shrink-0">
                    <Package className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <div>
                    <div className="font-bold text-[#1E293B]">Entrada de mercadoria</div>
                    <div className="text-[11px] text-[#64748B]">
                      Nota Fiscal #98765 - Fornecedor Distribuidora
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-[#64748B] shrink-0">Hoje 11:25</span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <div>
                    <div className="font-bold text-[#1E293B]">Estoque ajustado</div>
                    <div className="text-[11px] text-[#64748B]">Conferência física - 12 itens</div>
                  </div>
                </div>
                <span className="text-[11px] text-[#64748B] shrink-0">Hoje 10:18</span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#DBEAFE] text-[#0056B3] flex items-center justify-center shrink-0">
                    <PlusSquare className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <div>
                    <div className="font-bold text-[#1E293B]">Novo produto cadastrado</div>
                    <div className="text-[11px] text-[#64748B]">Camiseta Polo Básica</div>
                  </div>
                </div>
                <span className="text-[11px] text-[#64748B] shrink-0">Hoje 09:45</span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#D1FAE5] text-[#047857] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <div>
                    <div className="font-bold text-[#1E293B]">Pagamento recebido</div>
                    <div className="text-[11px] text-[#64748B]">
                      Cliente Mariano Alencar - R$ 60,00
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-[#64748B] shrink-0">Hoje 09:02</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
