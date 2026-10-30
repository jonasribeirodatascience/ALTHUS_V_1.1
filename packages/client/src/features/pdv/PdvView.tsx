import React from 'react';
import { Search, AlertCircle, Plus, ShoppingCart, Trash2, CheckCircle } from 'lucide-react';
import { ProdutoDTO, VendaDTO, formatBRL } from '@althus/shared';

export interface ItemCarrinho {
  produto: ProdutoDTO;
  variacao?: any;
  quantidade: number;
  precoUnitario: number;
  desconto: number;
}

export interface PdvViewProps {
  produtos: ProdutoDTO[];
  carrinho: ItemCarrinho[];
  buscaPdv: string;
  setBuscaPdv: (v: string) => void;
  alertaPdv: string | null;
  adicionarAoPdv: (prod: ProdutoDTO, variacao?: any) => void;
  setCarrinho: React.Dispatch<React.SetStateAction<ItemCarrinho[]>>;
  descontoTotalPdv: number;
  setDescontoTotalPdv: (v: number) => void;
  formaPagamentoPdv: string;
  setFormaPagamentoPdv: (v: string) => void;
  clientePdvNome: string;
  setClientePdvNome: (v: string) => void;
  clientePdvTelefone: string;
  setClientePdvTelefone: (v: string) => void;
  totalFinalPdv: number;
  confirmarVendaPdv: () => void;
  comprovanteVenda: VendaDTO | null;
  setComprovanteVenda: (v: VendaDTO | null) => void;
}

export const PdvView: React.FC<PdvViewProps> = ({
  produtos,
  carrinho,
  buscaPdv,
  setBuscaPdv,
  alertaPdv,
  adicionarAoPdv,
  setCarrinho,
  descontoTotalPdv,
  setDescontoTotalPdv,
  formaPagamentoPdv,
  setFormaPagamentoPdv,
  clientePdvNome,
  setClientePdvNome,
  clientePdvTelefone,
  setClientePdvTelefone,
  totalFinalPdv,
  confirmarVendaPdv,
  comprovanteVenda,
  setComprovanteVenda,
}) => {
  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LADO ESQUERDO: CATÁLOGO RÁPIDO & BUSCA */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-3">
            <Search className="w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Ler código de barras ou buscar por nome..."
              value={buscaPdv}
              onChange={(e) => setBuscaPdv(e.target.value)}
              className="w-full text-base focus:outline-none"
              autoFocus
            />
          </div>

          {alertaPdv && (
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>{alertaPdv}</span>
            </div>
          )}

          {/* Grid de Produtos Disponíveis */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {produtos
              .filter((p) => p.ativo && p.nome.toLowerCase().includes(buscaPdv.toLowerCase()))
              .map((p) => (
                <div
                  key={p.id}
                  className="bg-white p-4 rounded-xl border border-slate-200 hover:border-emerald-500 transition shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex justify-between items-start">
                      <h4 className="font-bold text-slate-900 text-sm">{p.nome}</h4>
                      <span className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                        {p.unidade}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono">
                      {p.codigoBarras || 'Sem barcode'}
                    </p>
                    <div className="mt-2 text-lg font-extrabold text-emerald-800 font-mono">
                      {formatBRL(p.precoVenda)}
                      {p.unidade === 'kg' && <span className="text-xs font-normal text-slate-500"> / kg</span>}
                    </div>
                  </div>

                  {/* Botões de Ação / Variações */}
                  <div className="mt-3 pt-3 border-t border-slate-100">
                    {p.possuiVariacoes && p.variacoes ? (
                      <div className="space-y-1.5">
                        <span className="text-[11px] text-slate-500 font-medium block">Escolha Tamanho & Cor:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {p.variacoes.map((v) => (
                            <button
                              key={v.id}
                              onClick={() => adicionarAoPdv(p, v)}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-emerald-100 hover:text-emerald-900 text-slate-800 text-xs font-semibold rounded border border-slate-200 transition"
                            >
                              {v.tamanho} - {v.cor} ({v.estoqueAtual} un)
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => adicionarAoPdv(p)}
                        className="w-full py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Adicionar à Venda</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>

        {/* LADO DIREITO: CUPOM / CAIXA EM ANDAMENTO */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                <ShoppingCart className="w-4 h-4 text-emerald-700" />
                <span>Venda Atual (Caixa)</span>
              </h3>
              <button
                onClick={() => setCarrinho([])}
                className="text-xs text-red-600 hover:underline"
              >
                Limpar
              </button>
            </div>

            {/* Lista de Itens no Carrinho */}
            {carrinho.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-sm">
                Nenhum item adicionado ao carrinho.
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {carrinho.map((item, idx) => (
                  <div key={idx} className="p-2.5 bg-slate-50 rounded-lg text-xs flex justify-between items-center">
                    <div>
                      <div className="font-bold text-slate-800">{item.produto.nome}</div>
                      {item.variacao && (
                        <div className="text-[11px] text-slate-500">
                          Tam: {item.variacao.tamanho} · Cor: {item.variacao.cor}
                        </div>
                      )}
                      <div className="text-slate-600 font-mono">
                        {item.quantidade} {item.produto.unidade} × {formatBRL(item.precoUnitario)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold font-mono text-slate-900">
                        {formatBRL(item.quantidade * item.precoUnitario)}
                      </div>
                      <button
                        onClick={() => setCarrinho((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-red-500 hover:text-red-700 mt-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* FORMA DE PAGAMENTO & FECHAMENTO */}
          <div className="mt-4 pt-4 border-t border-slate-200 space-y-3">
            {/* Desconto */}
            <div className="flex justify-between items-center text-xs">
              <span className="font-medium text-slate-600">Desconto (R$):</span>
              <input
                type="number"
                step="0.50"
                value={descontoTotalPdv}
                onChange={(e) => setDescontoTotalPdv(parseFloat(e.target.value) || 0)}
                className="w-24 p-1 border border-slate-300 rounded text-right font-mono text-xs"
              />
            </div>

            {/* Forma de Pagamento */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Forma de Pagamento (RN-02)
              </label>
              <select
                value={formaPagamentoPdv}
                onChange={(e) => setFormaPagamentoPdv(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg text-xs font-medium bg-white"
              >
                <option value="DINHEIRO">💵 Dinheiro</option>
                <option value="PIX">⚡ PIX</option>
                <option value="DEBITO">💳 Cartão de Débito</option>
                <option value="CREDITO">💳 Cartão de Crédito</option>
                <option value="A_PRAZO">📒 A Prazo (Fiado - F-18)</option>
              </select>
            </div>

            {/* Se fiado, pede cliente */}
            {formaPagamentoPdv === 'A_PRAZO' && (
              <div className="p-2.5 bg-amber-50 rounded-lg border border-amber-200 space-y-2">
                <span className="text-[11px] font-bold text-amber-900 block">Identificação Obrigatória (Fiado):</span>
                <input
                  type="text"
                  placeholder="Nome do Cliente..."
                  value={clientePdvNome}
                  onChange={(e) => setClientePdvNome(e.target.value)}
                  className="w-full p-1.5 border border-amber-300 rounded text-xs bg-white"
                />
                <input
                  type="text"
                  placeholder="Telefone (opcional)..."
                  value={clientePdvTelefone}
                  onChange={(e) => setClientePdvTelefone(e.target.value)}
                  className="w-full p-1.5 border border-amber-300 rounded text-xs bg-white"
                />
              </div>
            )}

            {/* Total e Botão Confirmar */}
            <div className="flex justify-between items-baseline pt-2">
              <span className="text-xs font-semibold text-slate-500 uppercase">Total a Pagar</span>
              <span className="text-2xl font-black text-emerald-800 font-mono">
                {formatBRL(totalFinalPdv)}
              </span>
            </div>

            <button
              onClick={confirmarVendaPdv}
              className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-bold shadow-md hover:shadow-lg transition flex items-center justify-center space-x-2"
            >
              <CheckCircle className="w-5 h-5" />
              <span>Confirmar Venda (&lt; 60s)</span>
            </button>
          </div>
        </div>
      </div>

      {/* MODAL / RECIBO GERENCIAL APÓS VENDA NO PDV */}
      {comprovanteVenda && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="text-center">
              <CheckCircle className="w-12 h-12 text-emerald-600 mx-auto mb-2" />
              <h3 className="font-bold text-slate-900 text-lg">Venda Confirmada!</h3>
              <p className="text-xs text-slate-500">Comprovante Gerencial de Venda</p>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs font-mono space-y-2">
              <div className="flex justify-between border-b pb-1">
                <span>Venda #{comprovanteVenda.id.slice(0, 8)}</span>
                <span>{new Date(comprovanteVenda.dataHoraVenda).toLocaleTimeString()}</span>
              </div>
              {comprovanteVenda.itens?.map((it, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{it.quantidade}x {it.produtoNome} {it.tamanho ? `(${it.tamanho})` : ''}</span>
                  <span>{formatBRL(it.valorTotal)}</span>
                </div>
              ))}
              <div className="border-t pt-1 flex justify-between font-bold text-slate-900">
                <span>TOTAL PAGO ({comprovanteVenda.formaPagamento})</span>
                <span>{formatBRL(comprovanteVenda.valorLiquido)}</span>
              </div>
            </div>

            <div className="text-[10px] text-slate-400 text-center">
              Documento não fiscal emitido para conferência.
            </div>

            <button
              onClick={() => setComprovanteVenda(null)}
              className="w-full py-2 bg-slate-800 text-white rounded-lg text-xs font-bold hover:bg-slate-700"
            >
              Nova Venda
            </button>
          </div>
        </div>
      )}
    </>
  );
};
