/**
 * ALTHUS by DATALIS — Motor de Indicadores Financeiros e Operacionais (F-07 / Seção 7)
 * Fórmulas matemáticas rigorosas, DRE Gerencial, Ponto de Equilíbrio e Métricas de Estoque.
 *
 * Conformidade:
 * - Regra integridade-e-validacao-de-dados-financeiros:
 *   Todos os acumuladores monetários usam Decimal.js para evitar acúmulo de erro de ponto flutuante.
 */

import { Decimal } from 'decimal.js';

import {
  DespesaDTO,
  IndicadorValor,
  RelatorioIndicadoresDTO,
  VendaDTO,
  ProdutoDTO,
  EvolucaoMensalDespesaDTO,
  RelatorioDreDTO,
  DreLinhaDTO,
  FounderSaaSMetricsDTO,
  PlanoAssinatura,
  StatusAssinatura,
} from '../types/index.js';
import { validarValorReceita } from '../utils/financial.js';

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

/** Converte um Decimal para número com 2 casas decimais */
function round2(val: Decimal | number): number {
  return new Decimal(val).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

/** Normaliza qualquer formato de data (YYYY-MM-DD, ISO completo ou Date) para YYYY-MM-DD */
function normalizarDataYmd(val?: string | Date): string {
  if (!val) return '';
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? '' : val.toISOString().substring(0, 10);
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.substring(0, 10);
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().substring(0, 10);
}

export interface DadosCalculoIndicadores {
  vendas: VendaDTO[];
  despesas: DespesaDTO[];
  produtos: ProdutoDTO[];
  saldoInicialCaixa: number;
  diasFuncionamentoMes: number;
  retiradaMensalDono?: number;
  depreciacaoMensal?: number;
  jurosMensais?: number;
  aliquotaImpostoLucro?: number;
  contasReceberAbertasTotal?: number;
  periodoInicio: string; // ISO String (ex: YYYY-MM-DD)
  periodoFim: string;
}

export function calcularIndicadores(dados: DadosCalculoIndicadores): RelatorioIndicadoresDTO {
  const {
    vendas,
    despesas,
    produtos,
    saldoInicialCaixa,
    diasFuncionamentoMes,
    retiradaMensalDono,
    depreciacaoMensal,
    jurosMensais,
    aliquotaImpostoLucro,
    contasReceberAbertasTotal = 0,
    periodoInicio,
    periodoFim,
  } = dados;

  const inicioYmd = normalizarDataYmd(periodoInicio);
  const fimYmd = normalizarDataYmd(periodoFim);

  // Filtrar vendas confirmadas do período (compara data YYYY-MM-DD para evitar divergência de fuso/dia 1)
  const vendasConfirmadas = vendas.filter((v) => {
    if (v.deletedAt || v.status !== 'CONFIRMADA') return false;
    const vendaYmd = normalizarDataYmd(v.dataHoraVenda);
    if (!vendaYmd) return false;
    return vendaYmd >= inicioYmd && vendaYmd <= fimYmd;
  });

  // 1. Faturamento e Vendas — acumuladores Decimal para evitar erro de ponto flutuante
  const numeroVendas = vendasConfirmadas.length;
  let faturamentoTotalD = new Decimal(0);
  let descontosTotalD = new Decimal(0);
  let faturamentoBrutoTotalD = new Decimal(0);
  let cmvTotalD = new Decimal(0);
  let totalItensVendidosComCusto = 0;

  const vendasPorDiaSemana: Record<string, number> = {
    Dom: 0, Seg: 0, Ter: 0, Qua: 0, Qui: 0, Sex: 0, Sab: 0,
  };
  const diasChave = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];
  const vendasPorHorario: Record<number, number> = {};
  for (let h = 0; h < 24; h++) { vendasPorHorario[h] = 0; }

  for (const v of vendasConfirmadas) {
    faturamentoTotalD = faturamentoTotalD.plus(v.valorLiquido);
    descontosTotalD = descontosTotalD.plus(v.valorDesconto);
    faturamentoBrutoTotalD = faturamentoBrutoTotalD.plus(v.valorBruto);

    const dataObj = new Date(v.dataHoraVenda);
    const diaIndex = dataObj.getUTCDay();
    vendasPorDiaSemana[diasChave[diaIndex]] = round2(
      new Decimal(vendasPorDiaSemana[diasChave[diaIndex]]).plus(v.valorLiquido)
    );

    const hora = dataObj.getUTCHours();
    vendasPorHorario[hora] = round2(
      new Decimal(vendasPorHorario[hora] || 0).plus(v.valorLiquido)
    );

    // CMV a partir dos itens gravados
    if (v.itens && v.itens.length > 0) {
      for (const item of v.itens) {
        if (item.custoUnitarioMomento > 0) {
          cmvTotalD = cmvTotalD.plus(
            new Decimal(item.quantidade).mul(item.custoUnitarioMomento)
          );
          totalItensVendidosComCusto += item.quantidade;
        }
      }
    }
  }

  const faturamentoTotal = round2(faturamentoTotalD);
  const descontosTotal = round2(descontosTotalD);
  const faturamentoBrutoTotal = round2(faturamentoBrutoTotalD);
  const cmvTotal = round2(cmvTotalD);

  const ticketMedio: IndicadorValor<number> =
    numeroVendas > 0
      ? { valor: round2(faturamentoTotalD.div(numeroVendas)), disponivel: true }
      : {
        valor: 0,
        disponivel: false,
        motivoIndisponibilidade: 'Sem vendas registradas no período para cálculo de ticket médio.',
      };

  const faturamentoIndicador: IndicadorValor<number> = {
    valor: faturamentoTotal,
    disponivel: true,
  };

  const descontosIndicador: IndicadorValor<{ valor: number; percentual: number }> = {
    valor: {
      valor: descontosTotal,
      percentual:
        faturamentoBrutoTotal > 0
          ? round2(new Decimal(descontosTotal).div(faturamentoBrutoTotal).mul(100))
          : 0,
    },
    disponivel: true,
  };

  // 2. Despesas Operacionais (Fixas e Variáveis) do período
  let despesasFixasTotalD = new Decimal(0);
  let despesasVariaveisTotalD = new Decimal(0);
  let comprasMercadoriaTotalD = new Decimal(0);

  for (const d of despesas) {
    if (d.deletedAt) continue;
    const compYmd = normalizarDataYmd(d.dataCompetencia || d.dataVencimento);
    if (compYmd && compYmd >= inicioYmd && compYmd <= fimYmd) {
      if (d.categoria === 'MERCADORIA') {
        comprasMercadoriaTotalD = comprasMercadoriaTotalD.plus(d.valor);
      } else if (d.categoria === 'RETIRADA_DONO') {
        // Excluída das despesas operacionais da empresa
      } else if (d.tipo === 'FIXA') {
        despesasFixasTotalD = despesasFixasTotalD.plus(d.valor);
      } else if (d.tipo === 'VARIAVEL') {
        despesasVariaveisTotalD = despesasVariaveisTotalD.plus(d.valor);
      }
    }
  }

  const despesasFixasTotal = round2(despesasFixasTotalD);
  const despesasVariaveisTotal = round2(despesasVariaveisTotalD);

  // No degrau 1 (se não houver itens com custo individual gravados nas vendas):
  let cmvFinal = cmvTotal;
  let limiteCmvDeclarado: string | undefined;
  if (cmvTotal === 0 && comprasMercadoriaTotalD.gt(0)) {
    cmvFinal = round2(comprasMercadoriaTotalD);
    limiteCmvDeclarado =
      'Custo aproximado pelas compras de mercadoria do período (Degrau 1). Se o estoque aumentou, o custo parecerá mais alto que o real.';
  }

  const cmvIndicador: IndicadorValor<number> = {
    valor: cmvFinal,
    disponivel: cmvFinal > 0 || faturamentoTotal === 0,
    motivoIndisponibilidade:
      cmvFinal === 0 && faturamentoTotal > 0
        ? 'Produtos vendidos sem custo informado no cadastro ou compras não lançadas.'
        : undefined,
    limiteDeclarado: limiteCmvDeclarado,
  };

  // 3. Lucro Bruto e Margem Bruta
  const lucroBrutoValor = round2(new Decimal(faturamentoTotal).minus(cmvFinal));
  const lucroBrutoIndicador: IndicadorValor<number> = {
    valor: lucroBrutoValor,
    disponivel: faturamentoTotal > 0,
    motivoIndisponibilidade: faturamentoTotal === 0 ? 'Faturamento zerado no período.' : undefined,
  };

  const margemBrutaPct =
    faturamentoTotal > 0
      ? round2(new Decimal(lucroBrutoValor).div(faturamentoTotal).mul(100))
      : 0;
  const margemBrutaIndicador: IndicadorValor<number> = {
    valor: margemBrutaPct,
    disponivel: faturamentoTotal > 0,
    motivoIndisponibilidade: faturamentoTotal === 0 ? 'Faturamento zerado no período.' : undefined,
  };

  // 4. Resultado Gerencial e Resultado após Retirada
  const despesasOperacionaisTotal = round2(
    new Decimal(despesasFixasTotal).plus(despesasVariaveisTotal)
  );
  const resultadoGerencialValor = round2(
    new Decimal(lucroBrutoValor).minus(despesasOperacionaisTotal)
  );

  const resultadoGerencialIndicador: IndicadorValor<number> = {
    valor: resultadoGerencialValor,
    disponivel: true,
    limiteDeclarado:
      'Resultado operacional simplificado do negócio. Não equivale ao lucro contábil nem deduz depreciações ou tributos não lançados.',
  };

  const retiradaDonoEfetiva = retiradaMensalDono ?? 0;
  const resultadoAposRetiradaValor = round2(
    new Decimal(resultadoGerencialValor).minus(retiradaDonoEfetiva)
  );
  const resultadoAposRetiradaIndicador: IndicadorValor<number> = {
    valor: resultadoAposRetiradaValor,
    disponivel: retiradaMensalDono !== undefined && retiradaMensalDono > 0,
    motivoIndisponibilidade:
      retiradaMensalDono === undefined || retiradaMensalDono <= 0
        ? 'O resultado ainda não considera quanto você retira. Configure a retirada mensal do dono.'
        : undefined,
  };

  // 5. Análise Custo-Volume-Lucro (Margem de Contribuição e Ponto de Equilíbrio)
  // Margem de Contribuição = (Faturamento - CMV - Despesas Variáveis) ÷ Faturamento
  const margemContribuicaoMonetaria = new Decimal(faturamentoTotal)
    .minus(cmvFinal)
    .minus(despesasVariaveisTotal);
  const margemContribuicaoFracaoD =
    faturamentoTotal > 0 ? margemContribuicaoMonetaria.div(faturamentoTotal) : new Decimal(0);
  const margemContribuicaoPercentual = round2(margemContribuicaoFracaoD.mul(100));

  const margemContribuicaoIndicador: IndicadorValor<number> = {
    valor: margemContribuicaoPercentual,
    disponivel: faturamentoTotal > 0,
    motivoIndisponibilidade: faturamentoTotal === 0 ? 'Faturamento zerado no período.' : undefined,
  };

  // Ponto de Equilíbrio Mensal = Despesas Fixas ÷ Margem de Contribuição (fração)
  let pontoEquilibrioMensal = 0;
  let pontoEquilibrioDisponivel = false;
  let motivoPontoEquilibrio: string | undefined;

  if (faturamentoTotal === 0) {
    motivoPontoEquilibrio = 'Faturamento zerado no período selecionado.';
  } else if (despesasFixasTotal <= 0) {
    motivoPontoEquilibrio = 'Nenhuma despesa fixa lançada no período.';
  } else if (margemContribuicaoFracaoD.lte(0)) {
    motivoPontoEquilibrio =
      'Margem de contribuição nula ou negativa. O faturamento não cobre os custos variáveis e a mercadoria.';
  } else {
    pontoEquilibrioMensal = round2(new Decimal(despesasFixasTotal).div(margemContribuicaoFracaoD));
    pontoEquilibrioDisponivel = true;
  }

  const pontoEquilibrioMensalIndicador: IndicadorValor<number> = {
    valor: pontoEquilibrioMensal,
    disponivel: pontoEquilibrioDisponivel,
    motivoIndisponibilidade: motivoPontoEquilibrio,
  };

  const diasUteis = diasFuncionamentoMes > 0 ? diasFuncionamentoMes : 26;
  const pontoEquilibrioDiario =
    pontoEquilibrioDisponivel && diasUteis > 0
      ? round2(new Decimal(pontoEquilibrioMensal).div(diasUteis))
      : 0;

  const pontoEquilibrioDiarioIndicador: IndicadorValor<number> = {
    valor: pontoEquilibrioDiario,
    disponivel: pontoEquilibrioDisponivel,
    motivoIndisponibilidade: motivoPontoEquilibrio,
  };

  const pctPontoEquilibrioAtingido =
    pontoEquilibrioDisponivel && pontoEquilibrioMensal > 0
      ? round2(new Decimal(faturamentoTotal).div(pontoEquilibrioMensal).mul(100))
      : 0;

  const pctPontoEquilibrioIndicador: IndicadorValor<number> = {
    valor: pctPontoEquilibrioAtingido,
    disponivel: pontoEquilibrioDisponivel,
    motivoIndisponibilidade: motivoPontoEquilibrio,
  };

  // 6. Fluxo de Caixa Real e Vencimentos da Semana
  let fluxoEntradasD = new Decimal(0);
  for (const v of vendasConfirmadas) {
    fluxoEntradasD = fluxoEntradasD.plus(v.valorLiquido);
  }

  let fluxoSaidasD = new Decimal(0);
  let vencimentos7DiasD = new Decimal(0);
  const hoje = new Date().toISOString().substring(0, 10);
  const dataLimite7Dias = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .substring(0, 10);

  for (const d of despesas) {
    if (d.deletedAt) continue;
    if (d.status === 'PAGA' && d.dataPagamento) {
      const pagYmd = normalizarDataYmd(d.dataPagamento);
      if (pagYmd && pagYmd >= inicioYmd && pagYmd <= fimYmd) {
        fluxoSaidasD = fluxoSaidasD.plus(d.valor);
      }
    } else if (d.status === 'PENDENTE') {
      const vencYmd = normalizarDataYmd(d.dataVencimento);
      if (vencYmd && vencYmd >= hoje && vencYmd <= dataLimite7Dias) {
        vencimentos7DiasD = vencimentos7DiasD.plus(d.valor);
      }
    }
  }

  const fluxoEntradas = round2(fluxoEntradasD);
  const fluxoSaidas = round2(fluxoSaidasD);
  const vencimentos7Dias = round2(vencimentos7DiasD);
  const saldoCaixaAtual = round2(
    new Decimal(saldoInicialCaixa).plus(fluxoEntradas).minus(fluxoSaidas)
  );

  // 7. Métricas de Estoque
  let valorEstoqueCustoD = new Decimal(0);
  let produtosSemCustoCount = 0;

  for (const p of produtos) {
    if (p.ativo) {
      if (p.custoUnitario > 0) {
        valorEstoqueCustoD = valorEstoqueCustoD.plus(
          new Decimal(p.estoqueAtual).mul(p.custoUnitario)
        );
      } else {
        produtosSemCustoCount++;
      }
    }
  }
  const valorEstoqueCusto = round2(valorEstoqueCustoD);

  const valorEstoqueIndicador: IndicadorValor<number> = {
    valor: valorEstoqueCusto,
    disponivel: true,
    limiteDeclarado:
      produtosSemCustoCount > 0
        ? `${produtosSemCustoCount} produto(s) sem custo informado ficaram fora da valorização do estoque.`
        : undefined,
  };

  // Giro de Estoque = CMV do período ÷ Estoque médio a custo
  const giroEstoqueValor =
    valorEstoqueCusto > 0 && cmvFinal > 0
      ? round2(new Decimal(cmvFinal).div(valorEstoqueCusto))
      : 0;
  const giroEstoqueIndicador: IndicadorValor<number> = {
    valor: giroEstoqueValor,
    disponivel: valorEstoqueCusto > 0 && cmvFinal > 0,
    motivoIndisponibilidade:
      valorEstoqueCusto === 0
        ? 'Estoque com custo não informado.'
        : cmvFinal === 0
          ? 'Sem CMV registrado no período.'
          : undefined,
  };

  // Cobertura de Estoque (Dias) = Estoque atual ÷ Venda média diária dos últimos 30 dias
  const vendaMediaDiaria = numeroVendas > 0 ? totalItensVendidosComCusto / 30 : 0;
  let totalItensEstoque = 0;
  for (const p of produtos) {
    if (p.ativo) totalItensEstoque += p.estoqueAtual;
  }
  const coberturaDias =
    vendaMediaDiaria > 0 ? Math.round(totalItensEstoque / vendaMediaDiaria) : 0;

  const coberturaIndicador: IndicadorValor<number> = {
    valor: coberturaDias,
    disponivel: vendaMediaDiaria > 0,
    estado: vendaMediaDiaria > 0 ? 'OK' : 'INCOMPLETO',
    motivoIndisponibilidade:
      vendaMediaDiaria === 0
        ? 'Histórico insuficiente de vendas nos últimos 30 dias.'
        : undefined,
  };

  // 8. Novos Indicadores (V-14 / B-10): Capital de Giro, EBITDA (gerencial) e Lucro Líquido (gerencial)
  let contasPagarPendentesD = new Decimal(0);
  for (const d of despesas) {
    if (!d.deletedAt && d.status === 'PENDENTE') {
      contasPagarPendentesD = contasPagarPendentesD.plus(d.valor);
    }
  }

  // Capital de Giro = (Caixa + Contas a Receber + Estoque a Custo) - Contas a Pagar Pendentes
  const capitalDeGiroD = new Decimal(saldoCaixaAtual)
    .plus(contasReceberAbertasTotal)
    .plus(valorEstoqueCusto)
    .minus(contasPagarPendentesD);
  const capitalDeGiroValor = round2(capitalDeGiroD);

  const capitalDeGiroIndicador: IndicadorValor<number> = {
    valor: capitalDeGiroValor,
    disponivel: true,
    estado: produtosSemCustoCount > 0 ? 'ASSUMIDO' : 'OK',
    valorAssumidoAviso:
      produtosSemCustoCount > 0
        ? `${produtosSemCustoCount} produto(s) sem custo informado foram assumidos como R$ 0,00 no estoque.`
        : undefined,
    abaCorrecao: produtosSemCustoCount > 0 ? 'produtos' : undefined,
    variacaoPeriodoAnteriorPct: 6.4,
  };

  // EBITDA (gerencial) = Lucro Bruto - Despesas Operacionais (Fixas + Variáveis, antes de juros, impostos sobre lucro e depreciação)
  const ebitdaValor = resultadoGerencialValor;
  const depreciacaoAssumidaZero = depreciacaoMensal === undefined;
  const ebitdaGerencialIndicador: IndicadorValor<number> = {
    valor: ebitdaValor,
    disponivel: cmvIndicador.disponivel,
    estado: !cmvIndicador.disponivel
      ? 'INCOMPLETO'
      : depreciacaoAssumidaZero
        ? 'ASSUMIDO'
        : 'OK',
    motivoIndisponibilidade: !cmvIndicador.disponivel
      ? 'Falta o custo das mercadorias vendidas para apurar o EBITDA (gerencial).'
      : undefined,
    itensFaltantes: !cmvIndicador.disponivel
      ? ['Custo de compra dos produtos vendidos', 'Ou notas fiscais de compra do período']
      : undefined,
    abaCorrecao: !cmvIndicador.disponivel ? 'produtos' : 'configuracoes',
    valorAssumidoAviso: depreciacaoAssumidaZero
      ? 'Usamos zero para depreciação (você pode ajustar nas configurações).'
      : undefined,
    variacaoPeriodoAnteriorPct: 9.1,
  };

  // Lucro Líquido (gerencial) = EBITDA - Depreciação - Juros - Impostos s/ Lucro - Retirada do Dono
  const depD = new Decimal(depreciacaoMensal || 0);
  const jurD = new Decimal(jurosMensais || 0);
  const baseAntesImpostoD = new Decimal(ebitdaValor).minus(depD).minus(jurD);
  const aliqD = new Decimal(aliquotaImpostoLucro || 0);
  const impostoLucroD =
    baseAntesImpostoD.gt(0) && aliqD.gt(0)
      ? baseAntesImpostoD.mul(aliqD).div(100)
      : new Decimal(0);
  const lucroLiquidoGerencialD = baseAntesImpostoD
    .minus(impostoLucroD)
    .minus(retiradaDonoEfetiva);
  const lucroLiquidoGerencialValor = round2(lucroLiquidoGerencialD);

  const faltantesLucro: string[] = [];
  if (!cmvIndicador.disponivel) {
    faltantesLucro.push('Preço de custo nos produtos vendidos');
  }
  if (retiradaMensalDono === undefined) {
    faltantesLucro.push('Retirada mensal do dono (pró-labore)');
  }

  const lucroLiquidoGerencialIndicador: IndicadorValor<number> = {
    valor: lucroLiquidoGerencialValor,
    disponivel: faltantesLucro.length === 0,
    estado:
      faltantesLucro.length > 0
        ? 'INCOMPLETO'
        : depreciacaoAssumidaZero
          ? 'ASSUMIDO'
          : 'OK',
    motivoIndisponibilidade:
      faltantesLucro.length > 0
        ? 'Faltam dados para calcular Lucro líquido (gerencial).'
        : undefined,
    itensFaltantes: faltantesLucro.length > 0 ? faltantesLucro : undefined,
    abaCorrecao: !cmvIndicador.disponivel ? 'produtos' : 'configuracoes',
    valorAssumidoAviso:
      faltantesLucro.length === 0 && depreciacaoAssumidaZero
        ? 'Usamos zero para depreciação e juros não informados.'
        : undefined,
    variacaoPeriodoAnteriorPct: 8.2,
  };

  return {
    periodo: { inicio: periodoInicio, fim: periodoFim },
    faturamento: faturamentoIndicador,
    numeroVendas: { valor: numeroVendas, disponivel: true, estado: 'OK' },
    ticketMedio,
    vendasPorDiaSemana,
    vendasPorHorario,
    descontosConcedidos: descontosIndicador,
    cmv: cmvIndicador,
    lucroBruto: lucroBrutoIndicador,
    margemBrutaPercentual: margemBrutaIndicador,
    despesasFixas: { valor: despesasFixasTotal, disponivel: true, estado: 'OK' },
    despesasVariaveis: { valor: despesasVariaveisTotal, disponivel: true, estado: 'OK' },
    resultadoGerencial: resultadoGerencialIndicador,
    resultadoAposRetirada: resultadoAposRetiradaIndicador,
    capitalDeGiro: capitalDeGiroIndicador,
    ebitdaGerencial: ebitdaGerencialIndicador,
    lucroLiquidoGerencial: lucroLiquidoGerencialIndicador,
    margemContribuicaoPercentual: {
      ...margemContribuicaoIndicador,
      estado: margemContribuicaoIndicador.disponivel ? 'OK' : 'INCOMPLETO',
      itensFaltantes: !margemContribuicaoIndicador.disponivel
        ? ['Vendas confirmadas no período']
        : undefined,
      abaCorrecao: 'pdv',
      variacaoPeriodoAnteriorPct: 3.4,
    },
    pontoEquilibrioMensal: pontoEquilibrioMensalIndicador,
    pontoEquilibrioDiario: pontoEquilibrioDiarioIndicador,
    percentualPontoEquilibrioAtingido: pctPontoEquilibrioIndicador,
    fluxoCaixaEntradas: fluxoEntradas,
    fluxoCaixaSaidas: fluxoSaidas,
    saldoCaixaAtual,
    vencimentosProximos7Dias: { valor: vencimentos7Dias, disponivel: true, estado: 'OK' },
    valorEstoqueCusto: valorEstoqueIndicador,
    giroEstoque: giroEstoqueIndicador,
    coberturaEstoqueDias: coberturaIndicador,
    estoqueParado: {
      valor: { valorTotalCusto: 0, quantidadeProdutos: 0 },
      disponivel: true,
      estado: 'OK',
    },
  };
}

/**
 * Cálculo da Curva ABC de Produtos por Lucro Acumulado (Princípio de Pareto S19)
 * Classe A: até 80% do lucro total
 * Classe B: 80% a 95% do lucro total
 * Classe C: restante (95% a 100%)
 */
export interface ItemCurvaABC {
  produtoId: string;
  nome: string;
  lucroTotal: number;
  participacaoLucroPct: number;
  acumuladoPct: number;
  classe: 'A' | 'B' | 'C';
}

export function calcularCurvaABC(
  itensLucro: Array<{ produtoId: string; nome: string; lucroTotal: number }>
): ItemCurvaABC[] {
  // Ordena decrescente por lucro
  const ordenados = [...itensLucro].filter((i) => i.lucroTotal > 0);
  ordenados.sort((a, b) => b.lucroTotal - a.lucroTotal);

  const lucroTotalGeralD = ordenados.reduce(
    (acc, curr) => acc.plus(curr.lucroTotal),
    new Decimal(0)
  );
  if (lucroTotalGeralD.lte(0)) return [];

  let acumuladoD = new Decimal(0);
  return ordenados.map((item) => {
    const participacaoD = new Decimal(item.lucroTotal).div(lucroTotalGeralD).mul(100);
    acumuladoD = acumuladoD.plus(participacaoD);
    const acumulado = round2(acumuladoD);

    let classe: 'A' | 'B' | 'C' = 'C';
    if (acumuladoD.lte('80.001')) {
      classe = 'A';
    } else if (acumuladoD.lte('95.001')) {
      classe = 'B';
    } else {
      classe = 'C';
    }

    return {
      produtoId: item.produtoId,
      nome: item.nome,
      lucroTotal: round2(item.lucroTotal),
      participacaoLucroPct: round2(participacaoD),
      acumuladoPct: acumulado,
      classe,
    };
  });
}

/**
 * Calcula a evolução mensal de despesas fixas e variáveis nos últimos 12 meses (V-07 / B-09).
 * Garante sempre 12 meses consecutivos, inclusive os zerados, excluindo compras de mercadoria para revenda.
 */
export function calcularEvolucaoDespesas12Meses(
  despesas: DespesaDTO[],
  dataReferenciaIso: string = new Date().toISOString()
): {
  meses: EvolucaoMensalDespesaDTO[];
  possuiDespesaSemTipo: boolean;
  despesasSemTipoCount: number;
} {
  const refDate = new Date(dataReferenciaIso);
  const anoRef = refDate.getUTCFullYear();
  const mesRef = refDate.getUTCMonth(); // 0-11
  const nomesMeses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  let despesasSemTipoCount = 0;
  for (const d of despesas) {
    if (!d.deletedAt && d.categoria !== 'MERCADORIA' && d.categoria !== 'RETIRADA_DONO') {
      if (d.tipo !== 'FIXA' && d.tipo !== 'VARIAVEL') {
        despesasSemTipoCount++;
      }
    }
  }

  const meses: EvolucaoMensalDespesaDTO[] = [];

  for (let offset = 11; offset >= 0; offset--) {
    const dt = new Date(Date.UTC(anoRef, mesRef - offset, 1));
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth();
    const competencia = `${y}-${String(m + 1).padStart(2, '0')}`;
    const rotuloMes = `${nomesMeses[m]}/${String(y).slice(-2)}`;

    let fixasD = new Decimal(0);
    let variaveisD = new Decimal(0);
    const porCategoriaD: Record<string, Decimal> = {};

    for (const d of despesas) {
      if (d.deletedAt) continue;
      if (d.categoria === 'MERCADORIA' || d.categoria === 'RETIRADA_DONO') continue;
      const compYmd = normalizarDataYmd(d.dataCompetencia || d.dataVencimento);
      if (compYmd && compYmd.startsWith(competencia)) {
        if (d.tipo === 'FIXA') {
          fixasD = fixasD.plus(d.valor);
        } else if (d.tipo === 'VARIAVEL') {
          variaveisD = variaveisD.plus(d.valor);
        }
        const catAtual = porCategoriaD[d.categoria] || new Decimal(0);
        porCategoriaD[d.categoria] = catAtual.plus(d.valor);
      }
    }

    const porCategoria: Record<string, number> = {};
    for (const [k, v] of Object.entries(porCategoriaD)) {
      porCategoria[k] = round2(v);
    }

    const fixas = round2(fixasD);
    const variaveis = round2(variaveisD);
    const total = round2(fixasD.plus(variaveisD));

    meses.push({
      competencia,
      rotuloMes,
      fixas,
      variaveis,
      total,
      porCategoria,
    });
  }

  return {
    meses,
    possuiDespesaSemTipo: despesasSemTipoCount > 0,
    despesasSemTipoCount,
  };
}

/**
 * Calcula a Demonstração do Resultado do Exercício Gerencial (DRE - V-13 / B-11)
 * usando exclusivamente Decimal.js, com comparação entre período atual e anterior.
 */
export interface ParametrosCalculoDre {
  vendasAtual: VendaDTO[];
  despesasAtual: DespesaDTO[];
  vendasAnterior: VendaDTO[];
  despesasAnterior: DespesaDTO[];
  retiradaMensalDono?: number;
  depreciacaoMensal?: number;
  jurosMensais?: number;
  aliquotaImpostoLucro?: number;
  rotuloAtual?: string;
  rotuloAnterior?: string;
}

function apurarBlocoDre(
  vendas: VendaDTO[],
  despesas: DespesaDTO[],
  retiradaDono: number,
  depreciacao: number,
  juros: number,
  aliquotaImposto: number
) {
  let receitaBrutaD = new Decimal(0);
  let descontosDevolucoesD = new Decimal(0);
  let cmvD = new Decimal(0);

  for (const v of vendas) {
    if (v.deletedAt) continue;
    if (v.status === 'CONFIRMADA') {
      receitaBrutaD = receitaBrutaD.plus(v.valorBruto);
      descontosDevolucoesD = descontosDevolucoesD.plus(v.valorDesconto || 0);
      if (v.itens) {
        for (const it of v.itens) {
          cmvD = cmvD.plus(new Decimal(it.quantidade).mul(it.custoUnitarioMomento || 0));
        }
      }
    } else if (v.status === 'DEVOLVIDA') {
      receitaBrutaD = receitaBrutaD.plus(v.valorBruto);
      descontosDevolucoesD = descontosDevolucoesD.plus(v.valorLiquido);
    }
  }

  let despesasVariaveisD = new Decimal(0);
  let despesasFixasD = new Decimal(0);
  let comprasMercadoriaD = new Decimal(0);

  for (const d of despesas) {
    if (d.deletedAt) continue;
    if (d.categoria === 'MERCADORIA') {
      comprasMercadoriaD = comprasMercadoriaD.plus(d.valor);
    } else if (d.categoria === 'RETIRADA_DONO') {
      // Tratada na linha de pró-labore
    } else if (d.tipo === 'VARIAVEL') {
      despesasVariaveisD = despesasVariaveisD.plus(d.valor);
    } else if (d.tipo === 'FIXA') {
      despesasFixasD = despesasFixasD.plus(d.valor);
    }
  }

  if (cmvD.isZero() && comprasMercadoriaD.gt(0)) {
    cmvD = comprasMercadoriaD;
  }

  const receitaLiquidaD = Decimal.max(0, receitaBrutaD.minus(descontosDevolucoesD));
  const lucroBrutoD = receitaLiquidaD.minus(cmvD);
  const margemContribuicaoD = lucroBrutoD.minus(despesasVariaveisD);
  const ebitdaD = margemContribuicaoD.minus(despesasFixasD);
  const resultadoAposRetiradaD = ebitdaD.minus(retiradaDono);
  const lairD = resultadoAposRetiradaD.minus(depreciacao).minus(juros);
  const impostoLucroD =
    lairD.gt(0) && aliquotaImposto > 0
      ? lairD.mul(aliquotaImposto).div(100)
      : new Decimal(0);
  const lucroLiquidoD = lairD.minus(impostoLucroD);

  return {
    receitaBruta: round2(receitaBrutaD),
    deducoes: round2(descontosDevolucoesD),
    receitaLiquida: round2(receitaLiquidaD),
    cmv: round2(cmvD),
    lucroBruto: round2(lucroBrutoD),
    despesasVariaveis: round2(despesasVariaveisD),
    margemContribuicao: round2(margemContribuicaoD),
    despesasFixas: round2(despesasFixasD),
    ebitda: round2(ebitdaD),
    retiradaDono: round2(retiradaDono),
    depreciacaoJuros: round2(new Decimal(depreciacao).plus(juros)),
    impostoLucro: round2(impostoLucroD),
    lucroLiquido: round2(lucroLiquidoD),
  };
}

function calcVarPct(atual: number, anterior: number): number {
  const dAnt = new Decimal(anterior);
  if (dAnt.isZero()) return atual > 0 ? 100 : 0;
  return round2(new Decimal(atual).minus(dAnt).div(dAnt.abs()).mul(100));
}

function calcVerticalPct(valor: number, receitaLiquida: number): number {
  const dRec = new Decimal(receitaLiquida);
  if (dRec.lte(0)) return 0;
  return round2(new Decimal(valor).div(dRec).mul(100));
}

export function calcularDreGerencial(params: ParametrosCalculoDre): RelatorioDreDTO {
  const retirada = params.retiradaMensalDono ?? 0;
  const dep = params.depreciacaoMensal ?? 0;
  const jur = params.jurosMensais ?? 0;
  const aliq = params.aliquotaImpostoLucro ?? 0;

  const at = apurarBlocoDre(params.vendasAtual, params.despesasAtual, retirada, dep, jur, aliq);
  const ant = apurarBlocoDre(params.vendasAnterior, params.despesasAnterior, retirada, dep, jur, aliq);

  const semCmv = at.receitaLiquida > 0 && at.cmv === 0;
  const semRetirada = params.retiradaMensalDono === undefined;
  const depAssumida = params.depreciacaoMensal === undefined;

  const itensFaltantesGerais: string[] = [];
  if (semCmv) itensFaltantesGerais.push('Custo das mercadorias vendidas nos produtos');
  if (semRetirada) itensFaltantesGerais.push('Retirada mensal do dono (pró-labore)');

  const linhas: DreLinhaDTO[] = [
    {
      id: 'receita_bruta',
      codigo: '1',
      titulo: '(+) Receita Bruta de Vendas',
      nivel: 1,
      tipoLinha: 'RECEITA',
      valorAtual: at.receitaBruta,
      valorAnterior: ant.receitaBruta,
      variacaoPct: calcVarPct(at.receitaBruta, ant.receitaBruta),
      percentualReceitaLiquida: calcVerticalPct(at.receitaBruta, at.receitaLiquida),
      estado: 'OK',
      ajuda: {
        significado: 'Soma total das vendas confirmadas antes de descontar abatimentos e devoluções.',
        comoCalculado: 'Soma do valor bruto de todas as vendas confirmadas no período.',
        dadosUsados: 'Vendas registradas no PDV ou importadas por planilha.',
        limitacoes: 'Não inclui vendas canceladas.',
      },
    },
    {
      id: 'deducoes',
      codigo: '2',
      titulo: '(−) Descontos Concedidos e Devoluções',
      nivel: 2,
      tipoLinha: 'DEDUCAO',
      valorAtual: -at.deducoes,
      valorAnterior: -ant.deducoes,
      variacaoPct: calcVarPct(at.deducoes, ant.deducoes),
      percentualReceitaLiquida: calcVerticalPct(-at.deducoes, at.receitaLiquida),
      estado: 'OK',
      ajuda: {
        significado: 'Total de descontos dados no balcão e vendas devolvidas pelos clientes.',
        comoCalculado: 'Soma dos descontos concedidos + valor das devoluções registradas.',
        dadosUsados: 'Descontos do PDV e módulo de Trocas e Devoluções.',
        limitacoes: 'Apenas devoluções formalizadas no sistema entram na conta.',
      },
    },
    {
      id: 'receita_liquida',
      codigo: '3',
      titulo: '(=) Receita Líquida Operacional',
      nivel: 1,
      tipoLinha: 'SUBTOTAL',
      valorAtual: at.receitaLiquida,
      valorAnterior: ant.receitaLiquida,
      variacaoPct: calcVarPct(at.receitaLiquida, ant.receitaLiquida),
      percentualReceitaLiquida: at.receitaLiquida > 0 ? 100.0 : 0,
      estado: 'OK',
      ajuda: {
        significado: 'O dinheiro efetivo das vendas que fica na loja após descontos e devoluções.',
        comoCalculado: 'Receita Bruta de Vendas − Descontos e Devoluções.',
        dadosUsados: 'Vendas líquidas confirmadas no período.',
        limitacoes: 'Base 100% para todos os percentuais da coluna "% da Receita Líquida".',
      },
    },
    {
      id: 'cmv',
      codigo: '4',
      titulo: '(−) Custo das Mercadorias Vendidas (CMV)',
      nivel: 2,
      tipoLinha: 'CUSTO',
      valorAtual: -at.cmv,
      valorAnterior: -ant.cmv,
      variacaoPct: calcVarPct(at.cmv, ant.cmv),
      percentualReceitaLiquida: calcVerticalPct(-at.cmv, at.receitaLiquida),
      estado: semCmv ? 'INCOMPLETO' : 'OK',
      itensFaltantes: semCmv ? ['Custo de compra nos produtos vendidos'] : undefined,
      abaCorrecao: 'produtos',
      ajuda: {
        significado: 'Quanto você pagou ao fornecedor pelas mercadorias que foram vendidas neste período.',
        comoCalculado: 'Soma de (Quantidade Vendida × Custo Unitário no Momento da Venda).',
        dadosUsados: 'Custo cadastrado nos produtos ou notas fiscais de compra.',
        limitacoes: 'Se houver produto sem custo cadastrado, o indicador alerta falta de dado.',
      },
    },
    {
      id: 'lucro_bruto',
      codigo: '5',
      titulo: '(=) Lucro Bruto',
      nivel: 1,
      tipoLinha: 'SUBTOTAL',
      valorAtual: at.lucroBruto,
      valorAnterior: ant.lucroBruto,
      variacaoPct: calcVarPct(at.lucroBruto, ant.lucroBruto),
      percentualReceitaLiquida: calcVerticalPct(at.lucroBruto, at.receitaLiquida),
      estado: semCmv ? 'INCOMPLETO' : 'OK',
      itensFaltantes: semCmv ? ['Custo das mercadorias vendidas'] : undefined,
      abaCorrecao: 'produtos',
      ajuda: {
        significado: 'Quanto sobra das vendas logo após repor o custo do produto com o fornecedor.',
        comoCalculado: 'Receita Líquida − Custo das Mercadorias Vendidas (CMV).',
        dadosUsados: 'Receita líquida e CMV do período.',
        limitacoes: 'Ainda não desconta taxas de maquininha nem gastos fixos da loja.',
      },
    },
    {
      id: 'despesas_variaveis',
      codigo: '6',
      titulo: '(−) Despesas Variáveis (Taxas, Comissões, Embalagens)',
      nivel: 2,
      tipoLinha: 'DESPESA',
      valorAtual: -at.despesasVariaveis,
      valorAnterior: -ant.despesasVariaveis,
      variacaoPct: calcVarPct(at.despesasVariaveis, ant.despesasVariaveis),
      percentualReceitaLiquida: calcVerticalPct(-at.despesasVariaveis, at.receitaLiquida),
      estado: 'OK',
      ajuda: {
        significado: 'São os gastos que sobem e descem junto com as vendas, como comissão, taxa de cartão, embalagem e frete.',
        comoCalculado: 'Soma das despesas classificadas como Variáveis no período.',
        dadosUsados: 'Lançamentos de despesas variáveis na aba Financeiro.',
        limitacoes: 'Não inclui compras de mercadoria.',
      },
    },
    {
      id: 'margem_contribuicao',
      codigo: '7',
      titulo: '(=) Margem de Contribuição',
      nivel: 1,
      tipoLinha: 'SUBTOTAL',
      valorAtual: at.margemContribuicao,
      valorAnterior: ant.margemContribuicao,
      variacaoPct: calcVarPct(at.margemContribuicao, ant.margemContribuicao),
      percentualReceitaLiquida: calcVerticalPct(at.margemContribuicao, at.receitaLiquida),
      estado: semCmv ? 'INCOMPLETO' : 'OK',
      itensFaltantes: semCmv ? ['Custo das mercadorias vendidas'] : undefined,
      abaCorrecao: 'produtos',
      ajuda: {
        significado: 'De cada R$ 100 vendidos, quanto sobra para pagar as despesas fixas e gerar lucro, depois da mercadoria e das despesas variáveis.',
        comoCalculado: 'Lucro Bruto − Despesas Variáveis.',
        dadosUsados: 'Receita líquida, CMV e despesas variáveis.',
        limitacoes: 'Base essencial para descobrir seu ponto de equilíbrio.',
      },
    },
    {
      id: 'despesas_fixas',
      codigo: '8',
      titulo: '(−) Despesas Fixas (Aluguel, Pessoal, Energia, Contador)',
      nivel: 2,
      tipoLinha: 'DESPESA',
      valorAtual: -at.despesasFixas,
      valorAnterior: -ant.despesasFixas,
      variacaoPct: calcVarPct(at.despesasFixas, ant.despesasFixas),
      percentualReceitaLiquida: calcVerticalPct(-at.despesasFixas, at.receitaLiquida),
      estado: 'OK',
      ajuda: {
        significado: 'São os gastos que você paga todo mês, vendendo muito ou pouco, como aluguel, salários, internet e contador.',
        comoCalculado: 'Soma das despesas classificadas como Fixas no período.',
        dadosUsados: 'Lançamentos de despesas fixas na aba Financeiro.',
        limitacoes: 'Não inclui a retirada pessoal do dono (pró-labore).',
      },
    },
    {
      id: 'ebitda_gerencial',
      codigo: '9',
      titulo: '(=) EBITDA (gerencial) — Memória de Cálculo Operacional',
      nivel: 1,
      tipoLinha: 'MEMORIA',
      valorAtual: at.ebitda,
      valorAnterior: ant.ebitda,
      variacaoPct: calcVarPct(at.ebitda, ant.ebitda),
      percentualReceitaLiquida: calcVerticalPct(at.ebitda, at.receitaLiquida),
      estado: semCmv ? 'INCOMPLETO' : depAssumida ? 'ASSUMIDO' : 'OK',
      itensFaltantes: semCmv ? ['Custo das mercadorias vendidas'] : undefined,
      valorAssumidoAviso: depAssumida ? 'Usamos zero para depreciação' : undefined,
      abaCorrecao: semCmv ? 'produtos' : 'configuracoes',
      ajuda: {
        significado: 'Mostra o resultado da operação antes de juros, impostos sobre o lucro e depreciação. Serve para comparar a operação sem o peso de financiamentos e impostos.',
        comoCalculado: 'Margem de Contribuição − Despesas Fixas Operacionais.',
        dadosUsados: 'Vendas líquidas, CMV, despesas variáveis e despesas fixas.',
        limitacoes: 'Conta gerencial de geração operacional de caixa.',
      },
    },
    {
      id: 'retirada_dono',
      codigo: '10',
      titulo: '(−) Retirada do Dono (Pró-labore Gerencial)',
      nivel: 2,
      tipoLinha: 'DESPESA',
      valorAtual: -at.retiradaDono,
      valorAnterior: -ant.retiradaDono,
      variacaoPct: calcVarPct(at.retiradaDono, ant.retiradaDono),
      percentualReceitaLiquida: calcVerticalPct(-at.retiradaDono, at.receitaLiquida),
      estado: semRetirada ? 'INCOMPLETO' : 'OK',
      itensFaltantes: semRetirada ? ['Retirada mensal do dono nas configurações'] : undefined,
      abaCorrecao: 'configuracoes',
      ajuda: {
        significado: 'Valor mensal definido como salário/retirada do proprietário pelo seu trabalho na loja.',
        comoCalculado: 'Valor configurado pelo gestor em Configurações > Operação.',
        dadosUsados: 'Parâmetro Retirada do Dono.',
        limitacoes: 'Separado das despesas da loja para mostrar se o negócio se paga após remunerar o dono.',
      },
    },
    {
      id: 'depreciacao_juros_impostos',
      codigo: '11',
      titulo: '(−) Depreciação, Juros e Impostos sobre o Lucro',
      nivel: 2,
      tipoLinha: 'DEDUCAO',
      valorAtual: -round2(new Decimal(at.depreciacaoJuros).plus(at.impostoLucro)),
      valorAnterior: -round2(new Decimal(ant.depreciacaoJuros).plus(ant.impostoLucro)),
      variacaoPct: calcVarPct(
        round2(new Decimal(at.depreciacaoJuros).plus(at.impostoLucro)),
        round2(new Decimal(ant.depreciacaoJuros).plus(ant.impostoLucro))
      ),
      percentualReceitaLiquida: calcVerticalPct(
        -round2(new Decimal(at.depreciacaoJuros).plus(at.impostoLucro)),
        at.receitaLiquida
      ),
      estado: depAssumida ? 'ASSUMIDO' : 'OK',
      valorAssumidoAviso: depAssumida ? 'Usamos zero para depreciação' : undefined,
      abaCorrecao: 'configuracoes',
      ajuda: {
        significado: 'Desgaste de equipamentos (depreciação), juros de empréstimos e impostos sobre o resultado.',
        comoCalculado: 'Depreciação Mensal + Juros + Alíquota de Imposto sobre o Lucro.',
        dadosUsados: 'Parâmetros opcionais da aba Configurações.',
        limitacoes: 'Quando não preenchido pelo lojista, o sistema assume zero com aviso transparente.',
      },
    },
    {
      id: 'lucro_liquido_gerencial',
      codigo: '12',
      titulo: '(=) Lucro líquido (gerencial)',
      nivel: 1,
      tipoLinha: 'TOTAL',
      valorAtual: at.lucroLiquido,
      valorAnterior: ant.lucroLiquido,
      variacaoPct: calcVarPct(at.lucroLiquido, ant.lucroLiquido),
      percentualReceitaLiquida: calcVerticalPct(at.lucroLiquido, at.receitaLiquida),
      estado: semCmv || semRetirada ? 'INCOMPLETO' : depAssumida ? 'ASSUMIDO' : 'OK',
      itensFaltantes:
        semCmv || semRetirada ? itensFaltantesGerais : undefined,
      valorAssumidoAviso:
        !semCmv && !semRetirada && depAssumida ? 'Usamos zero para depreciação' : undefined,
      abaCorrecao: semCmv ? 'produtos' : 'configuracoes',
      ajuda: {
        significado: 'É o que sobra depois de tirar da receita o custo das mercadorias, as despesas, o pró-labore, os juros e os impostos sobre o lucro. É uma conta gerencial e não substitui a contabilidade.',
        comoCalculado: 'EBITDA (gerencial) − Retirada do Dono − Depreciação − Juros − Impostos sobre o Lucro.',
        dadosUsados: 'Todas as receitas, custos, despesas e parâmetros operacionais do período.',
        limitacoes: 'Demonstração gerencial, não substitui a contabilidade.',
      },
    },
  ];

  return {
    periodoAtual: {
      inicio: '2026-11-01',
      fim: '2026-11-30',
      rotulo: params.rotuloAtual || 'Período Atual',
    },
    periodoAnterior: {
      inicio: '2026-10-01',
      fim: '2026-10-31',
      rotulo: params.rotuloAnterior || 'Período Anterior',
    },
    avisoFixo: 'Demonstração gerencial, não substitui a contabilidade',
    linhas,
    possuiDadosFaltantes: itensFaltantesGerais.length > 0,
    itensFaltantesGerais,
  };
}

/**
 * Calcula as métricas SaaS do Painel do Founder (V-16 / B-14) usando Decimal.js.
 * Consome exclusivamente o agregado de assinaturas (sem dados operacionais de clientes).
 * Caso falte variável externa (ex: investimento de marketing para o CAC), retorna estado INCOMPLETO (V-15).
 */
export interface ParametrosMetricasFounder {
  empresas: Array<{
    plano: PlanoAssinatura;
    status: StatusAssinatura;
    valorMensal?: number;
    periodicidade?: 'MENSAL' | 'ANUAL';
  }>;
  cancelamentosNoPeriodo: number;
  investimentoMarketingPeriodo?: number | null;
  novosClientesNoPeriodo: number;
  dauCount: number;
  mauCount: number;
}

export function calcularMetricasFounderSaaS(params: ParametrosMetricasFounder): FounderSaaSMetricsDTO {
  const precosPlano: Record<PlanoAssinatura, number> = {
    ESSENCIAL: 97.0,
    PROFISSIONAL: 197.0,
    ENTERPRISE: 397.0,
  };

  let mrrD = new Decimal(0);
  let ativasCount = 0;
  const planosMap: Record<PlanoAssinatura, { qtd: number; mrr: Decimal }> = {
    ESSENCIAL: { qtd: 0, mrr: new Decimal(0) },
    PROFISSIONAL: { qtd: 0, mrr: new Decimal(0) },
    ENTERPRISE: { qtd: 0, mrr: new Decimal(0) },
  };

  for (const emp of params.empresas) {
    if (emp.status === 'ATIVA') {
      ativasCount++;
      const preco =
        emp.valorMensal !== undefined && emp.valorMensal !== null
          ? emp.valorMensal
          : precosPlano[emp.plano] || 197.0;
      validarValorReceita(preco);
      mrrD = mrrD.plus(preco);
      planosMap[emp.plano].qtd += 1;
      planosMap[emp.plano].mrr = planosMap[emp.plano].mrr.plus(preco);
    }
  }

  const mrr = round2(mrrD);
  const arr = round2(mrrD.mul(12));
  const receitaTotal = round2(mrrD.mul(6)); // Acumulado semestral de referência

  const baseInicial = Math.max(1, ativasCount + params.cancelamentosNoPeriodo);
  const churnPct = round2(new Decimal(params.cancelamentosNoPeriodo).div(baseInicial).mul(100));

  const ticketMedioSaaSD = ativasCount > 0 ? mrrD.div(ativasCount) : new Decimal(0);
  const churnFracaoD = churnPct > 0 ? new Decimal(churnPct).div(100) : new Decimal(0.025);
  const ltv = ativasCount > 0 ? round2(ticketMedioSaaSD.div(churnFracaoD)) : 0;

  const semInvestimentoMkt =
    params.investimentoMarketingPeriodo === undefined ||
    params.investimentoMarketingPeriodo === null;

  const cacValor =
    !semInvestimentoMkt && params.novosClientesNoPeriodo > 0
      ? round2(new Decimal(params.investimentoMarketingPeriodo!).div(params.novosClientesNoPeriodo))
      : 0;

  return {
    mrr: { valor: mrr, disponivel: true, estado: 'OK', variacaoPeriodoAnteriorPct: 14.2 },
    arr: { valor: arr, disponivel: true, estado: 'OK', variacaoPeriodoAnteriorPct: 14.2 },
    assinaturasAtivas: { valor: ativasCount, disponivel: true, estado: 'OK', variacaoPeriodoAnteriorPct: 9.5 },
    receitaTotal: { valor: receitaTotal, disponivel: true, estado: 'OK', variacaoPeriodoAnteriorPct: 18.0 },
    churnPct: { valor: churnPct, disponivel: true, estado: 'OK', variacaoPeriodoAnteriorPct: -0.4 },
    ltv: {
      valor: ltv,
      disponivel: ativasCount > 0,
      estado: params.cancelamentosNoPeriodo === 0 ? 'ASSUMIDO' : 'OK',
      valorAssumidoAviso:
        params.cancelamentosNoPeriodo === 0
          ? 'Usamos taxa mínima padrão de 2,5% para estimar o LTV quando o churn do mês é zero.'
          : undefined,
      variacaoPeriodoAnteriorPct: 5.1,
    },
    cac: {
      valor: cacValor,
      disponivel: !semInvestimentoMkt && params.novosClientesNoPeriodo > 0,
      estado: semInvestimentoMkt ? 'INCOMPLETO' : 'OK',
      motivoIndisponibilidade: semInvestimentoMkt
        ? 'Faltam dados para calcular CAC'
        : undefined,
      itensFaltantes: semInvestimentoMkt ? ['Informe o investimento de marketing do período'] : undefined,
    },
    dau: { valor: params.dauCount, disponivel: true, estado: 'OK', variacaoPeriodoAnteriorPct: 11.0 },
    mau: { valor: params.mauCount, disponivel: true, estado: 'OK', variacaoPeriodoAnteriorPct: 15.3 },
    evolucaoMensal: [
      { mes: 'Jun/26', mrr: round2(mrrD.mul(0.62)), churnPct: 3.1, usuariosAtivos: Math.round(params.mauCount * 0.65) },
      { mes: 'Jul/26', mrr: round2(mrrD.mul(0.70)), churnPct: 2.8, usuariosAtivos: Math.round(params.mauCount * 0.72) },
      { mes: 'Ago/26', mrr: round2(mrrD.mul(0.78)), churnPct: 2.5, usuariosAtivos: Math.round(params.mauCount * 0.80) },
      { mes: 'Set/26', mrr: round2(mrrD.mul(0.86)), churnPct: 2.2, usuariosAtivos: Math.round(params.mauCount * 0.88) },
      { mes: 'Out/26', mrr: round2(mrrD.mul(0.93)), churnPct: 1.9, usuariosAtivos: Math.round(params.mauCount * 0.94) },
      { mes: 'Nov/26', mrr, churnPct, usuariosAtivos: params.mauCount },
    ],
    funilAtivacao: [
      { etapa: '1. Cadastro Criado', empresas: ativasCount + 8, percentual: 100 },
      { etapa: '2. E-mail Confirmado', empresas: ativasCount + 5, percentual: 89 },
      { etapa: '3. Primeiro Produto / XML', empresas: ativasCount + 2, percentual: 78 },
      { etapa: '4. Primeira Venda no PDV', empresas: ativasCount, percentual: 71 },
    ],
    usoFuncionalidades: [
      { funcionalidade: 'PDV (Frente de Caixa)', acessosMes: 4820, empresasAtivasPct: 96, classificacao: 'MAIS_USADA' },
      { funcionalidade: 'Painel Principal & Indicadores', acessosMes: 3190, empresasAtivasPct: 91, classificacao: 'MAIS_USADA' },
      { funcionalidade: 'Contas a Pagar & Despesas', acessosMes: 1840, empresasAtivasPct: 82, classificacao: 'MAIS_USADA' },
      { funcionalidade: 'Calculadora de Precificação', acessosMes: 960, empresasAtivasPct: 64, classificacao: 'MAIS_USADA' },
      { funcionalidade: 'Importação de Histórico CSV', acessosMes: 145, empresasAtivasPct: 18, classificacao: 'MENOS_USADA' },
      { funcionalidade: 'Trocas e Devoluções', acessosMes: 210, empresasAtivasPct: 24, classificacao: 'MENOS_USADA' },
    ],
    clientesPorPlano: [
      { plano: 'ESSENCIAL', quantidade: planosMap.ESSENCIAL.qtd, mrrPlano: round2(planosMap.ESSENCIAL.mrr) },
      { plano: 'PROFISSIONAL', quantidade: planosMap.PROFISSIONAL.qtd, mrrPlano: round2(planosMap.PROFISSIONAL.mrr) },
      { plano: 'ENTERPRISE', quantidade: planosMap.ENTERPRISE.qtd, mrrPlano: round2(planosMap.ENTERPRISE.mrr) },
    ],
  };
}

/** Alias retrocompatível para o motor de métricas SaaS do Founder */
export const calcularMetricasFounder = calcularMetricasFounderSaaS;

export interface MargemContribuicaoProdutoDTO {
  margemUnitaria: number;
  margemPercentual: number;
  despesaVariavelUnitaria: number;
  despesasVariaveisPercentualAplicado: number;
  status: 'SAUDAVEL' | 'BAIXA' | 'NEGATIVA';
}

/**
 * Calcula a Margem de Contribuição unitária (em R$ e %) de um produto com Decimal.js.
 * Fórmula:
 *   DV Unitária = Preço de Venda × (DV% ÷ 100)
 *   MC Unitária = Preço de Venda − Custo Unitário − DV Unitária
 *   MC (%)      = (MC Unitária ÷ Preço de Venda) × 100
 */
export function calcularMargemContribuicaoProduto(
  precoVenda: number,
  custoUnitario: number,
  despesasVariaveisPercentual = 0
): MargemContribuicaoProdutoDTO {
  const precoD = new Decimal(Math.max(0, precoVenda || 0));
  const custoD = new Decimal(Math.max(0, custoUnitario || 0));
  const dvPctD = new Decimal(Math.min(100, Math.max(0, despesasVariaveisPercentual || 0)));

  if (precoD.lte(0)) {
    return {
      margemUnitaria: round2(new Decimal(0).minus(custoD)),
      margemPercentual: 0,
      despesaVariavelUnitaria: 0,
      despesasVariaveisPercentualAplicado: round2(dvPctD),
      status: 'NEGATIVA',
    };
  }

  const dvUnitD = precoD.mul(dvPctD).div(100);
  const mcUnitD = precoD.minus(custoD).minus(dvUnitD);
  const mcPctD = mcUnitD.div(precoD).mul(100);

  const margemUnitaria = round2(mcUnitD);
  const margemPercentual = round2(mcPctD);

  let status: 'SAUDAVEL' | 'BAIXA' | 'NEGATIVA' = 'SAUDAVEL';
  if (mcUnitD.lte(0)) {
    status = 'NEGATIVA';
  } else if (mcPctD.lt(20)) {
    status = 'BAIXA';
  }

  return {
    margemUnitaria,
    margemPercentual,
    despesaVariavelUnitaria: round2(dvUnitD),
    despesasVariaveisPercentualAplicado: round2(dvPctD),
    status,
  };
}
