import React, { useState, useMemo } from 'react';
import {
  Package,
  AlertTriangle,
  Clock,
  Archive,
  Plus,
} from 'lucide-react';
import { ProdutoDTO, VendaDTO, UserRole, formatBRL, roundCurrency } from '@althus/shared';
import { IndicatorExplainer } from '../../components/IndicatorExplainer';

export interface ProdutosViewProps {
  produtos: ProdutoDTO[];
  vendas?: VendaDTO[];
  coberturaDias?: number;
  role: UserRole;
  onRequestSafeguard: (produtoId: string, produtoNome: string) => void;
  onReporEstoque?: (produtoId: string, quantidadeAdicional: number) => void;
  onNovoProduto?: (novo: Omit<ProdutoDTO, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

export const ProdutosView: React.FC<ProdutosViewProps> = ({
  produtos,
  vendas = [],
  coberturaDias = 0,
  role,
  onRequestSafeguard,
  onReporEstoque,
  onNovoProduto,
}) => {
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'baixo' | 'semGiro'>('todos');

  const produtosAtivos = useMemo(
    () => produtos.filter((p) => !p.deletedAt && p.ativo),
    [produtos]
  );

  const valorEstoqueTotal = useMemo(() => {
    const soma = produtosAtivos.reduce(
      (acc, p) => roundCurrency(acc + p.estoqueAtual * p.custoUnitario),
      0
    );
    return soma;
  }, [produtosAtivos]);

  const produtosBaixoCount = useMemo(() => {
    return produtosAtivos.filter((p) => p.estoqueAtual <= p.estoqueMinimo).length;
  }, [produtosAtivos]);

  const produtosSemGiro = useMemo(() => {
    const limite60Dias = Date.now() - 60 * 24 * 60 * 60 * 1000;
    const vendidosRecente = new Set<string>();
    for (const v of vendas) {
      if (v.deletedAt || v.status !== 'CONFIRMADA') continue;
      if (new Date(v.dataHoraVenda).getTime() >= limite60Dias) {
        for (const item of v.itens || []) {
          vendidosRecente.add(item.produtoId);
        }
      }
    }
    return produtosAtivos.filter((p) => {
      if (p.estoqueAtual <= 0) return false;
      const criadoEm = p.createdAt ? new Date(p.createdAt).getTime() : Date.now();
      return criadoEm < limite60Dias && !vendidosRecente.has(p.id);
    });
  }, [produtosAtivos, vendas]);

  const listaExibida = useMemo(() => {
    if (filtroStatus === 'baixo') {
      return produtosAtivos.filter((p) => p.estoqueAtual <= p.estoqueMinimo);
    }
    if (filtroStatus === 'semGiro') {
      return produtosSemGiro;
    }
    return produtosAtivos;
  }, [produtosAtivos, produtosSemGiro, filtroStatus]);

  const handleRepor = (p: ProdutoDTO) => {
    const qtdStr = prompt(
      `Reposição rápida de estoque para "${p.nome}"\nSaldo atual: ${p.estoqueAtual} ${p.unidade}.\nQuantas unidades deseja adicionar ao estoque?`,
      '10'
    );
    if (!qtdStr) return;
    const qtd = parseFloat(qtdStr.replace(',', '.')) || 0;
    if (qtd > 0) {
      if (onReporEstoque) {
        onReporEstoque(p.id, qtd);
      } else {
        alert(`Estoque de "${p.nome}" atualizado (+${qtd} ${p.unidade}).`);
      }
    }
  };

  const handleCriarProduto = () => {
    const nome = prompt('Nome do novo produto:');
    if (!nome || !nome.trim()) return;
    const categoria = prompt('Categoria (ex: Vestuário, Mercearia, Bebidas):', '') || 'Geral';
    const precoStr = prompt('Preço de venda (R$):', '') || '0';
    const custoStr = prompt('Custo de compra unitário (R$):', '') || '0';
    const estoqueStr = prompt('Quantidade inicial em estoque:', '') || '0';

    const precoVenda = Math.max(0, roundCurrency(parseFloat(precoStr.replace(',', '.')) || 0));
    const custoUnitario = Math.max(0, roundCurrency(parseFloat(custoStr.replace(',', '.')) || 0));
    const estoqueAtual = Math.max(0, roundCurrency(parseFloat(estoqueStr.replace(',', '.')) || 0));

    if (onNovoProduto) {
      onNovoProduto({
        empresaId: '',
        nome: nome.trim(),
        categoria: categoria.trim() || 'Geral',
        unidade: 'un',
        custoUnitario,
        precoVenda,
        estoqueAtual,
        estoqueMinimo: 5,
        ativo: true,
        possuiVariacoes: false,
      });
    } else {
      alert(`Produto "${nome.trim()}" cadastrado com sucesso!`);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. FAIXA DE 4 KPIs DE ESTOQUE (Fiel a Produtos & Estoque@2x.png + Explicação Obrigatória) */}
      <section
        aria-label="Resumo do estoque"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {/* KPI 1: ESTOQUE TOTAL */}
        <div className="althus-card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                ESTOQUE TOTAL
              </span>
              <IndicatorExplainer
                titulo="Valor do Estoque Total"
                significado="Mostra quanto dinheiro da sua empresa está investido nas mercadorias armazenadas atualmente na loja."
                comoCalculado="Soma de (Quantidade em Estoque × Custo de Compra Unitário) de cada produto ativo."
              />
            </div>
            <div className="text-2xl font-extrabold text-[#1E293B] mt-0.5">
              {formatBRL(valorEstoqueTotal)}
            </div>
          </div>
        </div>

        {/* KPI 2: ESTOQUE BAIXO */}
        <div className="althus-card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#B91C1C] text-white flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                ESTOQUE BAIXO
              </span>
              <IndicatorExplainer
                titulo="Produtos com Estoque Baixo"
                significado="Quantidade de produtos cujo saldo atual já atingiu ou ficou abaixo do limite mínimo de segurança para não faltar mercadoria ao cliente."
                comoCalculado="Contagem de produtos ativos em que o Estoque Atual é menor ou igual ao Estoque Mínimo configurado."
              />
            </div>
            <div className="text-2xl font-extrabold text-[#1E293B] mt-0.5">
              {produtosBaixoCount} {produtosBaixoCount === 1 ? 'produto' : 'produtos'}
            </div>
          </div>
        </div>

        {/* KPI 3: SEM GIRO (> 60 DIAS) */}
        <div className="althus-card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#B45309] text-white flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                SEM GIRO (&gt; 60 DIAS)
              </span>
              <IndicatorExplainer
                titulo="Itens Sem Giro (> 60 dias)"
                significado="Itens que estão parados na prateleira há mais de dois meses sem nenhuma venda realizada."
                comoCalculado="Contagem de produtos com saldo positivo em estoque que não tiveram venda registrada nos últimos 60 dias."
              />
            </div>
            <div className="text-2xl font-extrabold text-[#1E293B] mt-0.5">
              {produtosSemGiro.length} {produtosSemGiro.length === 1 ? 'item' : 'itens'}
            </div>
          </div>
        </div>

        {/* KPI 4: COBERTURA */}
        <div className="althus-card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#047857] text-white flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                COBERTURA
              </span>
              <IndicatorExplainer
                titulo="Cobertura Média de Estoque"
                significado="Estima por quantos dias o seu estoque atual consegue atender às vendas da loja mantendo o ritmo médio diário."
                comoCalculado="Total de Unidades em Estoque ÷ Média de Unidades Vendidas por Dia nos últimos 30 dias."
              />
            </div>
            <div className="text-2xl font-extrabold text-[#1E293B] mt-0.5">
              {Math.round(coberturaDias)} {Math.round(coberturaDias) === 1 ? 'dia' : 'dias'}
            </div>
          </div>
        </div>
      </section>

      {/* 2. CARTÃO PRINCIPAL DE LISTAGEM E FILTROS (Fiel a Produtos & Estoque@2x.png) */}
      <section className="althus-card p-5 space-y-5">
        {/* Barra Superior: Filtros à esquerda + Botão Novo Produto à direita */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFiltroStatus('todos')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[44px] border transition ${
                filtroStatus === 'todos'
                  ? 'bg-[#EFF6FF] text-[#0056B3] border-[#0056B3]'
                  : 'bg-white text-[#1E293B] border-[#E2E8F0] hover:bg-[#F8FAFC]'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setFiltroStatus('baixo')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[44px] border transition ${
                filtroStatus === 'baixo'
                  ? 'bg-[#EFF6FF] text-[#0056B3] border-[#0056B3]'
                  : 'bg-white text-[#1E293B] border-[#E2E8F0] hover:bg-[#F8FAFC]'
              }`}
            >
              Estoque baixo
            </button>
            <button
              type="button"
              onClick={() => setFiltroStatus('semGiro')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[44px] border transition ${
                filtroStatus === 'semGiro'
                  ? 'bg-[#EFF6FF] text-[#0056B3] border-[#0056B3]'
                  : 'bg-white text-[#1E293B] border-[#E2E8F0] hover:bg-[#F8FAFC]'
              }`}
            >
              Sem giro
            </button>
          </div>

          <button
            type="button"
            onClick={handleCriarProduto}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-xl text-xs font-bold shadow-sm transition"
          >
            <Plus className="w-4 h-4" strokeWidth={2} />
            <span>Novo produto</span>
          </button>
        </div>

        {/* Tabela Responsiva */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] text-[#64748B] text-xs font-medium">
              <tr>
                <th className="py-3 px-4">Produto</th>
                <th className="py-3 px-4">Categoria</th>
                <th className="py-3 px-4 text-right">Em estoque</th>
                {role === 'DONO' && <th className="py-3 px-4 text-right">Custo de compra</th>}
                <th className="py-3 px-4 text-right">Preço de venda</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7] text-[13px]">
              {listaExibida.map((p) => {
                const isBaixo = p.estoqueAtual <= p.estoqueMinimo;
                return (
                  <tr key={p.id} className="hover:bg-[#F8FAFC] transition">
                    <td className="py-3.5 px-4 font-semibold text-[#1E293B]">{p.nome}</td>
                    <td className="py-3.5 px-4 text-xs text-[#64748B]">{p.categoria}</td>
                    <td className="py-3.5 px-4 text-right text-[#1E293B]">
                      {p.estoqueAtual} {p.unidade}.
                    </td>
                    {role === 'DONO' && (
                      <td className="py-3.5 px-4 text-right text-[#64748B]">
                        {formatBRL(p.custoUnitario)}
                      </td>
                    )}
                    <td className="py-3.5 px-4 text-right font-semibold text-[#1E293B]">
                      {formatBRL(p.precoVenda)}
                    </td>
                    <td className="py-3.5 px-4">
                      {isBaixo ? (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FEE2E2] text-[#B91C1C]">
                          Estoque baixo
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#D1FAE5] text-[#047857]">
                          Estoque normal
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => handleRepor(p)}
                          className="text-xs font-bold text-[#0056B3] hover:underline min-h-[36px] px-2"
                        >
                          Repor
                        </button>
                        {role === 'DONO' && (
                          <button
                            type="button"
                            onClick={() => onRequestSafeguard(p.id, p.nome)}
                            aria-label={`Arquivar ou remover ${p.nome}`}
                            title="Arquivar produto com segurança"
                            className="p-2 rounded-lg text-[#64748B] hover:text-[#B45309] hover:bg-[#FEF3C7]/60 transition"
                          >
                            <Archive className="w-4 h-4" strokeWidth={1.8} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
