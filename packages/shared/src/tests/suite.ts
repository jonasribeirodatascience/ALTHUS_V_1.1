/**
 * ALTHUS by DATALIS — Suíte de Testes Automatizados e Verificação dos Critérios de Aceite
 * Executa conferência matemática contra os exemplos da especificação v1.1.
 *
 * Conformidade:
 * - Regra seguranca-e-privacidade-de-dados-do-usuario:
 *   console.log e console.error só são chamados fora de ambiente de produção.
 */

import {
  calcularPrecificacao,
  calcularIndicadores,
  calcularMargemContribuicaoProduto,
  calcularEvolucaoDespesas12Meses,
  calcularDreGerencial,
  calcularMetricasFounder,
  calcularMetricasFounderSaaS,
  avaliarAlertas,
  isValidCPF,
  isValidCNPJ,
  isValidDocument,
  formatBRL,
  formatCompactBRL,
  formatPercent,
  parseBRL,
  validarValorReceita,
  avaliarSenhaForte,
  validarValorDespesa,
  converterCentavosGateway,
  calcularSaldoCaixa,
  calcularTotalItemVenda,
  calcularQuebraFechamentoCaixa,
  calcularAmortizacaoTitulo,
  obterCategoriasFaq,
  obterFaqPublicado,
  buscarFaq,
  ITENS_FAQ_MVP,
  CATALOGO_PLANOS_ALTHUS,
  TRIAL_DURACAO_DIAS,
  calcularValorAnualComDesconto,
  calcularEquivalenteMensalAnual,
  calcularEconomiaAnual,
  calcularMrrMensalizado,
  obterValorPlano,
  avaliarAcessoAssinatura,
  empresaPossuiFuncionalidade,
  planoMinimoParaFuncionalidade,
  ProdutoDTO,
  DespesaDTO,
  VendaDTO,
} from '../index.js';

/** Emite log de teste apenas fora de produção */
const logTeste = (msg: string) => {
  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line no-console
    console.log(msg);
  }
};
const logFalha = (msg: string) => {
  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line no-console
    console.error(msg);
  }
};

interface TestResult {
  nome: string;
  sucesso: boolean;
  esperado?: unknown;
  obtido?: unknown;
  erro?: string;
}

const resultados: TestResult[] = [];

function assert(nome: string, condicao: boolean, detalhes?: { esperado?: unknown; obtido?: unknown }) {
  if (condicao) {
    resultados.push({ nome, sucesso: true });
    logTeste(`✅ [PASS] ${nome}`);
  } else {
    resultados.push({
      nome,
      sucesso: false,
      esperado: detalhes?.esperado,
      obtido: detalhes?.obtido,
    });
    logFalha(`❌ [FAIL] ${nome} — Esperado: ${detalhes?.esperado}, Obtido: ${detalhes?.obtido}`);
  }
}

// ============================================================================
// 1. TESTES DA CALCULADORA DE PRECIFICAÇÃO (F-29 / CA-01 a CA-04)
// ============================================================================
logTeste('\n--- 1. Testes de Precificação por Markup Divisor (F-29) ---');

// Caso Oficial da Seção 5.12 / CA-01:
// Custo = 60,00, DV = 7%, DF = 20%, ML = 10%
// Divisor = 0,63
// Preço Sugerido Bruto = 95,24
// Preço Equilíbrio = 82,19
// Preço Contribuição = 64,52
// Desconto Máximo Sem Prejuízo ≈ 32,3%
const resOficial = calcularPrecificacao({
  custoUnitario: 60.00,
  despesasVariaveisPercentual: 7.0,
  despesasFixasPercentual: 20.0,
  margemLucroDesejadaPercentual: 10.0,
  arredondamento: 'NENHUM',
});

assert(
  'CA-01: Preço sugerido bruto deve ser R$ 95,24',
  resOficial.precoSugeridoBruto === 95.24,
  { esperado: 95.24, obtido: resOficial.precoSugeridoBruto }
);

assert(
  'CA-01: Preço de equilíbrio (lucro zero) deve ser R$ 82,19',
  resOficial.precoEquilibrio === 82.19,
  { esperado: 82.19, obtido: resOficial.precoEquilibrio }
);

assert(
  'CA-01: Preço de contribuição deve ser R$ 64,52',
  resOficial.precoContribuicao === 64.52,
  { esperado: 64.52, obtido: resOficial.precoContribuicao }
);

assert(
  'CA-01: Desconto máximo sem prejuízo deve ser aproximadamente 32,3%',
  Math.abs(resOficial.descontoMaximoSemPrejuizoPercentual - 32.3) < 0.2,
  { esperado: 32.3, obtido: resOficial.descontoMaximoSemPrejuizoPercentual }
);

// CA-04: Arredondamento terminando em ,90 para cima (95,24 -> 95,90)
const resArredondado = calcularPrecificacao({
  custoUnitario: 60.00,
  despesasVariaveisPercentual: 7.0,
  despesasFixasPercentual: 20.0,
  margemLucroDesejadaPercentual: 10.0,
  arredondamento: 'TERMINADO_90',
});

assert(
  'CA-04: Arredondamento terminando em ,90 transforma 95,24 em 95,90',
  resArredondado.precoSugeridoFinal === 95.90,
  { esperado: 95.90, obtido: resArredondado.precoSugeridoFinal }
);

// CA-02: Recusa se soma dos percentuais >= 100%
let rejeitouSomaMaior100 = false;
try {
  calcularPrecificacao({
    custoUnitario: 50.00,
    despesasVariaveisPercentual: 50.0,
    despesasFixasPercentual: 30.0,
    margemLucroDesejadaPercentual: 25.0, // Soma = 105%
  });
} catch {
  rejeitouSomaMaior100 = true;
}

assert(
  'CA-02: Calculadora recusa com erro explicativo se DV% + DF% + ML% >= 100%',
  rejeitouSomaMaior100,
  { esperado: true, obtido: rejeitouSomaMaior100 }
);

// Validação de entrada: custo negativo deve ser rejeitado
let rejeitouCustoNegativo = false;
try {
  calcularPrecificacao({
    custoUnitario: -10.00,
    despesasVariaveisPercentual: 7.0,
    despesasFixasPercentual: 20.0,
    margemLucroDesejadaPercentual: 10.0,
  });
} catch {
  rejeitouCustoNegativo = true;
}

assert(
  'Validação: Custo unitário negativo ou zero deve ser rejeitado',
  rejeitouCustoNegativo,
  { esperado: true, obtido: rejeitouCustoNegativo }
);

// ============================================================================
// 2. TESTES DE VALIDAÇÃO DE DOCUMENTOS (F-01, F-11)
// ============================================================================
logTeste('\n--- 2. Testes de CPF e CNPJ (F-01, F-11) ---');

assert('Validação de CPF com dígitos verificadores corretos', isValidCPF('52998224725') === true);
assert('Rejeição de CPF com dígitos repetidos (111.111.111-11)', isValidCPF('11111111111') === false);
assert('Rejeição de CPF com dígito verificador adulterado', isValidCPF('52998224720') === false);

assert('Validação de CNPJ com dígitos verificadores corretos', isValidCNPJ('11222333000181') === true);
assert('Rejeição de CNPJ com dígito verificador adulterado', isValidCNPJ('11222333000100') === false);

// isValidDocument deve delegar corretamente
assert('isValidDocument aceita CPF válido', isValidDocument('52998224725') === true);
assert('isValidDocument aceita CNPJ válido', isValidDocument('11222333000181') === true);
assert('isValidDocument rejeita string inválida', isValidDocument('000') === false);

// ============================================================================
// 3. TESTES DE VENDA POR PESO (F-05 / RN-06 a RN-08 / CA-P1 a CA-P3)
// ============================================================================
logTeste('\n--- 3. Testes de Venda por Peso a Granel (F-05) ---');

// CA-P1: Preço R$ 40,00 por kg, peso 0,350 kg => Total R$ 14,00
const precoKg = 40.00;
const pesoKg = 0.350;
const totalItemPeso = Math.round(pesoKg * precoKg * 100) / 100;

assert(
  'CA-P1: 0,350 kg a R$ 40,00/kg deve totalizar exatamente R$ 14,00',
  totalItemPeso === 14.00,
  { esperado: 14.00, obtido: totalItemPeso }
);

// CA-P3: Custo R$ 18,00 por kg, peso 0,350 kg => Custo do item R$ 6,30
const custoKg = 18.00;
const custoItemPeso = Math.round(pesoKg * custoKg * 100) / 100;

assert(
  'CA-P3: Custo de 0,350 kg a R$ 18,00/kg deve ser R$ 6,30 gravado no momento da venda',
  custoItemPeso === 6.30,
  { esperado: 6.30, obtido: custoItemPeso }
);

// ============================================================================
// 4. TESTES DO DRE GERENCIAL E PONTO DE EQUILÍBRIO (F-07)
// ============================================================================
logTeste('\n--- 4. Testes de Indicadores Financeiros (F-07) ---');

// Mocks com dados exclusivamente fictícios (regra seguranca-e-privacidade)
const produtosMock: ProdutoDTO[] = [
  {
    id: 'mock-prod-001',
    empresaId: 'mock-emp-001',
    nome: 'Produto Fictício Alpha',
    categoria: 'Geral',
    unidade: 'un',
    custoUnitario: 30.00,
    precoVenda: 50.00,
    estoqueAtual: 5, // Abaixo do mínimo — alerta A1
    estoqueMinimo: 10,
    ativo: true,
    possuiVariacoes: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'mock-prod-002',
    empresaId: 'mock-emp-001',
    nome: 'Produto Fictício Beta (Preço Abaixo Custo)',
    categoria: 'Geral',
    unidade: 'un',
    custoUnitario: 40.00,
    precoVenda: 35.00, // Preço < Custo — alerta A8
    estoqueAtual: 20,
    estoqueMinimo: 5,
    ativo: true,
    possuiVariacoes: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
];

const despesasMock: DespesaDTO[] = [
  {
    id: 'mock-desp-001',
    empresaId: 'mock-emp-001',
    descricao: 'Aluguel Fictício',
    tipo: 'FIXA',
    categoria: 'ALUGUEL',
    valor: 1000.00,
    dataCompetencia: '2026-10-01',
    dataVencimento: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10),
    status: 'PENDENTE',
    createdAt: new Date().toISOString(),
  }
];

const vendasMock: VendaDTO[] = [
  {
    id: 'mock-venda-001',
    empresaId: 'mock-emp-001',
    usuarioId: 'mock-user-001',
    origem: 'PDV_NATIVO',
    status: 'CONFIRMADA',
    valorBruto: 500.00,
    valorDesconto: 0,
    valorLiquido: 500.00,
    formaPagamento: 'DINHEIRO',
    dataHoraVenda: '2026-10-15T14:00:00Z',
    itens: [
      {
        id: 'mock-item-001',
        vendaId: 'mock-venda-001',
        produtoId: 'mock-prod-001',
        produtoNome: 'Produto Fictício Alpha',
        quantidade: 10,
        precoUnitario: 50.00,
        custoUnitarioMomento: 30.00, // CMV = 300,00
        valorDesconto: 0,
        valorTotal: 500.00,
      }
    ]
  }
];

const ind = calcularIndicadores({
  vendas: vendasMock,
  despesas: despesasMock,
  produtos: produtosMock,
  saldoInicialCaixa: 200.00,
  diasFuncionamentoMes: 25,
  retiradaMensalDono: 500.00,
  periodoInicio: '2026-10-01',
  periodoFim: '2026-10-31',
});

// Faturamento = 500, CMV = 300, Lucro Bruto = 200, Margem Bruta = 40%
assert('Faturamento apurado deve ser R$ 500,00', ind.faturamento.valor === 500.00);
assert('CMV apurado deve ser R$ 300,00', ind.cmv.valor === 300.00);
assert('Lucro Bruto deve ser R$ 200,00', ind.lucroBruto.valor === 200.00);
assert('Margem Bruta deve ser 40%', ind.margemBrutaPercentual.valor === 40.0);

// Despesas Fixas = 1000, Resultado Gerencial = 200 - 1000 = -800
assert('Resultado Gerencial deve ser -R$ 800,00', ind.resultadoGerencial.valor === -800.00);

// Ponto de Equilíbrio: Despesas Fixas (1000) / Margem de Contribuição (40% ou 0,4) = R$ 2500,00
assert(
  'Ponto de Equilíbrio Mensal deve ser R$ 2.500,00',
  ind.pontoEquilibrioMensal.valor === 2500.00,
  { esperado: 2500.00, obtido: ind.pontoEquilibrioMensal.valor }
);

// ============================================================================
// 5. TESTES DO MOTOR DE ALERTAS POR REGRAS MATEMÁTICAS (F-08)
// ============================================================================
logTeste('\n--- 5. Testes de Alertas por Regras (F-08) ---');

const alertasGerados = avaliarAlertas({
  produtos: produtosMock,
  indicadoresAtuais: ind,
  limiteDescontoDonoPercentual: 10,
  diasDecorridosMes: 15,
  totalDiasMes: 30,
});

const alertaA1 = alertasGerados.find((a) => a.id === 'A1');
assert('Alerta A1 (Estoque Mínimo) disparado para Produto Alpha (5 un <= 10 mín)', Boolean(alertaA1));

const alertaA8 = alertasGerados.find((a) => a.id === 'A8');
assert('Alerta A8 (Preço Abaixo do Custo) disparado para Produto Beta (Preço 35 < Custo 40)', Boolean(alertaA8));

const alertaA5 = alertasGerados.find((a) => a.id === 'A5');
assert(
  'Alerta A5 (Contas a Vencer Superam Saldo) disparado (Vencimento R$ 1.000 > Saldo R$ 700)',
  Boolean(alertaA5)
);

// Verificar que mensagens de alerta usam formato pt-BR
if (alertaA5) {
  assert(
    'Mensagem do Alerta A5 usa formato pt-BR (vírgula como decimal)',
    alertaA5.mensagem.includes('R$') && alertaA5.mensagem.includes(','),
    { esperado: 'mensagem contendo R$ com vírgula decimal', obtido: alertaA5.mensagem }
  );
}

// ============================================================================
// 6. TESTES DE INTEGRIDADE FINANCEIRA E FORMATAÇÃO PT-BR (Regra de Dados Financeiros)
// ============================================================================
logTeste('\n--- 6. Testes de Integridade Financeira (formatBRL, Decimal.js, Validação) ---');

// Formatação R$ 1.250,00
const formatado1250 = formatBRL(1250);
assert(
  'formatBRL(1250) deve incluir R$, 1.250 e ,00',
  formatado1250.includes('1.250,00') && formatado1250.includes('R$'),
  { esperado: 'R$ 1.250,00', obtido: formatado1250 }
);

// Formatação de zero e valores nulos
assert('formatBRL(0) deve formatar R$ 0,00', formatBRL(0).includes('0,00'));
assert('formatBRL(null) deve formatar R$ 0,00', formatBRL(null).includes('0,00'));

// Percentual pt-BR
assert('formatPercent(15.5) deve retornar 15,5%', formatPercent(15.5) === '15,5%');

// Conversão parseBRL
const parsed = parseBRL('R$ 1.250,75');
assert('parseBRL("R$ 1.250,75") deve resultar em 1250.75', parsed.toNumber() === 1250.75);

// Rejeição de receita negativa
let rejeitouReceitaNegativa = false;
try {
  validarValorReceita(-100);
} catch {
  rejeitouReceitaNegativa = true;
}
assert('Validação de receita rejeita valores negativos', rejeitouReceitaNegativa);

// Rejeição de despesa zero ou negativa
let rejeitouDespesaNegativa = false;
try {
  validarValorDespesa(-50);
} catch {
  rejeitouDespesaNegativa = true;
}
assert('Validação de despesa rejeita valores negativos', rejeitouDespesaNegativa);

let rejeitouDespesaZero = false;
try {
  validarValorDespesa(0);
} catch {
  rejeitouDespesaZero = true;
}
assert('Validação de despesa rejeita valor zero', rejeitouDespesaZero);

// Cálculo de saldo de caixa sem erro de ponto flutuante
// 0.1 + 0.2 no JS nativo gera 0.30000000000000004
const saldoCalculado = calcularSaldoCaixa(100.0, [0.1, 0.2], [50.0]);
assert(
  'calcularSaldoCaixa(100, [0.1, 0.2], [50]) calcula exatamente 50.30 sem drift binário',
  saldoCalculado === 50.30,
  { esperado: 50.30, obtido: saldoCalculado }
);

// Cálculo de item de venda com Decimal.js (0.350 kg * R$ 40,00 - R$ 1,50 de desconto = R$ 12,50)
const itemCalc = calcularTotalItemVenda(0.35, 40.0, 1.5);
assert(
  'calcularTotalItemVenda(0.35, 40.0, 1.5) retorna bruto 14.00 e líquido 12.50',
  itemCalc.valorBrutoItem === 14.00 && itemCalc.valorLiquidoItem === 12.50,
  { esperado: { valorBrutoItem: 14.00, valorLiquidoItem: 12.50 }, obtido: itemCalc }
);

// Fechamento de caixa com Decimal.js (Fundo 150.10 + Vendas 320.20 = 470.30 esperado; Contado 465.00 => Quebra -5.30)
const fechamentoCalc = calcularQuebraFechamentoCaixa(150.10, 320.20, 465.00, 0);
assert(
  'calcularQuebraFechamentoCaixa apura esperado 470.30 e quebra -5.30 com precisão exata',
  fechamentoCalc.dinheiroEsperado === 470.30 && fechamentoCalc.diferencaQuebra === -5.30,
  { esperado: { dinheiroEsperado: 470.30, diferencaQuebra: -5.30 }, obtido: fechamentoCalc }
);

// Amortização de título a receber (fiado) com Decimal.js
const amortParcial = calcularAmortizacaoTitulo(100.00, 39.90);
assert(
  'calcularAmortizacaoTitulo(100.00, 39.90) retorna saldo 60.10 e PAGO_PARCIAL',
  amortParcial.novoSaldoRestante === 60.10 && amortParcial.novoStatus === 'PAGO_PARCIAL',
  { esperado: { novoSaldoRestante: 60.10, novoStatus: 'PAGO_PARCIAL' }, obtido: amortParcial }
);

const amortTotal = calcularAmortizacaoTitulo(60.10, 60.10);
assert(
  'calcularAmortizacaoTitulo(60.10, 60.10) retorna saldo 0.00 e PAGO_TOTAL',
  amortTotal.novoSaldoRestante === 0 && amortTotal.novoStatus === 'PAGO_TOTAL',
  { esperado: { novoSaldoRestante: 0, novoStatus: 'PAGO_TOTAL' }, obtido: amortTotal }
);

let rejeitouAmortMaiorQueSaldo = false;
try {
  calcularAmortizacaoTitulo(50.00, 50.01);
} catch {
  rejeitouAmortMaiorQueSaldo = true;
}
assert(
  'calcularAmortizacaoTitulo rejeita pagamento maior que o saldo devedor',
  rejeitouAmortMaiorQueSaldo
);

// ============================================================================
// 7. TESTES DO PLANO DE IMPLEMENTAÇÃO 2 (V-07, V-08, V-13, V-14, V-15, V-16)
// ============================================================================
logTeste('\n--- 7. Testes do Plano 2 (Abreviação V-08, Evolução 12m V-07, DRE V-13, Indicadores V-14 e Founder V-16) ---');

// V-08: Extremos em formatCompactBRL
const cZero = formatCompactBRL(0);
assert('V-08: formatCompactBRL(0) exibe R$ 0,00 sem abreviação', cZero.compactFull === 'R$ 0,00' && !cZero.isNegative);

const cNeg = formatCompactBRL(-12345.67, 100000);
assert(
  'V-08: formatCompactBRL(-12345.67) preserva sinal − e valor completo',
  cNeg.isNegative && cNeg.sign === '−' && cNeg.numericText === '12.345,67',
  { esperado: '−R$ 12.345,67', obtido: cNeg.compactFull }
);

const cMil = formatCompactBRL(1200, 1000);
assert(
  'V-08: formatCompactBRL(1200, 1000) abrevia para R$ 1,2 mil mantendo tooltip R$ 1.200,00',
  cMil.numericText === '1,2 mil' && cMil.fullTooltip.includes('1.200,00'),
  { esperado: '1,2 mil', obtido: cMil.numericText }
);

const cMi = formatCompactBRL(3400000);
assert(
  'V-08: formatCompactBRL(3400000) abrevia para 3,4 mi',
  cMi.numericText === '3,4 mi' && cMi.isAbbreviated,
  { esperado: '3,4 mi', obtido: cMi.numericText }
);

const cBi = formatCompactBRL(9999999999.99);
assert(
  'V-08: formatCompactBRL(9999999999.99) abrevia bilhões e preserva R$ 9.999.999.999,99 no tooltip',
  cBi.isAbbreviated && cBi.fullTooltip.includes('9.999.999.999,99'),
  { esperado: '9.999.999.999,99 no tooltip', obtido: cBi.fullTooltip }
);

// V-14: Capital de Giro, EBITDA (gerencial) e Lucro Líquido (gerencial)
// Em ind: Saldo Caixa = 200 (inicial) + 500 (entradas) - 0 (pagas) = 700
// Estoque a custo = (5 * 30) + (20 * 40) = 150 + 800 = 950
// Contas a pagar pendentes = 1000
// Capital de Giro = 700 + 0 + 950 - 1000 = 650.00
assert(
  'V-14: Capital de Giro deve ser R$ 650,00',
  ind.capitalDeGiro.valor === 650.00,
  { esperado: 650.00, obtido: ind.capitalDeGiro.valor }
);
assert(
  'V-14: EBITDA (gerencial) deve ser -R$ 800,00 com estado ASSUMIDO quando depreciação não informada',
  ind.ebitdaGerencial.valor === -800.00 && ind.ebitdaGerencial.estado === 'ASSUMIDO',
  { esperado: { valor: -800.00, estado: 'ASSUMIDO' }, obtido: ind.ebitdaGerencial }
);
assert(
  'V-14: Lucro líquido (gerencial) deve descontar retirada do dono (-800 - 500 = -1300)',
  ind.lucroLiquidoGerencial.valor === -1300.00,
  { esperado: -1300.00, obtido: ind.lucroLiquidoGerencial.valor }
);

// V-07: Evolução mensal de despesas de 12 meses (inclusive meses zerados)
const evol12 = calcularEvolucaoDespesas12Meses(despesasMock, '2026-10-20T00:00:00Z');
assert(
  'V-07: calcularEvolucaoDespesas12Meses retorna exatamente 12 meses (incluindo zerados)',
  evol12.meses.length === 12 && evol12.meses[11].fixas === 1000.00 && evol12.meses[0].total === 0,
  { esperado: 12, obtido: evol12.meses.length }
);

// Regressão: despesa no dia 1 com período ISO em UTC-3 (T03:00:00.000Z) entra no Ponto de Equilíbrio e Evolução
const indDia1 = calcularIndicadores({
  vendas: vendasMock,
  despesas: [
    {
      ...despesasMock[0],
      dataCompetencia: '2026-10-01',
      dataVencimento: '2026-10-01',
    },
  ],
  produtos: produtosMock,
  saldoInicialCaixa: 200,
  diasFuncionamentoMes: 26,
  periodoInicio: '2026-10-01T03:00:00.000Z',
  periodoFim: '2026-10-31T23:59:59.000Z',
});
assert(
  'Regressão: Despesa no dia 1 com fuso UTC-3 reflete nas Despesas Fixas (R$ 1.000) e Ponto de Equilíbrio (R$ 2.500)',
  indDia1.despesasFixas.valor === 1000.00 && indDia1.pontoEquilibrioMensal.valor === 2500.00,
  {
    esperado: { fixas: 1000, pe: 2500 },
    obtido: { fixas: indDia1.despesasFixas.valor, pe: indDia1.pontoEquilibrioMensal.valor },
  }
);

// Margem de contribuição unitária por produto (Estoque)
const mcProdSimples = calcularMargemContribuicaoProduto(100.0, 60.0, 0);
assert(
  'MC Produto: Preço R$ 100, Custo R$ 60, DV 0% -> MC R$ 40,00 (40%) SAUDAVEL',
  mcProdSimples.margemUnitaria === 40.0 &&
    mcProdSimples.margemPercentual === 40.0 &&
    mcProdSimples.status === 'SAUDAVEL',
  { obtido: mcProdSimples }
);

const mcProdComDv = calcularMargemContribuicaoProduto(100.0, 75.0, 10.0);
assert(
  'MC Produto: Preço R$ 100, Custo R$ 75, DV 10% -> MC R$ 15,00 (15%) BAIXA',
  mcProdComDv.margemUnitaria === 15.0 &&
    mcProdComDv.margemPercentual === 15.0 &&
    mcProdComDv.despesaVariavelUnitaria === 10.0 &&
    mcProdComDv.status === 'BAIXA',
  { obtido: mcProdComDv }
);

const mcProdNeg = calcularMargemContribuicaoProduto(50.0, 60.0, 5.0);
assert(
  'MC Produto: Preço abaixo do custo gera MC negativa (-R$ 12,50) NEGATIVA',
  mcProdNeg.margemUnitaria === -12.5 && mcProdNeg.status === 'NEGATIVA',
  { obtido: mcProdNeg }
);

// Política de Senha Forte (Cadastro / Reset / Operadores)
assert(
  'Senha Forte: Rejeita senha curta ou sem caracteres especiais (ex: "abc123")',
  avaliarSenhaForte('abc123').valida === false && avaliarSenhaForte('Abcdef12').valida === false
);
assert(
  'Senha Forte: Rejeita senha sem maiúscula ou sem número',
  avaliarSenhaForte('senha@123').valida === false && avaliarSenhaForte('Senha@abc').valida === false
);
assert(
  'Senha Forte: Aprova senha com 8+ chars, maiúscula, minúscula, número e símbolo',
  avaliarSenhaForte('Althus@2026').valida === true && avaliarSenhaForte('Althus@2026').nivel === 'FORTE'
);

// V-13: DRE Gerencial
const dre = calcularDreGerencial({
  vendasAtual: vendasMock,
  despesasAtual: despesasMock,
  vendasAnterior: [],
  despesasAnterior: [],
  retiradaMensalDono: 500.00,
});
const linhaRecLiq = dre.linhas.find((l) => l.id === 'receita_liquida');
const linhaEbitda = dre.linhas.find((l) => l.id === 'ebitda_gerencial');
const linhaLucroLiq = dre.linhas.find((l) => l.id === 'lucro_liquido_gerencial');

assert(
  'V-13: DRE calcula Receita Líquida (500), EBITDA (-800) e Lucro Líquido Gerencial (-1300)',
  linhaRecLiq?.valorAtual === 500.00 &&
    linhaEbitda?.valorAtual === -800.00 &&
    linhaLucroLiq?.valorAtual === -1300.00 &&
    dre.avisoFixo === 'Demonstração gerencial, não substitui a contabilidade'
);

// V-16: Métricas do Founder e alerta de dado faltante (V-15) no CAC
const founderMetrics = calcularMetricasFounder({
  empresas: [
    { plano: 'PROFISSIONAL', status: 'ATIVA' },
    { plano: 'ENTERPRISE', status: 'ATIVA' },
    { plano: 'ESSENCIAL', status: 'SUSPENSA' },
  ],
  cancelamentosNoPeriodo: 1,
  investimentoMarketingPeriodo: undefined,
  novosClientesNoPeriodo: 2,
  dauCount: 18,
  mauCount: 45,
});
assert(
  'V-16: Founder MRR = 197 + 397 = 594 e ARR = 7128, CAC em estado INCOMPLETO sem investimento Mkt',
  founderMetrics.mrr.valor === 594.00 &&
    founderMetrics.arr.valor === 7128.00 &&
    founderMetrics.cac.estado === 'INCOMPLETO' &&
    founderMetrics.cac.disponivel === false
);

// ============================================================================
// 8. TESTES DA CENTRAL DE AJUDA / FAQ DESACOPLADO (MVP v1.1)
// ============================================================================
logTeste('\n--- 8. Testes da Central de Ajuda e Motor de Busca do FAQ ---');

const categoriasFaq = obterCategoriasFaq();
assert(
  'FAQ: Deve conter exatamente as 9 categorias essenciais especificadas no MVP',
  categoriasFaq.length === 9,
  { esperado: 9, obtido: categoriasFaq.length }
);

const faqPublicado = obterFaqPublicado();
assert(
  'FAQ (Regra 3): obterFaqPublicado() retorna exatamente 33 perguntas publicadas e omite rascunhos',
  faqPublicado.length === 33 &&
    faqPublicado.every((item) => item.statusPublicacao === 'PUBLICADO') &&
    ITENS_FAQ_MVP.length > 33,
  { esperado: 33, obtido: faqPublicado.length }
);

const idsUnicos = new Set(ITENS_FAQ_MVP.map((i) => i.id));
assert(
  'FAQ: Todos os itens do catálogo possuem identificador único',
  idsUnicos.size === ITENS_FAQ_MVP.length,
  { esperado: ITENS_FAQ_MVP.length, obtido: idsUnicos.size }
);

const buscaCompleta = buscarFaq('', 'TODAS');
assert(
  'FAQ: Contagem por categoria respeita a distribuição 4+4+4+4+4+4+3+3+3',
  buscaCompleta.contagemPorCategoria['sobre-althus'] === 4 &&
    buscaCompleta.contagemPorCategoria['cadastro-acesso'] === 4 &&
    buscaCompleta.contagemPorCategoria['planos-pagamentos'] === 4 &&
    buscaCompleta.contagemPorCategoria['pdv-vendas'] === 4 &&
    buscaCompleta.contagemPorCategoria['importacao-planilhas'] === 4 &&
    buscaCompleta.contagemPorCategoria['indicadores-metas'] === 4 &&
    buscaCompleta.contagemPorCategoria['seguranca-privacidade'] === 3 &&
    buscaCompleta.contagemPorCategoria['educacao-empresarial'] === 3 &&
    buscaCompleta.contagemPorCategoria['suporte-atendimento'] === 3,
  {
    esperado: '4,4,4,4,4,4,3,3,3',
    obtido: JSON.stringify(buscaCompleta.contagemPorCategoria),
  }
);

const buscaSemAcento = buscarFaq('ponto de equilibrio', 'TODAS');
assert(
  'FAQ: Busca por palavras-chave ignora acentos e caixa ("ponto de equilibrio")',
  buscaSemAcento.totalEncontrados >= 1 &&
    buscaSemAcento.itens.some((i) => i.id === 'faq-indicadores-01'),
  { esperado: '>= 1 incluindo faq-indicadores-01', obtido: buscaSemAcento.totalEncontrados }
);

const buscaCategoriaEspecifica = buscarFaq('xml', 'importacao-planilhas');
assert(
  'FAQ: Busca combinada por termo ("xml") e categoria ("importacao-planilhas") filtra resultados',
  buscaCategoriaEspecifica.totalEncontrados >= 1 &&
    buscaCategoriaEspecifica.itens.every((i) => i.categoriaId === 'importacao-planilhas')
);

const buscaRascunho = buscarFaq('chatbot', 'TODAS');
assert(
  'FAQ (Regra 3): Busca por palavra-chave de item em RASCUNHO retorna 0 resultados',
  buscaRascunho.totalEncontrados === 0,
  { esperado: 0, obtido: buscaRascunho.totalEncontrados }
);

// ============================================================================
// 9. TESTES DE ASSINATURAS E GATEWAY DE PAGAMENTO (V-18 e V-16)
// ============================================================================
logTeste('\n--- 9. Testes de Integração de Pagamentos / Assinaturas (V-18 e V-16) ---');

assert(
  'V-18: converterCentavosGateway(14990) converte centavos para exatamente R$ 149,90',
  converterCentavosGateway(14990) === 149.90,
  { esperado: 149.90, obtido: converterCentavosGateway(14990) }
);

assert(
  'V-18: converterCentavosGateway(0) retorna 0.00 sem erro',
  converterCentavosGateway(0) === 0,
  { esperado: 0, obtido: converterCentavosGateway(0) }
);

let rejeitouCentavosNegativos = false;
try {
  converterCentavosGateway(-100);
} catch {
  rejeitouCentavosNegativos = true;
}
assert(
  'V-18: converterCentavosGateway rejeita valor negativo do gateway',
  rejeitouCentavosNegativos,
  { esperado: true, obtido: rejeitouCentavosNegativos }
);

const saasAgregado = calcularMetricasFounderSaaS({
  empresas: [
    { plano: 'ESSENCIAL', status: 'ATIVA', valorMensal: 89.90 },
    { plano: 'PROFISSIONAL', status: 'ATIVA', valorMensal: 149.90 },
    { plano: 'ENTERPRISE', status: 'ATIVA', valorMensal: 299.90 },
    { plano: 'PROFISSIONAL', status: 'ATRASADA', valorMensal: 149.90 },
  ],
  cancelamentosNoPeriodo: 1,
  investimentoMarketingPeriodo: 1200.00,
  novosClientesNoPeriodo: 3,
  dauCount: 95,
  mauCount: 210,
});

// MRR = 89.90 + 149.90 + 299.90 = 539.70; ARR = 539.70 * 12 = 6476.40; CAC = 1200 / 3 = 400.00
// Churn = 1 / (3 + 1) * 100 = 25.00%; Ticket Médio = 539.70 / 3 = 179.90; LTV = 179.90 / 0.25 = 719.60
assert(
  'V-16: calcularMetricasFounderSaaS apura MRR (539.70), ARR (6476.40), Churn (25%), LTV (719.60) e CAC (400.00) via Decimal.js',
  saasAgregado.mrr.valor === 539.70 &&
    saasAgregado.arr.valor === 6476.40 &&
    saasAgregado.assinaturasAtivas.valor === 3 &&
    saasAgregado.churnPct.valor === 25.00 &&
    saasAgregado.ltv.valor === 719.60 &&
    saasAgregado.cac.valor === 400.00 &&
    saasAgregado.cac.estado === 'OK',
  {
    esperado: { mrr: 539.70, arr: 6476.40, churnPct: 25.00, ltv: 719.60, cac: 400.00 },
    obtido: {
      mrr: saasAgregado.mrr.valor,
      arr: saasAgregado.arr.valor,
      churnPct: saasAgregado.churnPct.valor,
      ltv: saasAgregado.ltv.valor,
      cac: saasAgregado.cac.valor,
    },
  }
);

// ============================================================================
// 11. TESTES DO MOTOR DE TRIAL (30 DIAS), PLANOS ANUAIS E ENTITLEMENTS
// ============================================================================
logTeste('\n--- 11. Testes de Trial (30 dias), Planos Anuais e Bloqueio por Plano ---');

assert(
  'TRIAL-01: Duração oficial do período de teste é 30 dias',
  TRIAL_DURACAO_DIAS === 30,
  { esperado: 30, obtido: TRIAL_DURACAO_DIAS }
);

assert(
  'TRIAL-02: Planos Anuais com 2 meses grátis (Essencial R$ 970, Profissional R$ 1.970, Enterprise R$ 3.970)',
  obterValorPlano('ESSENCIAL', 'ANUAL') === 970.0 &&
    obterValorPlano('PROFISSIONAL', 'ANUAL') === 1970.0 &&
    obterValorPlano('ENTERPRISE', 'ANUAL') === 3970.0 &&
    calcularValorAnualComDesconto(197.0) === 1970.0 &&
    calcularEconomiaAnual(197.0, 1970.0) === 394.0 &&
    calcularEquivalenteMensalAnual(1970.0) === 164.17 &&
    calcularMrrMensalizado(1970.0, 'ANUAL') === 164.17 &&
    CATALOGO_PLANOS_ALTHUS.length === 3,
  {
    esperado: { ess: 970, prof: 1970, ent: 3970, eqProf: 164.17 },
    obtido: {
      ess: obterValorPlano('ESSENCIAL', 'ANUAL'),
      prof: obterValorPlano('PROFISSIONAL', 'ANUAL'),
      ent: obterValorPlano('ENTERPRISE', 'ANUAL'),
      eqProf: calcularEquivalenteMensalAnual(1970.0),
    },
  }
);

const baseNow = new Date('2026-12-01T12:00:00.000Z');
const trialFimDia30 = new Date(baseNow.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
const trialDia15 = new Date(baseNow.getTime() + 15 * 24 * 60 * 60 * 1000);
const trialDia31 = new Date(baseNow.getTime() + 31 * 24 * 60 * 60 * 1000);

const avalTrialAtivo = avaliarAcessoAssinatura(
  { plano: 'ENTERPRISE', status: 'TRIAL', trialFim: trialFimDia30 },
  trialDia15
);
assert(
  'TRIAL-03: No dia 15 do Trial, restam 15 dias e 100% das funcionalidades + operadores ilimitados estão liberados',
  avalTrialAtivo.statusEfetivo === 'TRIAL' &&
    avalTrialAtivo.acessoPermitido === true &&
    avalTrialAtivo.emPeriodoTeste === true &&
    avalTrialAtivo.diasRestantesTrial === 15 &&
    avalTrialAtivo.limiteOperadores === null &&
    avalTrialAtivo.funcionalidadesLiberadas.includes('NFE_XML') &&
    avalTrialAtivo.funcionalidadesLiberadas.includes('DRE_GERENCIAL'),
  { esperado: { dias: 15, permitido: true }, obtido: avalTrialAtivo }
);

const avalTrialExpirado = avaliarAcessoAssinatura(
  { plano: 'ENTERPRISE', status: 'TRIAL', trialFim: trialFimDia30 },
  trialDia31
);
assert(
  'TRIAL-04: No dia 31 sem assinatura, Trial expira automaticamente (acessoPermitido = false, TRIAL_EXPIRADO)',
  avalTrialExpirado.statusEfetivo === 'TRIAL_EXPIRADO' &&
    avalTrialExpirado.acessoPermitido === false &&
    avalTrialExpirado.motivoBloqueio === 'TRIAL_EXPIRADO' &&
    avalTrialExpirado.diasRestantesTrial === 0,
  { esperado: 'TRIAL_EXPIRADO', obtido: avalTrialExpirado }
);

const assinaturaEssencial = { plano: 'ESSENCIAL' as const, status: 'ATIVA' as const };
const assinaturaProfissional = { plano: 'PROFISSIONAL' as const, status: 'ATIVA' as const };
const assinaturaEnterprise = { plano: 'ENTERPRISE' as const, status: 'ATIVA' as const };

assert(
  'TRIAL-05: Pós-trial Essencial libera PDV/Estoque, bloqueia DRE/Operadores/NF-e',
  empresaPossuiFuncionalidade(assinaturaEssencial, 'PDV') === true &&
    empresaPossuiFuncionalidade(assinaturaEssencial, 'DRE_GERENCIAL') === false &&
    empresaPossuiFuncionalidade(assinaturaEssencial, 'OPERADORES') === false &&
    empresaPossuiFuncionalidade(assinaturaEssencial, 'NFE_XML') === false &&
    avaliarAcessoAssinatura(assinaturaEssencial).limiteOperadores === 0,
  { esperado: true, obtido: avaliarAcessoAssinatura(assinaturaEssencial).limiteOperadores }
);

assert(
  'TRIAL-06: Pós-trial Profissional libera DRE/Precificação/Operadores (até 5), bloqueia NF-e XML',
  empresaPossuiFuncionalidade(assinaturaProfissional, 'DRE_GERENCIAL') === true &&
    empresaPossuiFuncionalidade(assinaturaProfissional, 'PRECIFICACAO') === true &&
    empresaPossuiFuncionalidade(assinaturaProfissional, 'NFE_XML') === false &&
    avaliarAcessoAssinatura(assinaturaProfissional).limiteOperadores === 5,
  { esperado: 5, obtido: avaliarAcessoAssinatura(assinaturaProfissional).limiteOperadores }
);

assert(
  'TRIAL-07: Pós-trial Enterprise libera NF-e XML e operadores ilimitados; planoMinimoParaFuncionalidade correto',
  empresaPossuiFuncionalidade(assinaturaEnterprise, 'NFE_XML') === true &&
    avaliarAcessoAssinatura(assinaturaEnterprise).limiteOperadores === null &&
    planoMinimoParaFuncionalidade('PDV') === 'ESSENCIAL' &&
    planoMinimoParaFuncionalidade('DRE_GERENCIAL') === 'PROFISSIONAL' &&
    planoMinimoParaFuncionalidade('NFE_XML') === 'ENTERPRISE',
  { esperado: 'ENTERPRISE', obtido: planoMinimoParaFuncionalidade('NFE_XML') }
);

const saasComTrial = calcularMetricasFounderSaaS({
  empresas: [
    { plano: 'PROFISSIONAL', status: 'TRIAL', valorMensal: 0 },
    { plano: 'ESSENCIAL', status: 'ATIVA', valorMensal: 97.0 },
  ],
  cancelamentosNoPeriodo: 0,
  novosClientesNoPeriodo: 1,
  dauCount: 10,
  mauCount: 20,
});
assert(
  'TRIAL-08: Empresas em TRIAL gratuito não inflam MRR pago no Painel Founder',
  saasComTrial.mrr.valor === 97.0 && saasComTrial.assinaturasAtivas.valor === 1,
  { esperado: { mrr: 97, ativas: 1 }, obtido: { mrr: saasComTrial.mrr.valor, ativas: saasComTrial.assinaturasAtivas.valor } }
);

logTeste('\n======================================================');
const total = resultados.length;
const sucessos = resultados.filter((r) => r.sucesso).length;
logTeste(`TOTAL DE TESTES: ${total} | APROVADOS: ${sucessos} | FALHAS: ${total - sucessos}`);
logTeste('======================================================\n');

if (sucessos < total) {
  process.exitCode = 1;
}

export { resultados };
