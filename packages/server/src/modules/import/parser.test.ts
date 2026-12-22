import test from 'node:test';
import assert from 'node:assert/strict';
import {
  converterParaNumero,
  inspecionarArquivo,
  normalizarDataPlanilha,
  processarDespesasComMapeamento,
  processarProdutosComMapeamento,
  processarVendasComMapeamento,
} from './parser.js';
import { extrairDadosNfeXml } from '../nfe/parser.js';

test('converterParaNumero lida com formato BR, US, R$ e parênteses com precisão Decimal.js', () => {
  assert.equal(converterParaNumero('R$ 1.250,50'), 1250.5);
  assert.equal(converterParaNumero('1250,50'), 1250.5);
  assert.equal(converterParaNumero('1,250.50'), 1250.5);
  assert.equal(converterParaNumero('(450,90)'), -450.9);
  assert.equal(converterParaNumero('0,355', 3), 0.355);
});

test('normalizarDataPlanilha reconhece DD/MM/AAAA, AAAA-MM-DD, MM/AAAA e serial Excel', () => {
  assert.equal(normalizarDataPlanilha('15/12/2026')?.ymd, '2026-12-15');
  assert.equal(normalizarDataPlanilha('2026-12-15')?.ymd, '2026-12-15');
  assert.equal(normalizarDataPlanilha('12/2026')?.ymd, '2026-12-01');
  assert.equal(normalizarDataPlanilha(46006)?.ymd, '2025-12-15');
  assert.equal(normalizarDataPlanilha('data-invalida'), null);
});

test('inspecionarArquivo + processarProdutosComMapeamento suporta BOM UTF-8 e planilha externa', () => {
  const csv =
    '\uFEFFProduto;Grupo;EAN;Und;Preço Custo;Preço Venda;Saldo;Minimo\r\n' +
    'Camiseta Basica;Vestuario;7891000000012;un;28,50;69,90;40;8\r\n' +
    'Cafe Moído;Mercearia;;kg;18,00;34,90;12,500;2\r\n' +
    'Item Sem Preco;Geral;;;10,00;0,00;5;1\r\n';

  const buf = Buffer.from(csv, 'utf-8');
  const previa = inspecionarArquivo(buf, 'catalogo_externo.csv', 'PRODUTOS');

  assert.equal(previa.totalLinhas, 3);
  assert.equal(previa.sugestaoMapeamento?.colunaNome, 'Produto');
  assert.equal(previa.sugestaoMapeamento?.colunaPrecoVenda, 'Preço Venda');
  assert.equal(previa.sugestaoMapeamento?.colunaCustoUnitario, 'Preço Custo');
  assert.equal(previa.sugestaoMapeamento?.colunaEstoqueAtual, 'Saldo');

  const res = processarProdutosComMapeamento(buf, 'catalogo_externo.csv', {
    colunaNome: previa.sugestaoMapeamento!.colunaNome,
    colunaCategoria: previa.sugestaoMapeamento!.colunaCategoria,
    colunaCodigoBarras: previa.sugestaoMapeamento!.colunaCodigoBarras,
    colunaUnidade: previa.sugestaoMapeamento!.colunaUnidade,
    colunaCustoUnitario: previa.sugestaoMapeamento!.colunaCustoUnitario,
    colunaPrecoVenda: previa.sugestaoMapeamento!.colunaPrecoVenda,
    colunaEstoqueAtual: previa.sugestaoMapeamento!.colunaEstoqueAtual,
    colunaEstoqueMinimo: previa.sugestaoMapeamento!.colunaEstoqueMinimo,
  });

  assert.equal(res.linhasValidas.length, 2);
  assert.equal(res.linhasRejeitadas.length, 1);
  assert.equal(res.linhasValidas[1].unidade, 'kg');
  assert.equal(res.linhasValidas[1].estoqueAtual, 12.5);
  // 28.50 * 40 + 18.00 * 12.5 = 1140 + 225 = 1365
  assert.equal(res.valorTotalEstoqueValido, 1365);
});

test('processarVendasComMapeamento calcula total derivado, ignora canceladas e normaliza pagamento', () => {
  const csv =
    'Dt Venda;Produto;Qtd;Vlr Unit;Total;Desconto;Pagamento;Status\n' +
    '15/12/2026;Camiseta Basica;2;69,90;139,80;0;Cartão Crédito;Confirmada\n' +
    '16/12/2026;Calca Jeans;1;149,90;;10,00;Pix;Confirmada\n' +
    '16/12/2026;Venda Estornada;1;50,00;50,00;0;Dinheiro;Cancelada\n' +
    ';Produto Sem Data;1;20,00;20,00;0;Dinheiro;Confirmada\n';

  const buf = Buffer.from(csv, 'utf-8');
  const previa = inspecionarArquivo(buf, 'vendas_pdv.csv', 'VENDAS');
  const mapa = previa.sugestaoMapeamento!;

  const res = processarVendasComMapeamento(buf, 'vendas_pdv.csv', {
    colunaDataHora: mapa.colunaDataHora,
    colunaItem: mapa.colunaItem,
    colunaQuantidade: mapa.colunaQuantidade,
    colunaValorUnitario: mapa.colunaValorUnitario,
    colunaValorTotal: mapa.colunaValorTotal,
    colunaDesconto: mapa.colunaDesconto,
    colunaFormaPagamento: mapa.colunaFormaPagamento,
    colunaSituacao: mapa.colunaSituacao,
  });

  assert.equal(res.linhasValidas.length, 2);
  assert.equal(res.linhasRejeitadas.length, 1);
  assert.equal(res.linhasValidas[0].formaPagamento, 'CREDITO');
  assert.equal(res.linhasValidas[1].formaPagamento, 'PIX');
  assert.equal(res.linhasValidas[1].valorTotal, 139.9);
  assert.equal(res.totalFaturamentoValido, 279.7);
});

test('processarDespesasComMapeamento normaliza sinal negativo, categoria e tipo automaticamente', () => {
  const csv =
    'Descrição;Categoria;Valor;Vencimento;Status\n' +
    'Aluguel Loja;Aluguel;-2.200,00;10/12/2026;Pago\n' +
    'Compra Fornecedor Tecidos;Fornecedor;1.500,50;20/12/2026;Em aberto\n';

  const buf = Buffer.from(csv, 'utf-8');
  const previa = inspecionarArquivo(buf, 'despesas.csv', 'DESPESAS');
  const mapa = previa.sugestaoMapeamento!;

  const res = processarDespesasComMapeamento(buf, 'despesas.csv', {
    colunaDescricao: mapa.colunaDescricao,
    colunaCategoria: mapa.colunaCategoria,
    colunaValor: mapa.colunaValor,
    colunaDataVencimento: mapa.colunaDataVencimento,
    colunaStatus: mapa.colunaStatus,
  });

  assert.equal(res.linhasValidas.length, 2);
  assert.equal(res.linhasValidas[0].tipo, 'FIXA');
  assert.equal(res.linhasValidas[0].categoria, 'ALUGUEL');
  assert.equal(res.linhasValidas[0].status, 'PAGA');
  assert.equal(res.linhasValidas[0].valor, 2200);
  assert.equal(res.linhasValidas[1].tipo, 'VARIAVEL');
  assert.equal(res.linhasValidas[1].categoria, 'MERCADORIA');
  assert.equal(res.linhasValidas[1].status, 'PENDENTE');
  assert.equal(res.totalDespesasValido, 3700.5);
});

test('extrairDadosNfeXml suporta destinatario CPF, entidades XML e bloqueia XXE', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <nfeProc>
    <NFe>
      <infNFe Id="NFe35261212345678000199550010000012341000012345">
        <ide><nNF>1234</nNF><dhEmi>2026-12-15T10:00:00-03:00</dhEmi></ide>
        <emit><CNPJ>12345678000199</CNPJ><xNome>TEXTIL ALFA &amp; CIA</xNome></emit>
        <dest><CPF>12345678901</CPF></dest>
        <det nItem="1">
          <prod>
            <cProd>001</cProd>
            <cEAN>7891000000012</cEAN>
            <xProd>CAMISETA ALGODAO &amp; LINHO</xProd>
            <NCM>61091000</NCM>
            <uCom>UN</uCom>
            <qCom>10.000</qCom>
            <vUnCom>25.50</vUnCom>
            <vProd>255.00</vProd>
          </prod>
        </det>
        <total><ICMSTot><vNF>255.00</vNF></ICMSTot></total>
        <cobr><dup><nDup>001</nDup><dVenc>2027-01-15</dVenc><vDup>255.00</vDup></dup></cobr>
      </infNFe>
    </NFe>
  </nfeProc>`;

  const nfe = extrairDadosNfeXml(xml);
  assert.equal(nfe.numeroNfe, '1234');
  assert.equal(nfe.razaoSocialEmitente, 'TEXTIL ALFA & CIA');
  assert.equal(nfe.cnpjDestinatario, '12345678901');
  assert.equal(nfe.valorTotalNfe, 255);
  assert.equal(nfe.itens.length, 1);
  assert.equal(nfe.itens[0].descricao, 'CAMISETA ALGODAO & LINHO');
  assert.equal(nfe.duplicatas.length, 1);

  assert.throws(
    () => extrairDadosNfeXml('<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><NFe/>'),
    /não seguro/i
  );
});
