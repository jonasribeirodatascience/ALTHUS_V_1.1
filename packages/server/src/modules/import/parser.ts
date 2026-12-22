/**
 * ALTHUS by DATALIS — Motor Inteligente de Importação de Planilhas (F-12 e F-15)
 *
 * Suporte completo a:
 * - Planilhas padronizadas ALTHUS (.csv UTF-8 com ';' e Excel .xlsx / .xls)
 * - Planilhas externas de outros PDVs, ERPs ou controles em Excel via detecção automática de colunas
 * - 3 domínios que alimentam todo o sistema: PRODUTOS, VENDAS e DESPESAS
 * - Precisão financeira estrita com Decimal.js (roundCurrency) e relatório de linhas rejeitadas
 */

import { parse as parseCsv } from 'csv-parse/sync';
import * as xlsx from 'xlsx';
import {
  CategoriaDespesa,
  Decimal,
  StatusDespesa,
  TipoDespesa,
  UnidadeMedida,
  roundCurrency,
} from '@althus/shared';

export type TipoImportacaoPlanilha = 'PRODUTOS' | 'VENDAS' | 'DESPESAS';

export interface ColunaDetectada {
  indice: number;
  nome: string;
  exemploValor: string;
}

export interface PreviaArquivo {
  nomeArquivo: string;
  totalLinhas: number;
  colunas: ColunaDetectada[];
  linhasExemplo: Record<string, string>[];
  sugestaoMapeamento?: Record<string, string>;
}

export interface MapeamentoColunasVenda {
  colunaDataHora: string;
  colunaItem?: string;
  colunaCodigoBarras?: string;
  colunaTamanho?: string;
  colunaCor?: string;
  colunaQuantidade?: string;
  colunaValorUnitario?: string;
  colunaValorTotal: string;
  colunaDesconto?: string;
  colunaFormaPagamento?: string;
  colunaSituacao?: string;
  apenasTotaisDiarios?: boolean;
}

export interface MapeamentoColunasProduto {
  colunaNome: string;
  colunaCategoria?: string;
  colunaCodigoBarras?: string;
  colunaUnidade?: string;
  colunaCustoUnitario?: string;
  colunaPrecoVenda: string;
  colunaEstoqueAtual?: string;
  colunaEstoqueMinimo?: string;
}

export interface MapeamentoColunasDespesa {
  colunaDescricao: string;
  colunaTipo?: string;
  colunaCategoria?: string;
  colunaValor: string;
  colunaDataCompetencia?: string;
  colunaDataVencimento: string;
  colunaStatus?: string;
  colunaDataPagamento?: string;
}

export interface LinhaVendaProcessada {
  linhaOriginal: number;
  dataHora: string;
  identificadorItem: string;
  codigoBarras?: string;
  tamanho?: string;
  cor?: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
  desconto: number;
  formaPagamento: 'DINHEIRO' | 'PIX' | 'DEBITO' | 'CREDITO' | 'A_PRAZO';
  situacao: string;
}

export interface LinhaProdutoProcessada {
  linhaOriginal: number;
  nome: string;
  categoria: string;
  codigoBarras?: string;
  unidade: UnidadeMedida;
  custoUnitario: number;
  precoVenda: number;
  estoqueAtual: number;
  estoqueMinimo: number;
}

export interface LinhaDespesaProcessada {
  linhaOriginal: number;
  descricao: string;
  tipo: TipoDespesa;
  categoria: CategoriaDespesa;
  valor: number;
  dataCompetencia: string;
  dataVencimento: string;
  status: StatusDespesa;
  dataPagamento?: string;
}

export interface LinhaRejeitada {
  linhaOriginal: number;
  conteudoLinha: Record<string, string>;
  motivo: string;
}

export interface ResultadoProcessamentoImportacao {
  linhasValidas: LinhaVendaProcessada[];
  linhasRejeitadas: LinhaRejeitada[];
  totalFaturamentoValido: number;
  totalDescontosValido: number;
}

export interface ResultadoProcessamentoProdutos {
  linhasValidas: LinhaProdutoProcessada[];
  linhasRejeitadas: LinhaRejeitada[];
  valorTotalEstoqueValido: number;
}

export interface ResultadoProcessamentoDespesas {
  linhasValidas: LinhaDespesaProcessada[];
  linhasRejeitadas: LinhaRejeitada[];
  totalDespesasValido: number;
}

export function normalizarTextoComparacao(str: string): string {
  return String(str || '')
    .replace(/^\uFEFF/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * Converte valor numérico em string (ex: "R$ 1.250,50", "1250,50", "1,250.50") com precisão Decimal.js
 */
export function converterParaNumero(val: unknown, decimals = 2): number {
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return 0;
    return decimals === 2
      ? roundCurrency(val)
      : new Decimal(val).toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toNumber();
  }
  if (val === null || val === undefined) return 0;

  let str = String(val)
    .trim()
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '');

  if (!str) return 0;

  const negativo = str.startsWith('(') && str.endsWith(')');
  if (negativo) str = str.slice(1, -1);

  if (str.includes(',') && str.includes('.')) {
    const ultimaVirgula = str.lastIndexOf(',');
    const ultimoPonto = str.lastIndexOf('.');
    if (ultimaVirgula > ultimoPonto) {
      // Padrão BR: 1.250,50
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      // Padrão US: 1,250.50
      str = str.replace(/,/g, '');
    }
  } else if (str.includes(',')) {
    str = str.replace(',', '.');
  }

  str = str.replace(/[^0-9.-]/g, '');
  if (!str || str === '-' || str === '.') return 0;

  try {
    let d = new Decimal(str);
    if (!d.isFinite()) return 0;
    if (negativo && d.gt(0)) d = d.neg();
    return decimals === 2
      ? roundCurrency(d)
      : d.toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toNumber();
  } catch {
    return 0;
  }
}

/**
 * Normaliza datas em formato BR (DD/MM/YYYY), ISO (YYYY-MM-DD), MM/YYYY ou número serial do Excel
 */
export function normalizarDataPlanilha(raw: unknown): { ymd: string; iso: string } | null {
  if (raw === null || raw === undefined) return null;

  // Número serial do Excel (ex: 46012)
  if (typeof raw === 'number' && raw > 25000 && raw < 80000) {
    const ms = Math.round((raw - 25569) * 86400 * 1000);
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      const ymd = d.toISOString().substring(0, 10);
      return { ymd, iso: `${ymd}T12:00:00.000Z` };
    }
  }

  const str = String(raw).trim();
  if (!str) return null;

  // Serial numérico vindo como string
  if (/^\d{5}(\.\d+)?$/.test(str)) {
    const serial = Number(str);
    if (serial > 25000 && serial < 80000) {
      const ms = Math.round((serial - 25569) * 86400 * 1000);
      const d = new Date(ms);
      if (!Number.isNaN(d.getTime())) {
        const ymd = d.toISOString().substring(0, 10);
        return { ymd, iso: `${ymd}T12:00:00.000Z` };
      }
    }
  }

  // Formato YYYY-MM-DD ou ISO
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}:\d{2}(?::\d{2})?))?/);
  if (isoMatch) {
    const [, ano, mes, dia, horaRaw] = isoMatch;
    const hora = horaRaw ? (horaRaw.length === 5 ? `${horaRaw}:00` : horaRaw) : '12:00:00';
    const ymd = `${ano}-${mes}-${dia}`;
    const check = new Date(`${ymd}T${hora}.000Z`);
    if (!Number.isNaN(check.getTime())) {
      return { ymd, iso: check.toISOString() };
    }
  }

  // Formato YYYY-MM (competência)
  const ymMatch = str.match(/^(\d{4})-(\d{2})$/);
  if (ymMatch) {
    const ymd = `${ymMatch[1]}-${ymMatch[2]}-01`;
    return { ymd, iso: `${ymd}T12:00:00.000Z` };
  }

  // Formato MM/YYYY (competência BR)
  const myMatch = str.match(/^(\d{1,2})\/(\d{4})$/);
  if (myMatch) {
    const mes = myMatch[1].padStart(2, '0');
    const ymd = `${myMatch[2]}-${mes}-01`;
    return { ymd, iso: `${ymd}T12:00:00.000Z` };
  }

  // Formato DD/MM/YYYY ou DD-MM-YYYY (com hora opcional)
  const brMatch = str.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:[\sT]+(\d{1,2}:\d{2}(?::\d{2})?))?/
  );
  if (brMatch) {
    const dia = brMatch[1].padStart(2, '0');
    const mes = brMatch[2].padStart(2, '0');
    const anoRaw = brMatch[3];
    const ano = anoRaw.length === 2 ? `20${anoRaw}` : anoRaw;
    let hora = brMatch[4] || '12:00:00';
    if (hora.length === 4) hora = `0${hora}:00`;
    else if (hora.length === 5) hora = `${hora}:00`;

    const ymd = `${ano}-${mes}-${dia}`;
    const check = new Date(`${ymd}T${hora}.000Z`);
    if (!Number.isNaN(check.getTime()) && Number(mes) >= 1 && Number(mes) <= 12 && Number(dia) <= 31) {
      return { ymd, iso: check.toISOString() };
    }
  }

  const fallback = new Date(str);
  if (!Number.isNaN(fallback.getTime())) {
    const ymd = fallback.toISOString().substring(0, 10);
    return { ymd, iso: fallback.toISOString() };
  }

  return null;
}

export function normalizarFormaPagamento(
  raw: string
): 'DINHEIRO' | 'PIX' | 'DEBITO' | 'CREDITO' | 'A_PRAZO' {
  const n = normalizarTextoComparacao(raw);
  if (n.includes('pix')) return 'PIX';
  if (n.includes('debito') || n.includes('deb')) return 'DEBITO';
  if (n.includes('credito') || n.includes('cred') || n.includes('cartao')) return 'CREDITO';
  if (n.includes('prazo') || n.includes('fiado') || n.includes('crediario') || n.includes('boleto')) {
    return 'A_PRAZO';
  }
  return 'DINHEIRO';
}

export function normalizarCategoriaDespesa(raw: string): CategoriaDespesa {
  const n = normalizarTextoComparacao(raw);
  if (!n) return 'OUTRAS';
  if (n.includes('mercador') || n.includes('fornec') || n.includes('compra') || n.includes('estoq')) {
    return 'MERCADORIA';
  }
  if (n.includes('pessoal') || n.includes('salar') || n.includes('folha') || n.includes('funcion')) {
    return 'PESSOAL';
  }
  if (n.includes('alug') || n.includes('condom') || n.includes('imovel')) return 'ALUGUEL';
  if (n.includes('energ') || n.includes('luz') || n.includes('agua') || n.includes('inter') || n.includes('telef')) {
    return 'ENERGIA_AGUA';
  }
  if (n.includes('taxa') && (n.includes('cart') || n.includes('maquin') || n.includes('pix'))) {
    return 'TAXAS_CARTAO';
  }
  if (n.includes('embal') || n.includes('sacol') || n.includes('caixa')) return 'EMBALAGEM';
  if (n.includes('frete') || n.includes('entreg') || n.includes('motoboy') || n.includes('transp')) {
    return 'FRETE';
  }
  if (n.includes('manut') || n.includes('consert') || n.includes('reparo') || n.includes('limpez')) {
    return 'MANUTENCAO';
  }
  if (n.includes('impost') || n.includes('das') || n.includes('simples') || n.includes('tribut') || n.includes('taxa')) {
    return 'IMPOSTOS_TAXAS';
  }
  if (n.includes('retirad') || n.includes('pro_lab') || n.includes('prolab') || n.includes('dono')) {
    return 'RETIRADA_DONO';
  }
  return 'OUTRAS';
}

export function normalizarTipoDespesa(raw: string, categoria: CategoriaDespesa): TipoDespesa {
  const n = normalizarTextoComparacao(raw);
  if (n.includes('fix')) return 'FIXA';
  if (n.includes('var')) return 'VARIAVEL';
  if (
    categoria === 'MERCADORIA' ||
    categoria === 'TAXAS_CARTAO' ||
    categoria === 'EMBALAGEM' ||
    categoria === 'FRETE' ||
    categoria === 'IMPOSTOS_TAXAS'
  ) {
    return 'VARIAVEL';
  }
  return 'FIXA';
}

export function normalizarStatusDespesa(raw: string, temDataPagamento: boolean): StatusDespesa {
  const n = normalizarTextoComparacao(raw);
  if (
    n === 'paga' ||
    n === 'pago' ||
    n.includes('quitad') ||
    n.includes('liquid') ||
    n === 'sim' ||
    n === 'ok'
  ) {
    return 'PAGA';
  }
  if (temDataPagamento && !n.includes('pend') && !n.includes('abert')) {
    return 'PAGA';
  }
  return 'PENDENTE';
}

function lerLinhasPlanilha(buffer: Buffer, nomeArquivo: string): Record<string, string>[] {
  const lower = nomeArquivo.toLowerCase();
  let linhas: Record<string, any>[] = [];

  if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    const textoSemBom = buffer.toString('utf-8').replace(/^\uFEFF/, '');
    const linhasTexto = textoSemBom
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0 && !l.trim().startsWith('#'));

    if (linhasTexto.length === 0) {
      throw new Error('O arquivo enviado está vazio.');
    }

    const cabecalho = linhasTexto[0];
    const separador = cabecalho.includes(';')
      ? ';'
      : cabecalho.includes('\t')
        ? '\t'
        : ',';

    linhas = parseCsv(linhasTexto.join('\n'), {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      delimiter: separador,
      relax_column_count: true,
      bom: true,
    });
  } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const workbook = xlsx.read(buffer, {
      type: 'buffer',
      cellFormula: false,
      cellHTML: false,
    });
    const sheetName =
      workbook.SheetNames.find((name) => {
        const s = workbook.Sheets[name];
        const rows = xlsx.utils.sheet_to_json(s, { defval: '', raw: false });
        return rows.length > 0;
      }) || workbook.SheetNames[0];

    const sheet = workbook.Sheets[sheetName];
    linhas = xlsx.utils.sheet_to_json(sheet, { defval: '', raw: false, dateNF: 'dd/mm/yyyy' });
  } else {
    throw new Error('Formato de arquivo não suportado. Envie CSV (.csv) ou Excel (.xlsx, .xls).');
  }

  // Normaliza nomes de colunas removendo BOM/espaços e descarta linhas 100% em branco
  const normalizadas: Record<string, string>[] = [];
  for (const row of linhas) {
    const limpo: Record<string, string> = {};
    let temAlgumValor = false;
    for (const [k, v] of Object.entries(row)) {
      const chave = String(k).replace(/^\uFEFF/, '').trim();
      if (!chave || chave.startsWith('__EMPTY')) continue;
      const valStr = v === null || v === undefined ? '' : String(v).trim();
      limpo[chave] = valStr;
      if (valStr !== '') temAlgumValor = true;
    }
    if (temAlgumValor) normalizadas.push(limpo);
  }

  if (normalizadas.length === 0) {
    throw new Error('A planilha não contém registros preenchidos após o cabeçalho.');
  }

  return normalizadas;
}

function encontrarMelhorColuna(colunas: string[], sinonimos: string[]): string {
  const normalizadas = colunas.map((original) => ({
    original,
    norm: normalizarTextoComparacao(original),
  }));

  // 1. Match exato
  for (const sin of sinonimos) {
    const encontrado = normalizadas.find((c) => c.norm === sin);
    if (encontrado) return encontrado.original;
  }

  // 2. Match parcial (contém o sinônimo)
  for (const sin of sinonimos) {
    const encontrado = normalizadas.find((c) => c.norm.includes(sin));
    if (encontrado) return encontrado.original;
  }

  return '';
}

export function sugerirMapeamento(
  colunas: string[],
  tipo: TipoImportacaoPlanilha
): Record<string, string> {
  if (tipo === 'PRODUTOS') {
    return {
      colunaNome: encontrarMelhorColuna(colunas, [
        'nome',
        'produto',
        'nome_produto',
        'descricao',
        'item',
        'mercadoria',
        'titulo',
      ]),
      colunaCategoria: encontrarMelhorColuna(colunas, [
        'categoria',
        'grupo',
        'departamento',
        'secao',
        'linha',
        'familia',
      ]),
      colunaCodigoBarras: encontrarMelhorColuna(colunas, [
        'codigo_barras',
        'cod_barras',
        'ean',
        'gtin',
        'sku',
        'codigo',
        'barras',
      ]),
      colunaUnidade: encontrarMelhorColuna(colunas, ['unidade', 'un', 'und', 'medida', 'ucom']),
      colunaCustoUnitario: encontrarMelhorColuna(colunas, [
        'custo_unitario',
        'preco_custo',
        'valor_custo',
        'custo',
        'vlr_custo',
        'compra',
      ]),
      colunaPrecoVenda: encontrarMelhorColuna(colunas, [
        'preco_venda',
        'valor_venda',
        'preco',
        'venda',
        'vlr_venda',
        'valor_unitario',
        'valor',
      ]),
      colunaEstoqueAtual: encontrarMelhorColuna(colunas, [
        'estoque_atual',
        'estoque',
        'saldo',
        'quantidade',
        'qtd',
        'qtde',
        'disponivel',
      ]),
      colunaEstoqueMinimo: encontrarMelhorColuna(colunas, [
        'estoque_minimo',
        'est_minimo',
        'estoque_min',
        'minimo',
        'min',
      ]),
    };
  }

  if (tipo === 'DESPESAS') {
    const colVenc = encontrarMelhorColuna(colunas, [
      'data_vencimento',
      'vencimento',
      'dt_vencimento',
      'vcto',
      'data',
      'prazo',
    ]);
    const colComp = encontrarMelhorColuna(colunas, [
      'data_competencia',
      'competencia',
      'mes_competencia',
      'mes_referencia',
      'referencia',
      'data_emissao',
    ]);
    return {
      colunaDescricao: encontrarMelhorColuna(colunas, [
        'descricao',
        'despesa',
        'conta',
        'historico',
        'fornecedor',
        'nome',
        'titulo',
        'lancamento',
      ]),
      colunaTipo: encontrarMelhorColuna(colunas, [
        'tipo',
        'natureza',
        'classificacao',
        'fixa_variavel',
      ]),
      colunaCategoria: encontrarMelhorColuna(colunas, [
        'categoria',
        'grupo',
        'plano_contas',
        'centro_custo',
        'rubrica',
      ]),
      colunaValor: encontrarMelhorColuna(colunas, [
        'valor',
        'valor_total',
        'total',
        'vlr',
        'quantia',
        'montante',
        'preco',
      ]),
      colunaDataCompetencia: colComp || colVenc,
      colunaDataVencimento: colVenc || colComp,
      colunaStatus: encontrarMelhorColuna(colunas, ['status', 'situacao', 'pago', 'estado']),
      colunaDataPagamento: encontrarMelhorColuna(colunas, [
        'data_pagamento',
        'dt_pagamento',
        'pago_em',
        'quitacao',
      ]),
    };
  }

  // VENDAS
  return {
    colunaDataHora: encontrarMelhorColuna(colunas, [
      'data_venda',
      'data_hora',
      'dt_venda',
      'data',
      'emissao',
      'dia',
      'dt',
    ]),
    colunaItem: encontrarMelhorColuna(colunas, [
      'produto',
      'nome_produto',
      'item',
      'descricao',
      'mercadoria',
      'nome',
    ]),
    colunaCodigoBarras: encontrarMelhorColuna(colunas, [
      'codigo_barras',
      'cod_barras',
      'ean',
      'sku',
      'codigo',
    ]),
    colunaQuantidade: encontrarMelhorColuna(colunas, [
      'quantidade',
      'qtd',
      'qtde',
      'quant',
      'itens',
    ]),
    colunaValorUnitario: encontrarMelhorColuna(colunas, [
      'valor_unitario',
      'preco_unitario',
      'preco',
      'vlr_unit',
      'unitario',
    ]),
    colunaValorTotal: encontrarMelhorColuna(colunas, [
      'valor_total',
      'valor_liquido',
      'total',
      'faturamento',
      'receita',
      'subtotal',
      'valor',
    ]),
    colunaDesconto: encontrarMelhorColuna(colunas, ['desconto', 'valor_desconto', 'desc']),
    colunaFormaPagamento: encontrarMelhorColuna(colunas, [
      'forma_pagamento',
      'meio_pagamento',
      'pagamento',
      'forma',
      'pagto',
    ]),
    colunaSituacao: encontrarMelhorColuna(colunas, ['situacao', 'status', 'estado']),
  };
}

/**
 * Lê o arquivo em memória e extrai estrutura de colunas, prévia e sugestão automática de mapeamento
 */
export function inspecionarArquivo(
  buffer: Buffer,
  nomeArquivo: string,
  tipo?: TipoImportacaoPlanilha
): PreviaArquivo {
  const linhas = lerLinhasPlanilha(buffer, nomeArquivo);
  const primeira = linhas[0];
  const nomesColunas = Object.keys(primeira);

  const colunas: ColunaDetectada[] = nomesColunas.map((col, idx) => {
    const exemploNaoVazio =
      linhas.find((l) => l[col] && l[col].trim() !== '')?.[col] ?? String(primeira[col] || '');
    return {
      indice: idx,
      nome: col,
      exemploValor: exemploNaoVazio,
    };
  });

  return {
    nomeArquivo,
    totalLinhas: linhas.length,
    colunas,
    linhasExemplo: linhas.slice(0, 5),
    sugestaoMapeamento: tipo ? sugerirMapeamento(nomesColunas, tipo) : undefined,
  };
}

/**
 * Processa planilha de PRODUTOS E ESTOQUE com mapeamento configurável
 */
export function processarProdutosComMapeamento(
  buffer: Buffer,
  nomeArquivo: string,
  mapa: MapeamentoColunasProduto
): ResultadoProcessamentoProdutos {
  const linhasRaw = lerLinhasPlanilha(buffer, nomeArquivo);
  const linhasValidas: LinhaProdutoProcessada[] = [];
  const linhasRejeitadas: LinhaRejeitada[] = [];
  let valorTotalEstoque = new Decimal(0);

  linhasRaw.forEach((raw, idx) => {
    const numLinha = idx + 2;
    const nome = mapa.colunaNome ? String(raw[mapa.colunaNome] || '').trim() : '';
    if (nome.length < 2) {
      linhasRejeitadas.push({
        linhaOriginal: numLinha,
        conteudoLinha: raw,
        motivo: 'Nome do produto vazio ou muito curto (mínimo 2 caracteres).',
      });
      return;
    }

    const precoVenda = mapa.colunaPrecoVenda ? converterParaNumero(raw[mapa.colunaPrecoVenda], 2) : 0;
    if (precoVenda <= 0) {
      linhasRejeitadas.push({
        linhaOriginal: numLinha,
        conteudoLinha: raw,
        motivo: `Preço de venda inválido ou zerado ("${raw[mapa.colunaPrecoVenda] || ''}").`,
      });
      return;
    }

    const custoUnitario = mapa.colunaCustoUnitario
      ? Math.max(0, converterParaNumero(raw[mapa.colunaCustoUnitario], 2))
      : 0;

    const unidadeRaw = mapa.colunaUnidade ? String(raw[mapa.colunaUnidade] || '').trim().toLowerCase() : '';
    const unidade: UnidadeMedida =
      unidadeRaw === 'kg' || unidadeRaw.startsWith('kilo') || unidadeRaw.startsWith('quilo')
        ? 'kg'
        : 'un';

    const estoqueAtual = mapa.colunaEstoqueAtual
      ? Math.max(0, converterParaNumero(raw[mapa.colunaEstoqueAtual], unidade === 'kg' ? 3 : 0))
      : 0;
    const estoqueMinimo = mapa.colunaEstoqueMinimo
      ? Math.max(0, converterParaNumero(raw[mapa.colunaEstoqueMinimo], unidade === 'kg' ? 3 : 0))
      : 5;

    const categoria =
      (mapa.colunaCategoria ? String(raw[mapa.colunaCategoria] || '').trim() : '') || 'Geral';
    const codigoBarrasRaw = mapa.colunaCodigoBarras
      ? String(raw[mapa.colunaCodigoBarras] || '').trim()
      : '';

    linhasValidas.push({
      linhaOriginal: numLinha,
      nome: nome.slice(0, 120),
      categoria: categoria.slice(0, 60),
      codigoBarras: codigoBarrasRaw || undefined,
      unidade,
      custoUnitario,
      precoVenda,
      estoqueAtual,
      estoqueMinimo,
    });

    valorTotalEstoque = valorTotalEstoque.plus(new Decimal(custoUnitario).mul(estoqueAtual));
  });

  return {
    linhasValidas,
    linhasRejeitadas,
    valorTotalEstoqueValido: roundCurrency(valorTotalEstoque),
  };
}

/**
 * Processa planilha de VENDAS com mapeamento configurável e precisão Decimal.js
 */
export function processarVendasComMapeamento(
  buffer: Buffer,
  nomeArquivo: string,
  mapa: MapeamentoColunasVenda
): ResultadoProcessamentoImportacao {
  const linhasRaw = lerLinhasPlanilha(buffer, nomeArquivo);
  const linhasValidas: LinhaVendaProcessada[] = [];
  const linhasRejeitadas: LinhaRejeitada[] = [];
  let totalFaturamento = new Decimal(0);
  let totalDescontos = new Decimal(0);

  linhasRaw.forEach((raw, idx) => {
    const numLinha = idx + 2;

    const dataRaw = mapa.colunaDataHora ? String(raw[mapa.colunaDataHora] || '').trim() : '';
    const dataNorm = normalizarDataPlanilha(dataRaw);
    if (!dataNorm) {
      linhasRejeitadas.push({
        linhaOriginal: numLinha,
        conteudoLinha: raw,
        motivo: `Data da venda vazia ou em formato não reconhecido ("${dataRaw}"). Use DD/MM/AAAA.`,
      });
      return;
    }

    const situacao = (
      mapa.colunaSituacao ? String(raw[mapa.colunaSituacao] || '') : 'CONFIRMADA'
    ).toUpperCase();
    if (situacao.includes('CANCEL') || situacao.includes('ESTORN')) {
      return;
    }

    const quantidade = mapa.colunaQuantidade
      ? converterParaNumero(raw[mapa.colunaQuantidade], 3)
      : 1;
    if (quantidade <= 0 && !mapa.apenasTotaisDiarios) {
      linhasRejeitadas.push({
        linhaOriginal: numLinha,
        conteudoLinha: raw,
        motivo: `Quantidade inválida ou zerada ("${raw[mapa.colunaQuantidade || ''] || ''}").`,
      });
      return;
    }

    const desconto = mapa.colunaDesconto
      ? Math.max(0, converterParaNumero(raw[mapa.colunaDesconto], 2))
      : 0;

    let valorUnitario = mapa.colunaValorUnitario
      ? converterParaNumero(raw[mapa.colunaValorUnitario], 2)
      : 0;
    let valorTotal = mapa.colunaValorTotal
      ? converterParaNumero(raw[mapa.colunaValorTotal], 2)
      : 0;

    // Se a planilha externa só tiver valor unitário e quantidade, calcula o valor total automaticamente
    if (valorTotal <= 0 && valorUnitario > 0 && quantidade > 0) {
      valorTotal = roundCurrency(
        Decimal.max(0, new Decimal(valorUnitario).mul(quantidade).minus(desconto))
      );
    }

    if (valorTotal <= 0) {
      linhasRejeitadas.push({
        linhaOriginal: numLinha,
        conteudoLinha: raw,
        motivo: `Valor total da venda inválido ou zerado ("${raw[mapa.colunaValorTotal] || ''}").`,
      });
      return;
    }

    if (valorUnitario <= 0) {
      valorUnitario =
        quantidade > 0 ? roundCurrency(new Decimal(valorTotal).div(quantidade)) : valorTotal;
    }

    const itemNome =
      (mapa.colunaItem ? String(raw[mapa.colunaItem] || '').trim() : '') || 'Venda Importada';
    const codigoBarras = mapa.colunaCodigoBarras
      ? String(raw[mapa.colunaCodigoBarras] || '').trim() || undefined
      : undefined;
    const formaPagamento = normalizarFormaPagamento(
      mapa.colunaFormaPagamento ? String(raw[mapa.colunaFormaPagamento] || '') : 'DINHEIRO'
    );

    linhasValidas.push({
      linhaOriginal: numLinha,
      dataHora: dataNorm.iso,
      identificadorItem: itemNome,
      codigoBarras,
      tamanho: mapa.colunaTamanho ? String(raw[mapa.colunaTamanho] || '').trim() || undefined : undefined,
      cor: mapa.colunaCor ? String(raw[mapa.colunaCor] || '').trim() || undefined : undefined,
      quantidade: quantidade > 0 ? quantidade : 1,
      valorUnitario,
      valorTotal,
      desconto,
      formaPagamento,
      situacao: 'CONFIRMADA',
    });

    totalFaturamento = totalFaturamento.plus(valorTotal);
    totalDescontos = totalDescontos.plus(desconto);
  });

  return {
    linhasValidas,
    linhasRejeitadas,
    totalFaturamentoValido: roundCurrency(totalFaturamento),
    totalDescontosValido: roundCurrency(totalDescontos),
  };
}

/**
 * Processa planilha de DESPESAS (Contas a Pagar) com mapeamento configurável e precisão Decimal.js
 */
export function processarDespesasComMapeamento(
  buffer: Buffer,
  nomeArquivo: string,
  mapa: MapeamentoColunasDespesa
): ResultadoProcessamentoDespesas {
  const linhasRaw = lerLinhasPlanilha(buffer, nomeArquivo);
  const linhasValidas: LinhaDespesaProcessada[] = [];
  const linhasRejeitadas: LinhaRejeitada[] = [];
  let totalDespesas = new Decimal(0);

  linhasRaw.forEach((raw, idx) => {
    const numLinha = idx + 2;

    const descricao = mapa.colunaDescricao ? String(raw[mapa.colunaDescricao] || '').trim() : '';
    if (descricao.length < 2) {
      linhasRejeitadas.push({
        linhaOriginal: numLinha,
        conteudoLinha: raw,
        motivo: 'Descrição da despesa vazia ou muito curta.',
      });
      return;
    }

    const valorBruto = mapa.colunaValor ? converterParaNumero(raw[mapa.colunaValor], 2) : 0;
    // Em controles financeiros externos, despesas às vezes vêm com sinal negativo (-500,00)
    const valor = roundCurrency(Math.abs(valorBruto));
    if (valor <= 0) {
      linhasRejeitadas.push({
        linhaOriginal: numLinha,
        conteudoLinha: raw,
        motivo: `Valor da despesa inválido ou zerado ("${raw[mapa.colunaValor] || ''}").`,
      });
      return;
    }

    const vencRaw = mapa.colunaDataVencimento
      ? String(raw[mapa.colunaDataVencimento] || '').trim()
      : '';
    const compRaw = mapa.colunaDataCompetencia
      ? String(raw[mapa.colunaDataCompetencia] || '').trim()
      : '';

    const vencNorm = normalizarDataPlanilha(vencRaw);
    const compNorm = normalizarDataPlanilha(compRaw);

    if (!vencNorm && !compNorm) {
      linhasRejeitadas.push({
        linhaOriginal: numLinha,
        conteudoLinha: raw,
        motivo: `Data de vencimento/competência vazia ou inválida ("${vencRaw || compRaw}"). Use DD/MM/AAAA.`,
      });
      return;
    }

    const dataVencimento = (vencNorm || compNorm)!.ymd;
    const dataCompetencia = (compNorm || vencNorm)!.ymd;

    const dataPagRaw = mapa.colunaDataPagamento
      ? String(raw[mapa.colunaDataPagamento] || '').trim()
      : '';
    const dataPagNorm = normalizarDataPlanilha(dataPagRaw);

    const categoria = normalizarCategoriaDespesa(
      mapa.colunaCategoria ? String(raw[mapa.colunaCategoria] || '') : descricao
    );
    const tipo = normalizarTipoDespesa(
      mapa.colunaTipo ? String(raw[mapa.colunaTipo] || '') : '',
      categoria
    );
    const status = normalizarStatusDespesa(
      mapa.colunaStatus ? String(raw[mapa.colunaStatus] || '') : '',
      Boolean(dataPagNorm)
    );
    const dataPagamento =
      status === 'PAGA' ? dataPagNorm?.ymd || dataVencimento : undefined;

    linhasValidas.push({
      linhaOriginal: numLinha,
      descricao: descricao.slice(0, 140),
      tipo,
      categoria,
      valor,
      dataCompetencia,
      dataVencimento,
      status,
      dataPagamento,
    });

    totalDespesas = totalDespesas.plus(valor);
  });

  return {
    linhasValidas,
    linhasRejeitadas,
    totalDespesasValido: roundCurrency(totalDespesas),
  };
}
