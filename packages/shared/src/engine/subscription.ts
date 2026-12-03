/**
 * ALTHUS by DATALIS — Motor de Assinaturas, Trial de 30 Dias e Entitlements por Plano
 *
 * Regras de Negócio e Conformidade:
 * - Teste grátis de 30 dias (Opção A — sem cartão no cadastro) com 100% das funcionalidades liberadas
 * - Bloqueio por plano após o término do trial (Essencial, Profissional, Enterprise)
 * - Preços Mensal e Anual (2 meses grátis / ~16,67% OFF) calculados exclusivamente com Decimal.js
 * - Preservação total de dados no downgrade ou expiração (nunca exclui dados — Regra 1)
 */

import {
  AssinaturaDTO,
  AvaliacaoAssinaturaDTO,
  FeatureKey,
  PeriodicidadePlano,
  PlanoAssinatura,
  StatusAssinatura,
} from '../types/index.js';
import { Decimal, roundCurrency } from '../utils/financial.js';

export const TRIAL_DURACAO_DIAS = 30;
export const CARENCIA_INADIMPLENCIA_DIAS = 5;
export const MESES_COBRADOS_PLANO_ANUAL = 10; // 2 meses grátis (~16,67% OFF)

export interface DefinicaoPlanoCatalogo {
  codigo: PlanoAssinatura;
  nome: string;
  descricao: string;
  destaque?: boolean;
  valorMensal: number;
  valorAnual: number;
  valorMensalEquivalenteAnual: number;
  economiaAnual: number;
  descontoAnualPercentual: number;
  limiteOperadores: number | null; // null = ilimitado
  recursosResumo: string[];
}

export const TODAS_FUNCIONALIDADES: FeatureKey[] = [
  'PDV',
  'PRODUTOS_ESTOQUE',
  'CLIENTES',
  'DADOS_EMISSAO',
  'CAIXA_DESPESAS',
  'DASHBOARD_ESSENCIAL',
  'CENTRAL_AJUDA',
  'OPERADORES',
  'DRE_GERENCIAL',
  'PRECIFICACAO',
  'CONTAS_RECEBER',
  'DEVOLUCOES',
  'COMPRAS',
  'ACADEMY',
  'IA_INSIGHTS',
  'NFE_XML',
  'IMPORTACAO_LOTE',
  'MULTI_LOJAS',
  'AUDITORIA_ESTENDIDA',
];

const FUNCIONALIDADES_ESSENCIAL: FeatureKey[] = [
  'PDV',
  'PRODUTOS_ESTOQUE',
  'CLIENTES',
  'DADOS_EMISSAO',
  'CAIXA_DESPESAS',
  'DASHBOARD_ESSENCIAL',
  'CENTRAL_AJUDA',
];

const FUNCIONALIDADES_PROFISSIONAL: FeatureKey[] = [
  ...FUNCIONALIDADES_ESSENCIAL,
  'OPERADORES',
  'DRE_GERENCIAL',
  'PRECIFICACAO',
  'CONTAS_RECEBER',
  'DEVOLUCOES',
  'COMPRAS',
  'ACADEMY',
  'IA_INSIGHTS',
];

const FUNCIONALIDADES_ENTERPRISE: FeatureKey[] = [
  ...FUNCIONALIDADES_PROFISSIONAL,
  'NFE_XML',
  'IMPORTACAO_LOTE',
  'MULTI_LOJAS',
  'AUDITORIA_ESTENDIDA',
];

export const MATRIZ_FUNCIONALIDADES_POR_PLANO: Record<PlanoAssinatura, FeatureKey[]> = {
  ESSENCIAL: FUNCIONALIDADES_ESSENCIAL,
  PROFISSIONAL: FUNCIONALIDADES_PROFISSIONAL,
  ENTERPRISE: FUNCIONALIDADES_ENTERPRISE,
};

export const LIMITE_OPERADORES_POR_PLANO: Record<PlanoAssinatura, number | null> = {
  ESSENCIAL: 0,
  PROFISSIONAL: 5,
  ENTERPRISE: null,
};

export function calcularValorAnualComDesconto(valorMensal: number): number {
  return roundCurrency(new Decimal(valorMensal).mul(MESES_COBRADOS_PLANO_ANUAL));
}

export function calcularEquivalenteMensalAnual(valorAnual: number): number {
  return roundCurrency(new Decimal(valorAnual).div(12));
}

export function calcularEconomiaAnual(valorMensal: number, valorAnual: number): number {
  const totalSemDesconto = new Decimal(valorMensal).mul(12);
  return roundCurrency(Decimal.max(0, totalSemDesconto.minus(valorAnual)));
}

export function calcularDescontoAnualPercentual(valorMensal: number, valorAnual: number): number {
  const totalSemDesconto = new Decimal(valorMensal).mul(12);
  if (totalSemDesconto.lte(0)) return 0;
  return totalSemDesconto
    .minus(valorAnual)
    .div(totalSemDesconto)
    .mul(100)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
    .toNumber();
}

export function calcularMrrMensalizado(
  valorCobranca: number,
  periodicidade: PeriodicidadePlano = 'MENSAL'
): number {
  const d = new Decimal(valorCobranca);
  if (periodicidade === 'ANUAL') {
    return roundCurrency(d.div(12));
  }
  return roundCurrency(d);
}

function criarDefinicaoPlano(
  codigo: PlanoAssinatura,
  nome: string,
  descricao: string,
  valorMensal: number,
  recursosResumo: string[],
  destaque = false
): DefinicaoPlanoCatalogo {
  const valorAnual = calcularValorAnualComDesconto(valorMensal);
  return {
    codigo,
    nome,
    descricao,
    destaque,
    valorMensal: roundCurrency(valorMensal),
    valorAnual,
    valorMensalEquivalenteAnual: calcularEquivalenteMensalAnual(valorAnual),
    economiaAnual: calcularEconomiaAnual(valorMensal, valorAnual),
    descontoAnualPercentual: calcularDescontoAnualPercentual(valorMensal, valorAnual),
    limiteOperadores: LIMITE_OPERADORES_POR_PLANO[codigo],
    recursosResumo,
  };
}

export const CATALOGO_PLANOS_ALTHUS: DefinicaoPlanoCatalogo[] = [
  criarDefinicaoPlano(
    'ESSENCIAL',
    'Plano Essencial',
    'PDV rápido, controle de estoque, cadastro de clientes, despesas e indicadores essenciais.',
    97.0,
    [
      'PDV nativo e comprovante não fiscal',
      'Produtos, variações e controle de estoque',
      'Clientes (LGPD), caixa e despesas',
      'Dashboard essencial e Central de Ajuda',
      '1 acesso Gestor (sem operadores extras)',
    ]
  ),
  criarDefinicaoPlano(
    'PROFISSIONAL',
    'Plano Profissional',
    'Gestão completa com operadores de caixa, DRE gerencial, precificação, fiado, compras e Academy.',
    197.0,
    [
      'Tudo do Plano Essencial',
      'Até 5 operadores de caixa com auditoria',
      'DRE gerencial, Capital de Giro e EBITDA',
      'Calculadora de precificação e IA & Insights',
      'Contas a receber (fiado), compras, devoluções e Academy',
    ],
    true
  ),
  criarDefinicaoPlano(
    'ENTERPRISE',
    'Plano Enterprise',
    'Operação avançada com importação de XML de NF-e, planilhas em lote, operadores ilimitados e suporte prioritário.',
    397.0,
    [
      'Tudo do Plano Profissional',
      'Operadores de caixa ilimitados',
      'Importação automática de XML de NF-e de compra',
      'Importação avançada de histórico por planilhas',
      'Multi-lojas, auditoria estendida e suporte prioritário',
    ]
  ),
];

export function obterPlanoCatalogo(plano: PlanoAssinatura): DefinicaoPlanoCatalogo {
  return (
    CATALOGO_PLANOS_ALTHUS.find((p) => p.codigo === plano) || CATALOGO_PLANOS_ALTHUS[1]
  );
}

export function obterValorPlano(
  plano: PlanoAssinatura,
  periodicidade: PeriodicidadePlano = 'MENSAL'
): number {
  const def = obterPlanoCatalogo(plano);
  return periodicidade === 'ANUAL' ? def.valorAnual : def.valorMensal;
}

export function calcularDataFimTrial(inicio: Date = new Date()): Date {
  return new Date(inicio.getTime() + TRIAL_DURACAO_DIAS * 24 * 60 * 60 * 1000);
}

/**
 * Avalia o estado efetivo de acesso da empresa (Trial de 30 dias vs. Pós-Trial por Plano).
 * Em período de TRIAL válido: 100% das funcionalidades e operadores ilimitados.
 * Após o TRIAL: acesso estritamente governado pelo plano contratado e status da assinatura.
 */
export function avaliarAcessoAssinatura(
  assinatura: Pick<
    AssinaturaDTO,
    'plano' | 'status' | 'trialFim' | 'gracePeriodFim'
  > | null | undefined,
  agora: Date = new Date()
): AvaliacaoAssinaturaDTO {
  if (!assinatura) {
    return {
      statusEfetivo: 'TRIAL_EXPIRADO',
      acessoPermitido: false,
      emPeriodoTeste: false,
      diasRestantesTrial: 0,
      motivoBloqueio: 'TRIAL_EXPIRADO',
      funcionalidadesLiberadas: ['CENTRAL_AJUDA'],
      limiteOperadores: 0,
    };
  }

  const agoraMs = agora.getTime();
  const trialFimDate = assinatura.trialFim ? new Date(assinatura.trialFim) : null;
  const trialFimMs = trialFimDate && !Number.isNaN(trialFimDate.getTime()) ? trialFimDate.getTime() : null;

  if (assinatura.status === 'TRIAL') {
    if (trialFimMs !== null && agoraMs <= trialFimMs) {
      const diffMs = Math.max(0, trialFimMs - agoraMs);
      const diasRestantes = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
      return {
        statusEfetivo: 'TRIAL',
        acessoPermitido: true,
        emPeriodoTeste: true,
        diasRestantesTrial: diasRestantes,
        trialFim: trialFimDate!.toISOString(),
        funcionalidadesLiberadas: [...TODAS_FUNCIONALIDADES],
        limiteOperadores: null,
      };
    }

    return {
      statusEfetivo: 'TRIAL_EXPIRADO',
      acessoPermitido: false,
      emPeriodoTeste: false,
      diasRestantesTrial: 0,
      trialFim: trialFimDate ? trialFimDate.toISOString() : undefined,
      motivoBloqueio: 'TRIAL_EXPIRADO',
      funcionalidadesLiberadas: ['CENTRAL_AJUDA'],
      limiteOperadores: 0,
    };
  }

  if (assinatura.status === 'TRIAL_EXPIRADO') {
    return {
      statusEfetivo: 'TRIAL_EXPIRADO',
      acessoPermitido: false,
      emPeriodoTeste: false,
      diasRestantesTrial: 0,
      trialFim: trialFimDate ? trialFimDate.toISOString() : undefined,
      motivoBloqueio: 'TRIAL_EXPIRADO',
      funcionalidadesLiberadas: ['CENTRAL_AJUDA'],
      limiteOperadores: 0,
    };
  }

  if (assinatura.status === 'ATIVA') {
    return {
      statusEfetivo: 'ATIVA',
      acessoPermitido: true,
      emPeriodoTeste: false,
      diasRestantesTrial: 0,
      trialFim: trialFimDate ? trialFimDate.toISOString() : undefined,
      funcionalidadesLiberadas: [...MATRIZ_FUNCIONALIDADES_POR_PLANO[assinatura.plano]],
      limiteOperadores: LIMITE_OPERADORES_POR_PLANO[assinatura.plano],
    };
  }

  if (assinatura.status === 'ATRASADA' || assinatura.status === 'INADIMPLENTE') {
    const graceDate = assinatura.gracePeriodFim ? new Date(assinatura.gracePeriodFim) : null;
    const dentroCarencia =
      !graceDate || Number.isNaN(graceDate.getTime()) || agoraMs <= graceDate.getTime();

    if (dentroCarencia) {
      return {
        statusEfetivo: assinatura.status,
        acessoPermitido: true,
        emPeriodoTeste: false,
        diasRestantesTrial: 0,
        funcionalidadesLiberadas: [...MATRIZ_FUNCIONALIDADES_POR_PLANO[assinatura.plano]],
        limiteOperadores: LIMITE_OPERADORES_POR_PLANO[assinatura.plano],
      };
    }

    return {
      statusEfetivo: 'SUSPENSA',
      acessoPermitido: false,
      emPeriodoTeste: false,
      diasRestantesTrial: 0,
      motivoBloqueio: 'ASSINATURA_SUSPENSA',
      funcionalidadesLiberadas: ['CENTRAL_AJUDA'],
      limiteOperadores: 0,
    };
  }

  const motivo: 'ASSINATURA_SUSPENSA' | 'ASSINATURA_CANCELADA' =
    assinatura.status === 'CANCELADA' ? 'ASSINATURA_CANCELADA' : 'ASSINATURA_SUSPENSA';

  return {
    statusEfetivo: assinatura.status as StatusAssinatura,
    acessoPermitido: false,
    emPeriodoTeste: false,
    diasRestantesTrial: 0,
    motivoBloqueio: motivo,
    funcionalidadesLiberadas: ['CENTRAL_AJUDA'],
    limiteOperadores: 0,
  };
}

export function empresaPossuiFuncionalidade(
  assinatura: Pick<AssinaturaDTO, 'plano' | 'status' | 'trialFim' | 'gracePeriodFim'> | null | undefined,
  feature: FeatureKey,
  agora: Date = new Date()
): boolean {
  const avaliacao = avaliarAcessoAssinatura(assinatura, agora);
  if (!avaliacao.acessoPermitido) {
    return feature === 'CENTRAL_AJUDA';
  }
  return avaliacao.funcionalidadesLiberadas.includes(feature);
}

export function planoMinimoParaFuncionalidade(feature: FeatureKey): PlanoAssinatura {
  if (MATRIZ_FUNCIONALIDADES_POR_PLANO.ESSENCIAL.includes(feature)) return 'ESSENCIAL';
  if (MATRIZ_FUNCIONALIDADES_POR_PLANO.PROFISSIONAL.includes(feature)) return 'PROFISSIONAL';
  return 'ENTERPRISE';
}

