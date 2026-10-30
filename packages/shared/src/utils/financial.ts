/**
 * ALTHUS by DATALIS — Utilitários de Integridade e Formatação Financeira
 * Conformidade estrita com a regra: integridade-e-validacao-de-dados-financeiros
 * - Aritmética exclusivamente com Decimal.js para evitar perda de precisão
 * - Formatação em moeda brasileira (pt-BR / R$)
 * - Validação e rejeição de entradas negativas em receitas e inconsistências em despesas
 */

import Decimal from 'decimal.js';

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
