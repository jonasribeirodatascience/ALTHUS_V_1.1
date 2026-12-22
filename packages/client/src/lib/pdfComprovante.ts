import { VendaDTO, formatBRL } from '@althus/shared';

export interface DadosComprovantePdf {
  venda: VendaDTO;
  numeroSeq: string;
  nomeEmpresa: string;
  documentoEmpresa?: string;
  clienteNome: string;
  operadorNome: string;
  formato: '80mm' | 'A4';
}

export function formatarDocumentoEmpresa(
  doc?: string
): { rotulo: 'CPF' | 'CNPJ'; valor: string } | null {
  const limpo = (doc || '').trim();
  if (!limpo || limpo === 'Documento protegido') return null;
  const apenasDigitos = limpo.replace(/\D/g, '');
  const pareceCnpj = limpo.includes('/') || apenasDigitos.length === 14;
  return {
    rotulo: pareceCnpj ? 'CNPJ' : 'CPF',
    valor: limpo,
  };
}

export function formatarFormaPagamento(forma: string): string {
  switch (forma) {
    case 'PIX':
      return 'PIX';
    case 'DINHEIRO':
      return 'Dinheiro';
    case 'DEBITO':
      return 'Cartão de Débito';
    case 'CREDITO':
      return 'Cartão de Crédito';
    case 'A_PRAZO':
      return 'A Prazo (Crediário)';
    default:
      return forma || '—';
  }
}

/**
 * Converte texto Unicode (pt-BR) em string literal segura para PDF WinAnsiEncoding
 * usando escapes octais para caracteres >= 0x80 (ç, á, é, í, ó, ú, ã, õ, etc.).
 */
function pdfEscapeWinAnsi(texto: string): string {
  // Substitui caracteres tipográficos fora do Latin-1 por equivalentes WinAnsi
  const normalizado = texto
    .replace(/\u2212/g, '-') // minus sign
    .replace(/\u2013|\u2014/g, '-') // en/em dash
    .replace(/\u00a0/g, ' ') // non-breaking space (usado por Intl formatBRL!)
    .replace(/\u2022/g, '*');

  let out = '';
  for (let i = 0; i < normalizado.length; i++) {
    const code = normalizado.charCodeAt(i);
    if (code === 0x5c) {
      out += '\\\\';
    } else if (code === 0x28) {
      out += '\\(';
    } else if (code === 0x29) {
      out += '\\)';
    } else if (code >= 0x20 && code <= 0x7e) {
      out += normalizado[i];
    } else if (code >= 0xa0 && code <= 0xff) {
      out += '\\' + code.toString(8).padStart(3, '0');
    } else {
      out += ' ';
    }
  }
  return out;
}

function quebrarLinha(texto: string, maxChars: number): string[] {
  const limpo = texto.replace(/\u00a0/g, ' ').trim();
  if (!limpo) return [''];
  if (limpo.length <= maxChars) return [limpo];

  const palavras = limpo.split(/\s+/);
  const linhas: string[] = [];
  let atual = '';
  for (const p of palavras) {
    if (!atual) {
      atual = p.length > maxChars ? p.slice(0, maxChars) : p;
    } else if (atual.length + 1 + p.length <= maxChars) {
      atual += ' ' + p;
    } else {
      linhas.push(atual);
      atual = p.length > maxChars ? p.slice(0, maxChars) : p;
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

/**
 * Estima largura aproximada em pontos para fontes Helvetica / Helvetica-Bold
 * para centralizar títulos e alinhar valores monetários à direita com precisão.
 */
function estimarLarguraTexto(texto: string, fontSize: number, bold = false): number {
  const limpo = texto.replace(/\u00a0/g, ' ');
  const fator = bold ? 0.56 : 0.52;
  return limpo.length * fontSize * fator;
}

/**
 * Gera um arquivo PDF 1.4 binário 100% válido (com tabela xref exata e fontes Helvetica WinAnsi)
 * compatível com todos os leitores de PDF (Chrome, Edge, Adobe Reader, iOS e Android).
 */
export function gerarPdfComprovanteBlob(dados: DadosComprovantePdf): Blob {
  const { venda, numeroSeq, nomeEmpresa, documentoEmpresa, clienteNome, operadorNome, formato } =
    dados;

  const is80mm = formato === '80mm';
  const isCancelada = venda.status === 'CANCELADA';
  const docInfo = formatarDocumentoEmpresa(documentoEmpresa);
  const dataObj = new Date(venda.dataHoraVenda);
  const dataFormatada = Number.isNaN(dataObj.getTime())
    ? '—'
    : dataObj.toLocaleDateString('pt-BR');
  const horaFormatada = Number.isNaN(dataObj.getTime())
    ? ''
    : dataObj.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const itens = venda.itens || [];

  const pageWidth = is80mm ? 226.77 : 595.28; // 80mm ou A4 em pontos (72pt = 25.4mm)
  const marginX = is80mm ? 14 : 48;
  const contentWidth = pageWidth - marginX * 2;
  const maxCharsItem = is80mm ? 26 : 58;

  // Calcula altura necessária em 80mm para nunca cortar itens
  const linhasEstimadasItens = itens.reduce(
    (acc, it) => acc + quebrarLinha(it.produtoNome, maxCharsItem).length + 1,
    0
  );
  const pageHeight = is80mm
    ? Math.max(360, 265 + linhasEstimadasItens * 13 + (isCancelada ? 28 : 0))
    : 841.89;

  const ops: string[] = [];
  let y = pageHeight - (is80mm ? 24 : 52);

  const drawText = (
    texto: string,
    x: number,
    yPos: number,
    size: number,
    bold = false,
    rgb: [number, number, number] = [0.118, 0.161, 0.231]
  ) => {
    const font = bold ? '/F2' : '/F1';
    ops.push(
      `BT ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg ${font} ${size} Tf ${x.toFixed(2)} ${yPos.toFixed(2)} Td (${pdfEscapeWinAnsi(texto)}) Tj ET`
    );
  };

  const drawCentered = (
    texto: string,
    yPos: number,
    size: number,
    bold = false,
    rgb: [number, number, number] = [0.118, 0.161, 0.231]
  ) => {
    const w = estimarLarguraTexto(texto, size, bold);
    const x = Math.max(marginX, (pageWidth - w) / 2);
    drawText(texto, x, yPos, size, bold, rgb);
  };

  const drawRight = (
    texto: string,
    yPos: number,
    size: number,
    bold = false,
    rgb: [number, number, number] = [0.118, 0.161, 0.231]
  ) => {
    const w = estimarLarguraTexto(texto, size, bold);
    const x = Math.max(marginX, pageWidth - marginX - w);
    drawText(texto, x, yPos, size, bold, rgb);
  };

  const drawDivider = (yPos: number, dashed = true) => {
    ops.push(`q 0.80 0.84 0.88 RG 0.6 w ${dashed ? '[3 2] 0 d' : '[] 0 d'} ${marginX.toFixed(2)} ${yPos.toFixed(2)} m ${(pageWidth - marginX).toFixed(2)} ${yPos.toFixed(2)} l S Q`);
  };

  // Faixa de cancelamento, se aplicável
  if (isCancelada) {
    const boxH = is80mm ? 20 : 26;
    ops.push(
      `q 0.996 0.886 0.886 rg 0.725 0.110 0.110 RG 1 w ${marginX.toFixed(2)} ${(y - boxH + 6).toFixed(2)} ${contentWidth.toFixed(2)} ${boxH} re B Q`
    );
    drawCentered(
      'VENDA CANCELADA - SEM EFEITO FINANCEIRO',
      y - boxH + (is80mm ? 12 : 15),
      is80mm ? 7.5 : 10,
      true,
      [0.725, 0.11, 0.11]
    );
    y -= boxH + 10;
  }

  // Cabeçalho da empresa
  const tituloEmpresa = (nomeEmpresa || 'MINHA EMPRESA').toUpperCase();
  for (const linha of quebrarLinha(tituloEmpresa, is80mm ? 26 : 52)) {
    drawCentered(linha, y, is80mm ? 11 : 16, true);
    y -= is80mm ? 14 : 20;
  }

  if (docInfo) {
    drawCentered(
      `${docInfo.rotulo}: ${docInfo.valor}`,
      y,
      is80mm ? 8.5 : 10.5,
      true,
      [0.392, 0.455, 0.545]
    );
    y -= is80mm ? 12 : 16;
  }

  drawCentered(
    `Venda #${numeroSeq} - ${dataFormatada}${horaFormatada ? ` as ${horaFormatada}` : ''}`,
    y,
    is80mm ? 8 : 10,
    false,
    [0.392, 0.455, 0.545]
  );
  y -= is80mm ? 10 : 14;
  drawDivider(y);
  y -= is80mm ? 14 : 18;

  // Dados de Cliente e Atendente
  const fontSizeBody = is80mm ? 8.5 : 10.5;
  const lineStep = is80mm ? 12 : 16;

  drawText('Cliente:', marginX, y, fontSizeBody, false, [0.392, 0.455, 0.545]);
  drawRight(clienteNome || 'Consumidor final', y, fontSizeBody, true);
  y -= lineStep;

  drawText('Atendente:', marginX, y, fontSizeBody, false, [0.392, 0.455, 0.545]);
  drawRight(operadorNome || 'Operador', y, fontSizeBody, false);
  y -= is80mm ? 8 : 12;
  drawDivider(y);
  y -= is80mm ? 14 : 18;

  // Cabeçalho da tabela de itens
  drawText('ITEM / QTD', marginX, y, is80mm ? 7.5 : 9, true, [0.392, 0.455, 0.545]);
  drawRight('SUBTOTAL', y, is80mm ? 7.5 : 9, true, [0.392, 0.455, 0.545]);
  y -= is80mm ? 12 : 16;

  // Itens da venda
  for (const it of itens) {
    const nomeItem = `${it.produtoNome}${
      it.tamanho ? ` (${it.tamanho}${it.cor ? `/${it.cor}` : ''})` : ''
    }`;
    const linhasNome = quebrarLinha(nomeItem, maxCharsItem);
    linhasNome.forEach((linha, idx) => {
      drawText(linha, marginX, y, fontSizeBody, true);
      if (idx === 0) {
        drawRight(formatBRL(it.valorTotal), y, fontSizeBody, true);
      }
      y -= is80mm ? 10.5 : 14;
    });
    drawText(
      `${it.quantidade} x ${formatBRL(it.precoUnitario)}`,
      marginX,
      y,
      is80mm ? 7.5 : 9.5,
      false,
      [0.392, 0.455, 0.545]
    );
    y -= is80mm ? 13 : 17;
  }

  drawDivider(y + 4);
  y -= is80mm ? 10 : 14;

  // Totais
  drawText('Subtotal bruto', marginX, y, fontSizeBody, false, [0.392, 0.455, 0.545]);
  drawRight(formatBRL(venda.valorBruto), y, fontSizeBody, false);
  y -= lineStep;

  if (venda.valorDesconto > 0) {
    drawText('Desconto concedido', marginX, y, fontSizeBody, false, [0.706, 0.325, 0.035]);
    drawRight(`- ${formatBRL(venda.valorDesconto)}`, y, fontSizeBody, false, [0.706, 0.325, 0.035]);
    y -= lineStep;
  }

  drawDivider(y + 4, false);
  y -= is80mm ? 12 : 16;

  drawText('TOTAL', marginX, y, is80mm ? 11 : 14, true);
  drawRight(formatBRL(venda.valorLiquido), y, is80mm ? 11 : 14, true);
  y -= is80mm ? 14 : 18;

  drawText('Forma de pagamento', marginX, y, fontSizeBody, false, [0.392, 0.455, 0.545]);
  drawRight(formatarFormaPagamento(venda.formaPagamento), y, fontSizeBody, true);
  y -= is80mm ? 18 : 24;

  // Caixa de aviso obrigatório
  const avisoH = is80mm ? 26 : 30;
  ops.push(
    `q 0.996 0.953 0.780 rg 0.961 0.620 0.043 RG 0.8 w ${marginX.toFixed(2)} ${(y - avisoH + 8).toFixed(2)} ${contentWidth.toFixed(2)} ${avisoH} re B Q`
  );
  if (is80mm) {
    drawCentered('COMPROVANTE DE VENDA.', y - 4, 7.5, true, [0.573, 0.251, 0.055]);
    drawCentered('NÃO É DOCUMENTO FISCAL.', y - 14, 7.5, true, [0.573, 0.251, 0.055]);
  } else {
    drawCentered(
      'COMPROVANTE DE VENDA. NÃO É DOCUMENTO FISCAL.',
      y - 10,
      9.5,
      true,
      [0.573, 0.251, 0.055]
    );
  }

  const streamContent = ops.join('\n') + '\n';
  const encoder = new TextEncoder();
  const streamBytesLength = encoder.encode(streamContent).length;

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth.toFixed(2)} ${pageHeight.toFixed(2)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamBytesLength} >>\nstream\n${streamContent}endstream\nendobj\n`,
  ];

  // Monta PDF com offsets de bytes exatos
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteOffset = 0;

  const pushStr = (str: string) => {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    byteOffset += bytes.length;
  };

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  for (const obj of objects) {
    offsets.push(byteOffset);
    pushStr(obj);
  }

  const xrefStart = byteOffset;
  pushStr(`xref\n0 ${objects.length + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i <= objects.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  // Concatena em um único Uint8Array
  const totalBytes = chunks.reduce((acc, c) => acc + c.length, 0);
  const pdfBytes = new Uint8Array(totalBytes);
  let pos = 0;
  for (const c of chunks) {
    pdfBytes.set(c, pos);
    pos += c.length;
  }

  return new Blob([pdfBytes], { type: 'application/pdf' });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Imprime o comprovante em um iframe isolado, garantindo layout limpo em
 * Bobina 80mm ou Folha A4 sem páginas em branco ou fundo de modal.
 */
export function imprimirComprovanteHtml(dados: DadosComprovantePdf): void {
  const { venda, numeroSeq, nomeEmpresa, documentoEmpresa, clienteNome, operadorNome, formato } =
    dados;
  const is80mm = formato === '80mm';
  const isCancelada = venda.status === 'CANCELADA';
  const docInfo = formatarDocumentoEmpresa(documentoEmpresa);
  const dataObj = new Date(venda.dataHoraVenda);
  const dataFormatada = Number.isNaN(dataObj.getTime())
    ? '—'
    : dataObj.toLocaleDateString('pt-BR');
  const horaFormatada = Number.isNaN(dataObj.getTime())
    ? ''
    : dataObj.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const itensHtml = (venda.itens || [])
    .map(
      (it) => `
      <div class="item">
        <div class="item-left">
          <div class="item-name">${escapeHtml(it.produtoNome)}${
            it.tamanho
              ? ` <span class="muted">(${escapeHtml(it.tamanho)}${it.cor ? `/${escapeHtml(it.cor)}` : ''})</span>`
              : ''
          }</div>
          <div class="item-sub">${it.quantidade} × ${escapeHtml(formatBRL(it.precoUnitario))}</div>
        </div>
        <div class="item-total">${escapeHtml(formatBRL(it.valorTotal))}</div>
      </div>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Comprovante de Venda #${escapeHtml(numeroSeq)}</title>
  <style>
    @page {
      size: ${is80mm ? '80mm auto' : 'A4 portrait'};
      margin: ${is80mm ? '4mm' : '16mm'};
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: ${is80mm ? '2mm' : '8mm'};
      color: #1E293B;
      background: #FFFFFF;
      font-family: ${is80mm ? "'Courier New', Courier, monospace" : "Inter, Arial, Helvetica, sans-serif"};
      font-size: ${is80mm ? '11px' : '13px'};
      line-height: 1.45;
      width: ${is80mm ? '72mm' : '100%'};
      max-width: ${is80mm ? '72mm' : '680px'};
      margin-left: auto;
      margin-right: auto;
    }
    .center { text-align: center; }
    .header { border-bottom: 1px dashed #94A3B8; padding-bottom: 10px; margin-bottom: 10px; }
    .company { font-size: ${is80mm ? '14px' : '20px'}; font-weight: 800; text-transform: uppercase; margin: 0 0 2px 0; }
    .doc { font-weight: 700; color: #475569; margin: 0 0 2px 0; }
    .muted { color: #64748B; font-size: ${is80mm ? '10px' : '12px'}; }
    .cancel {
      background: #FEE2E2; border: 2px solid #B91C1C; color: #B91C1C;
      text-align: center; font-weight: 800; padding: 8px; border-radius: 6px; margin-bottom: 10px;
      letter-spacing: 0.08em;
    }
    .section { border-bottom: 1px dashed #94A3B8; padding-bottom: 10px; margin-bottom: 10px; }
    .row { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
    .item { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 8px; }
    .item-name { font-weight: 700; }
    .item-sub { font-size: ${is80mm ? '10px' : '11px'}; color: #64748B; }
    .item-total { font-weight: 700; white-space: nowrap; }
    .total-row {
      display: flex; justify-content: space-between; font-size: ${is80mm ? '14px' : '18px'};
      font-weight: 800; border-top: 1px solid #CBD5E1; padding-top: 6px; margin-top: 6px;
    }
    .footer-box {
      margin-top: 14px; padding: 8px; border: 1px solid #F59E0B; background: #FEF3C7;
      color: #92400E; text-align: center; font-weight: 800; font-size: ${is80mm ? '10px' : '12px'};
      text-transform: uppercase; border-radius: 6px;
    }
  </style>
</head>
<body>
  ${isCancelada ? '<div class="cancel">VENDA CANCELADA — SEM EFEITO FINANCEIRO</div>' : ''}
  <div class="header center">
    <h1 class="company">${escapeHtml(nomeEmpresa || 'Minha Empresa')}</h1>
    ${docInfo ? `<p class="doc">${docInfo.rotulo}: ${escapeHtml(docInfo.valor)}</p>` : ''}
    <div class="muted">Venda #${escapeHtml(numeroSeq)} · ${escapeHtml(dataFormatada)}${horaFormatada ? ` às ${escapeHtml(horaFormatada)}` : ''}</div>
  </div>

  <div class="section">
    <div class="row"><span class="muted">Cliente:</span><strong>${escapeHtml(clienteNome || 'Consumidor final')}</strong></div>
    <div class="row"><span class="muted">Atendente:</span><span>${escapeHtml(operadorNome || 'Operador')}</span></div>
  </div>

  <div class="section">
    <div class="row muted" style="font-weight:700; text-transform:uppercase; margin-bottom:6px;">
      <span>Item / Qtd</span><span>Subtotal</span>
    </div>
    ${itensHtml}
  </div>

  <div>
    <div class="row"><span class="muted">Subtotal bruto</span><span>${escapeHtml(formatBRL(venda.valorBruto))}</span></div>
    ${
      venda.valorDesconto > 0
        ? `<div class="row" style="color:#B45309;"><span>Desconto concedido</span><span>− ${escapeHtml(formatBRL(venda.valorDesconto))}</span></div>`
        : ''
    }
    <div class="total-row"><span>TOTAL</span><span>${escapeHtml(formatBRL(venda.valorLiquido))}</span></div>
    <div class="row" style="margin-top:4px;"><span class="muted">Forma de pagamento</span><strong>${escapeHtml(formatarFormaPagamento(venda.formaPagamento))}</strong></div>
  </div>

  <div class="footer-box">Comprovante de venda. Não é documento fiscal.</div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    cleanup();
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      window.print();
    } finally {
      cleanup();
    }
  };

  // Pequeno atraso garante renderização completa das fontes antes do diálogo de impressão
  setTimeout(triggerPrint, 120);
}
