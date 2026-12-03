/**
 * ALTHUS by DATALIS — Utilitários de Integridade e Formatação Financeira
 * Conformidade estrita com a regra: integridade-e-validacao-de-dados-financeiros
 * - Aritmética exclusivamente com Decimal.js para evitar perda de precisão
 * - Formatação em moeda brasileira (pt-BR / R$)
 * - Validação e rejeição de entradas negativas em receitas e inconsistências em despesas
 */

import { Decimal } from 'decimal.js';

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const percentFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

/**
 * Converte valor numérico, Decimal ou string para representação em moeda (R$ 1.250,00).
 * Sempre respeita o locale pt-BR.
 */
export function formatBRL(valor: number | Decimal | string | null | undefined): string {
  if (valor === null || valor === undefined || valor === '') {
    return brlFormatter.format(0);
  }

  try {
    const num = valor instanceof Decimal ? valor.toNumber() : Number(valor);
    if (isNaN(num)) {
      return brlFormatter.format(0);
    }
    return brlFormatter.format(num);
  } catch {
    return brlFormatter.format(0);
  }
}

/**
 * Formata percentual respeitando o locale pt-BR (ex: 15,5%).
 */
export function formatPercent(valor: number | Decimal | string | null | undefined, casas = 1): string {
  if (valor === null || valor === undefined || valor === '') {
    return '0,0%';
  }
  const num = valor instanceof Decimal ? valor.toNumber() : Number(valor);
  if (isNaN(num)) {
    return '0,0%';
  }
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  }).format(num) + '%';
}

/**
 * Converte string no padrão brasileiro (ex: '1.250,50' ou 'R$ 1.250,50') para número Decimal.
 */
export function parseBRL(texto: string): Decimal {
  if (!texto || typeof texto !== 'string') {
    return new Decimal(0);
  }

  // Remove símbolos monetários e espaços
  let limpo = texto.replace(/[R$\s]/g, '').trim();

  // Se possui pontos e vírgulas (ex: 1.250,50), remove pontos de milhar e substitui vírgula por ponto
  if (limpo.includes(',') && limpo.includes('.')) {
    limpo = limpo.replace(/\./g, '').replace(',', '.');
  } else if (limpo.includes(',')) {
    // Apenas vírgula decimal (ex: 1250,50)
    limpo = limpo.replace(',', '.');
  }

  try {
    const d = new Decimal(limpo);
    return d.isNaN() ? new Decimal(0) : d;
  } catch {
    return new Decimal(0);
  }
}

/**
 * Valida entrada de receita. Rejeita valores negativos.
 */
export function validarValorReceita(valor: number | Decimal): void {
  const d = new Decimal(valor);
  if (d.isNegative()) {
    throw new Error('Validação Financeira: O valor da receita não pode ser negativo.');
  }
}

/**
 * Valida entrada de despesa. Rejeita valores <= 0 ou nulos.
 */
export function validarValorDespesa(valor: number | Decimal): void {
  const d = new Decimal(valor);
  if (d.lte(0)) {
    throw new Error('Validação Financeira: O valor da despesa deve ser estritamente maior que zero.');
  }
}

/**
 * Arredonda valor financeiro para 2 casas decimais (ROUND_HALF_UP).
 */
export function roundCurrency(val: number | Decimal): number {
  return new Decimal(val).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

/**
 * Realiza cálculo seguro de saldo de caixa com Decimal.js
 */
export function calcularSaldoCaixa(
  saldoInicial: number | Decimal,
  entradas: Array<number | Decimal>,
  saidas: Array<number | Decimal>
): number {
  let total = new Decimal(saldoInicial);

  for (const ent of entradas) {
    const dEnt = new Decimal(ent);
    validarValorReceita(dEnt);
    total = total.plus(dEnt);
  }

  for (const sai of saidas) {
    const dSai = new Decimal(sai);
    validarValorDespesa(dSai);
    total = total.minus(dSai);
  }

  return roundCurrency(total);
}

/**
 * Calcula o valor bruto e líquido de um item de venda usando Decimal.js
 */
export function calcularTotalItemVenda(
  quantidade: number | Decimal,
  precoUnitario: number | Decimal,
  descontoItem: number | Decimal = 0
): { valorBrutoItem: number; valorLiquidoItem: number } {
  const dQtd = new Decimal(quantidade);
  const dPreco = new Decimal(precoUnitario);
  const dDesc = new Decimal(descontoItem || 0);

  validarValorReceita(dPreco);
  validarValorReceita(dDesc);

  const bruto = dQtd.times(dPreco).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const liquido = Decimal.max(0, bruto.minus(dDesc)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    valorBrutoItem: bruto.toNumber(),
    valorLiquidoItem: liquido.toNumber(),
  };
}

/**
 * Calcula o dinheiro esperado e a diferença (quebra/sobra) no fechamento de caixa com Decimal.js
 */
export function calcularQuebraFechamentoCaixa(
  fundoTrocoInformado: number | Decimal,
  totalVendasDinheiro: number | Decimal,
  dinheiroContado: number | Decimal,
  totalSaidasDinheiro: number | Decimal = 0
): { dinheiroEsperado: number; diferencaQuebra: number } {
  const dFundo = new Decimal(fundoTrocoInformado || 0);
  const dVendas = new Decimal(totalVendasDinheiro || 0);
  const dContado = new Decimal(dinheiroContado || 0);
  const dSaidas = new Decimal(totalSaidasDinheiro || 0);

  validarValorReceita(dFundo);
  validarValorReceita(dVendas);
  validarValorReceita(dContado);
  validarValorReceita(dSaidas);

  const esperado = dFundo.plus(dVendas).minus(dSaidas).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const diferenca = dContado.minus(esperado).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    dinheiroEsperado: esperado.toNumber(),
    diferencaQuebra: diferenca.toNumber(),
  };
}

/**
 * Calcula a amortização parcial ou total de um título a receber (fiado) com Decimal.js
 */
export function calcularAmortizacaoTitulo(
  saldoAtual: number | Decimal,
  valorRecebido: number | Decimal
): { novoSaldoRestante: number; novoStatus: 'PAGO_PARCIAL' | 'PAGO_TOTAL' } {
  const dSaldo = new Decimal(saldoAtual);
  const dRecebido = new Decimal(valorRecebido);

  validarValorReceita(dSaldo);
  if (dRecebido.lte(0) || dRecebido.gt(dSaldo)) {
    throw new Error(
      `Valor de recebimento inválido (${formatBRL(dRecebido)}). Saldo devedor: ${formatBRL(dSaldo)}.`
    );
  }

  const novoSaldo = dSaldo.minus(dRecebido).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return {
    novoSaldoRestante: novoSaldo.toNumber(),
    novoStatus: novoSaldo.isZero() ? 'PAGO_TOTAL' : 'PAGO_PARCIAL',
  };
}

/**
 * Estrutura de formatação fluida para o componente de números em cards (V-08).
 * Garante que valores grandes sejam abreviados (R$ 1,2 mil; R$ 3,4 mi; R$ 9,9 bi)
 * preservando o valor completo para dica (tooltip) e leitor de tela.
 */
export interface FormattedCompactCurrency {
  /** Sinal explícito para negativos ('−' ou '') */
  sign: string;
  /** Unidade monetária ('R$') */
  unit: string;
  /** Parte numérica principal + sufixo abreviado (ex: '1,2 mil', '3,4 mi', '12.345,67') */
  numericText: string;
  /** Texto compacto completo (ex: '−R$ 12.345,67' ou 'R$ 3,4 mi') */
  compactFull: string;
  /** Valor completo formatado em pt-BR para tooltip e leitor de tela (ex: '−R$ 12.345,67' ou 'R$ 3.400.000,00') */
  fullTooltip: string;
  /** Indica se é negativo */
  isNegative: boolean;
  /** Indica se foi abreviado */
  isAbbreviated: boolean;
}

/**
 * Formata valor monetário de forma abreviada para cards (V-08) usando exclusivamente Decimal.js.
 * - Extremos suportados: R$ 0,00, −R$ 12.345,67, R$ 1,2 mil, R$ 3,4 mi, R$ 9.999.999.999,99
 */
export function formatCompactBRL(
  valor: number | Decimal | string | null | undefined,
  abbreviateThreshold = 100000
): FormattedCompactCurrency {
  let d = new Decimal(0);
  try {
    if (valor !== null && valor !== undefined && valor !== '') {
      d = new Decimal(valor);
      if (d.isNaN()) d = new Decimal(0);
    }
  } catch {
    d = new Decimal(0);
  }

  const isNegative = d.isNegative() && !d.isZero();
  const abs = d.abs();
  const sign = isNegative ? '−' : '';
  const unit = 'R$';

  const absFormatted = brlFormatter.format(abs.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber());
  // Extrai apenas os dígitos formatados sem o prefixo R$
  const rawDigits = absFormatted.replace(/^R\$\s?/, '').trim();
  const fullTooltip = isNegative ? `−R$ ${rawDigits}` : `R$ ${rawDigits}`;

  const dec1Formatter = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  if (abs.gte(1_000_000_000)) {
    const bi = abs.div(1_000_000_000).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
    const numText = `${dec1Formatter.format(bi)} bi`;
    return {
      sign,
      unit,
      numericText: numText,
      compactFull: `${sign}${unit} ${numText}`,
      fullTooltip,
      isNegative,
      isAbbreviated: true,
    };
  }

  if (abs.gte(1_000_000)) {
    const mi = abs.div(1_000_000).toDecimalPlaces(1, Decimal.ROUND_HALF_UP).toNumber();
    const numText = `${dec1Formatter.format(mi)} mi`;
    return {
      sign,
      unit,
      numericText: numText,
      compactFull: `${sign}${unit} ${numText}`,
      fullTooltip,
      isNegative,
      isAbbreviated: true,
    };
  }

  if (abs.gte(abbreviateThreshold)) {
    const mil = abs.div(1_000).toDecimalPlaces(1, Decimal.ROUND_HALF_UP).toNumber();
    const numText = `${dec1Formatter.format(mil)} mil`;
    return {
      sign,
      unit,
      numericText: numText,
      compactFull: `${sign}${unit} ${numText}`,
      fullTooltip,
      isNegative,
      isAbbreviated: true,
    };
  }

  return {
    sign,
    unit,
    numericText: rawDigits,
    compactFull: `${sign}${unit} ${rawDigits}`,
    fullTooltip,
    isNegative,
    isAbbreviated: false,
  };
}

/**
 * Converte valores em centavos vindos de gateways de pagamento (ex: Stripe amount_paid)
 * para Reais usando estritamente Decimal.js (rejeita entradas negativas ou inválidas).
 */
export function converterCentavosGateway(centavos: number | string | Decimal): number {
  let dCentavos: Decimal;
  try {
    dCentavos = new Decimal(centavos);
  } catch {
    throw new Error('Validação Financeira: Valor em centavos inválido recebido do gateway.');
  }

  if (dCentavos.isNaN() || !dCentavos.isFinite()) {
    throw new Error('Validação Financeira: Valor em centavos inválido recebido do gateway.');
  }

  validarValorReceita(dCentavos);
  return roundCurrency(dCentavos.div(100));
}

export { Decimal };
