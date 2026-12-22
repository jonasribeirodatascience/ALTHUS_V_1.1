/**
 * ALTHUS by DATALIS — Motor de Extração de XML de NF-e de Compra (F-16)
 * Processamento seguro (anti-XXE) de notas fiscais eletrônicas de fornecedores.
 */

import { Decimal, NfeCompraDTO, ItemNfeDTO, DuplicataNfeDTO, roundCurrency } from '@althus/shared';

function decodificarEntidadesXml(texto: string): string {
  return texto
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();
}

function extrairTag(xml: string, tag: string): string {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = xml.match(regex);
  return match ? decodificarEntidadesXml(match[1]) : '';
}

function extrairTodasTags(xml: string, tag: string): string[] {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  const matches: string[] = [];
  let match;
  while ((match = regex.exec(xml)) !== null) {
    matches.push(match[1]);
  }
  return matches;
}

function parseXmlDecimal(raw: string, decimals = 2): number {
  const limpo = raw.trim().replace(',', '.');
  if (!limpo) return 0;
  try {
    const d = new Decimal(limpo);
    if (!d.isFinite()) return 0;
    return decimals === 2 ? roundCurrency(d) : d.toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toNumber();
  } catch {
    return 0;
  }
}

/**
 * Faz o parsing seguro do XML de NF-e (Modelo 55 / NFC-e Modelo 65)
 */
export function extrairDadosNfeXml(xmlBruto: string): NfeCompraDTO {
  const xmlConteudo = xmlBruto.replace(/^\uFEFF/, '');

  // Prevenção contra XML External Entity (XXE)
  if (xmlConteudo.includes('<!ENTITY') || xmlConteudo.includes('<!DOCTYPE')) {
    throw new Error('Arquivo XML inválido ou não seguro.');
  }

  // Chave de acesso (44 dígitos no atributo Id de infNFe ou tag chNFe)
  const idMatch = xmlConteudo.match(/<infNFe[^>]*Id=["']NFe(\d{44})["']/i);
  const chNfeTag = extrairTag(xmlConteudo, 'chNFe');
  const chaveAcesso = idMatch ? idMatch[1] : /^\d{44}$/.test(chNfeTag) ? chNfeTag : '';

  if (!chaveAcesso || chaveAcesso.length !== 44) {
    throw new Error('Não foi possível identificar a Chave de Acesso de 44 dígitos no XML da NF-e.');
  }

  // Dados de Identificação da Nota
  const ideXml = extrairTag(xmlConteudo, 'ide');
  const numeroNfe = extrairTag(ideXml, 'nNF') || 'S/N';
  const dataEmissaoRaw = extrairTag(ideXml, 'dhEmi') || extrairTag(ideXml, 'dEmi');
  const dataEmissao =
    dataEmissaoRaw && /^\d{4}-\d{2}-\d{2}/.test(dataEmissaoRaw)
      ? dataEmissaoRaw.substring(0, 10)
      : new Date().toISOString().substring(0, 10);

  // Emitente (Fornecedor - aceita CNPJ ou CPF)
  const emitXml = extrairTag(xmlConteudo, 'emit');
  const cnpjEmitente = extrairTag(emitXml, 'CNPJ') || extrairTag(emitXml, 'CPF');
  const razaoSocialEmitente = extrairTag(emitXml, 'xNome') || 'Fornecedor sem razão social';

  // Destinatário (aceita CNPJ ou CPF para lojas cadastradas com CPF)
  const destXml = extrairTag(xmlConteudo, 'dest');
  const cnpjDestinatario = extrairTag(destXml, 'CNPJ') || extrairTag(destXml, 'CPF');

  // Total da Nota
  const totalXml = extrairTag(xmlConteudo, 'ICMSTot');
  const valorTotalNfe = parseXmlDecimal(extrairTag(totalXml, 'vNF'), 2);

  // Itens da Nota (<det>)
  const blocosDet = extrairTodasTags(xmlConteudo, 'det');
  const itens: ItemNfeDTO[] = [];

  for (const det of blocosDet) {
    const prodXml = extrairTag(det, 'prod');
    const codigoProduto = extrairTag(prodXml, 'cProd');
    const cEan = extrairTag(prodXml, 'cEAN');
    const codigoBarrasEan =
      cEan && cEan.toUpperCase() !== 'SEM GTIN' && /^\d{8,14}$/.test(cEan) ? cEan : undefined;
    const descricao = extrairTag(prodXml, 'xProd');
    const ncm = extrairTag(prodXml, 'NCM');
    const unidade = extrairTag(prodXml, 'uCom') || 'un';
    const quantidade = parseXmlDecimal(extrairTag(prodXml, 'qCom'), 3);
    const valorUnitarioCusto = parseXmlDecimal(extrairTag(prodXml, 'vUnCom'), 2);
    const valorTotal = parseXmlDecimal(extrairTag(prodXml, 'vProd'), 2);

    if (descricao && quantidade > 0) {
      itens.push({
        codigoProduto,
        codigoBarrasEan,
        descricao,
        ncm,
        unidade,
        quantidade,
        valorUnitarioCusto,
        valorTotal,
      });
    }
  }

  // Duplicatas e Vencimentos (<cobr> -> <dup>)
  const cobrXml = extrairTag(xmlConteudo, 'cobr');
  const blocosDup = extrairTodasTags(cobrXml, 'dup');
  const duplicatas: DuplicataNfeDTO[] = [];

  for (const dup of blocosDup) {
    const numero = extrairTag(dup, 'nDup');
    const dataVencimento = extrairTag(dup, 'dVenc');
    const valor = parseXmlDecimal(extrairTag(dup, 'vDup'), 2);

    if (dataVencimento && valor > 0) {
      duplicatas.push({
        numero,
        dataVencimento: dataVencimento.substring(0, 10),
        valor,
      });
    }
  }

  return {
    chaveAcesso,
    numeroNfe,
    dataEmissao,
    cnpjEmitente,
    razaoSocialEmitente,
    cnpjDestinatario,
    valorTotalNfe,
    itens,
    duplicatas,
  };
}
