import React, { useEffect, useMemo, useState } from 'react';
import {
  Package,
  AlertTriangle,
  Clock,
  Archive,
  Plus,
  X,
  Check,
  Tag,
  Barcode,
  DollarSign,
  Boxes,
  ChevronDown,
  TrendingUp,
  Layers,
  Loader2,
  CheckCircle2,
  Search,
  Edit3,
} from 'lucide-react';
import {
  ProdutoDTO,
  UnidadeMedida,
  VendaDTO,
  UserRole,
  formatBRL,
  formatPercent,
  roundCurrency,
  calcularMargemContribuicaoProduto,
} from '@althus/shared';
import { IndicatorExplainer } from '../../components/IndicatorExplainer';
import { NumericInput } from '../../components/NumericInput';

export interface ProdutosViewProps {
  produtos: ProdutoDTO[];
  vendas?: VendaDTO[];
  coberturaDias?: number;
  taxaDespesasVariaveisPct?: number;
  role: UserRole;
  onRequestSafeguard: (produtoId: string, produtoNome: string) => void;
  onReporEstoque?: (produtoId: string, quantidadeAdicional: number) => void | Promise<void>;
  onNovoProduto?: (
    novo: Omit<ProdutoDTO, 'id' | 'createdAt' | 'updatedAt'>
  ) => void | Promise<void>;
  onEditarProduto?: (
    produtoId: string,
    dados: Partial<
      Pick<
        ProdutoDTO,
        | 'nome'
        | 'categoria'
        | 'codigoBarras'
        | 'unidade'
        | 'custoUnitario'
        | 'precoVenda'
        | 'estoqueMinimo'
      >
    >
  ) => void | Promise<void>;
}

const CATEGORIAS_PADRAO_PRODUTO: string[] = [
  'Vestuário e Moda',
  'Calçados',
  'Acessórios e Bolsas',
  'Mercearia e Alimentos',
  'Bebidas',
  'Padaria e Confeitaria',
  'Hortifrúti e Açougue',
  'Cosméticos e Perfumaria',
  'Higiene e Limpeza',
  'Eletrônicos e Celulares',
  'Casa e Decoração',
  'Papelaria e Presentes',
  'Pet Shop',
  'Autopeças e Ferramentas',
  'Geral',
];

const OPCAO_OUTRA_CATEGORIA = '__OUTRA__';

export const ProdutosView: React.FC<ProdutosViewProps> = ({
  produtos,
  vendas = [],
  coberturaDias = 0,
  taxaDespesasVariaveisPct = 0,
  role,
  onRequestSafeguard,
  onReporEstoque,
  onNovoProduto,
  onEditarProduto,
}) => {
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'baixo' | 'semGiro'>('todos');
  const [busca, setBusca] = useState('');
  const [avisoSucesso, setAvisoSucesso] = useState<string | null>(null);

  // Estado da caixa lateral (Drawer) de cadastro/edição de produto
  const [drawerAberto, setDrawerAberto] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState<ProdutoDTO | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [nome, setNome] = useState('');
  const [categoriaSelecionada, setCategoriaSelecionada] = useState('');
  const [categoriaPersonalizada, setCategoriaPersonalizada] = useState('');
  const [codigoBarras, setCodigoBarras] = useState('');
  const [unidade, setUnidade] = useState<UnidadeMedida>('un');
  const [custoUnitario, setCustoUnitario] = useState<number | undefined>(undefined);
  const [precoVenda, setPrecoVenda] = useState<number | undefined>(undefined);
  const [estoqueAtual, setEstoqueAtual] = useState<number | undefined>(undefined);
  const [estoqueMinimo, setEstoqueMinimo] = useState<number | undefined>(5);
  const [erroForm, setErroForm] = useState<string | null>(null);

  // Modal de reposição de estoque
  const [produtoRepor, setProdutoRepor] = useState<ProdutoDTO | null>(null);
  const [qtdRepor, setQtdRepor] = useState<number | undefined>(undefined);
  const [erroRepor, setErroRepor] = useState<string | null>(null);
  const [salvandoRepor, setSalvandoRepor] = useState(false);

  // Fecha drawer/modal com tecla Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (produtoRepor) setProdutoRepor(null);
        else if (drawerAberto) setDrawerAberto(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerAberto, produtoRepor]);

  const dispararSucesso = (mensagem: string) => {
    setAvisoSucesso(mensagem);
    setTimeout(() => setAvisoSucesso(null), 4000);
  };

  const produtosAtivos = useMemo(
    () => produtos.filter((p) => !p.deletedAt && p.ativo),
    [produtos]
  );

  // Lista suspensa de categorias: une padrões + categorias já cadastradas pela empresa
  const categoriasDisponiveis = useMemo(() => {
    const set = new Set<string>(CATEGORIAS_PADRAO_PRODUTO);
    for (const p of produtosAtivos) {
      if (p.categoria && p.categoria.trim()) {
        set.add(p.categoria.trim());
      }
    }
    return Array.from(set);
  }, [produtosAtivos]);

  const valorEstoqueTotal = useMemo(() => {
    return produtosAtivos.reduce(
      (acc, p) => roundCurrency(acc + p.estoqueAtual * p.custoUnitario),
      0
    );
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
    let base = produtosAtivos;
    if (filtroStatus === 'baixo') {
      base = produtosAtivos.filter((p) => p.estoqueAtual <= p.estoqueMinimo);
    } else if (filtroStatus === 'semGiro') {
      base = produtosSemGiro;
    }

    const termo = busca.trim().toLowerCase();
    if (!termo) return base;
    return base.filter(
      (p) =>
        p.nome.toLowerCase().includes(termo) ||
        p.categoria.toLowerCase().includes(termo) ||
        (p.codigoBarras || '').toLowerCase().includes(termo)
    );
  }, [produtosAtivos, produtosSemGiro, filtroStatus, busca]);

  // Prévia em tempo real de Margem de Contribuição unitária no formulário
  const previaMargem = useMemo(() => {
    const preco = roundCurrency(precoVenda ?? 0);
    if (preco <= 0) return null;
    const mc = calcularMargemContribuicaoProduto(
      preco,
      roundCurrency(custoUnitario ?? 0),
      taxaDespesasVariaveisPct
    );
    return {
      lucroUnitario: mc.margemUnitaria,
      margemPct: mc.margemPercentual,
      despesaVariavelUnitaria: mc.despesaVariavelUnitaria,
      abaixoCusto: mc.status === 'NEGATIVA',
    };
  }, [custoUnitario, precoVenda, taxaDespesasVariaveisPct]);

  const abrirCadastroProduto = () => {
    setProdutoEditando(null);
    setNome('');
    setCategoriaSelecionada('');
    setCategoriaPersonalizada('');
    setCodigoBarras('');
    setUnidade('un');
    setCustoUnitario(undefined);
    setPrecoVenda(undefined);
    setEstoqueAtual(undefined);
    setEstoqueMinimo(5);
    setErroForm(null);
    setDrawerAberto(true);
  };

  const abrirEdicaoProduto = (p: ProdutoDTO) => {
    setProdutoEditando(p);
    setNome(p.nome);
    if (categoriasDisponiveis.includes(p.categoria)) {
      setCategoriaSelecionada(p.categoria);
      setCategoriaPersonalizada('');
    } else {
      setCategoriaSelecionada(OPCAO_OUTRA_CATEGORIA);
      setCategoriaPersonalizada(p.categoria || '');
    }
    setCodigoBarras(p.codigoBarras || '');
    setUnidade(p.unidade);
    setCustoUnitario(p.custoUnitario);
    setPrecoVenda(p.precoVenda);
    setEstoqueAtual(p.estoqueAtual);
    setEstoqueMinimo(p.estoqueMinimo);
    setErroForm(null);
    setDrawerAberto(true);
  };

  const handleSalvarNovoProduto = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroForm(null);

    const nomeLimpo = nome.trim();
    if (nomeLimpo.length < 2) {
      setErroForm('Informe o nome do produto (mínimo de 2 caracteres).');
      return;
    }

    const categoriaFinal =
      categoriaSelecionada === OPCAO_OUTRA_CATEGORIA
        ? categoriaPersonalizada.trim()
        : categoriaSelecionada.trim();

    if (!categoriaFinal) {
      setErroForm('Selecione uma categoria na lista suspensa ou informe uma nova categoria.');
      return;
    }

    const custoFinal = roundCurrency(custoUnitario ?? 0);
    const precoFinal = roundCurrency(precoVenda ?? 0);
    const estoqueFinal = roundCurrency(estoqueAtual ?? 0);
    const minimoFinal = roundCurrency(estoqueMinimo ?? 0);

    if (custoFinal < 0) {
      setErroForm('O custo de compra não pode ser negativo.');
      return;
    }
    if (precoFinal <= 0) {
      setErroForm('Informe um preço de venda maior que R$ 0,00.');
      return;
    }
    if (estoqueFinal < 0 || minimoFinal < 0) {
      setErroForm('As quantidades de estoque não podem ser negativas.');
      return;
    }

    setSalvando(true);
    try {
      if (produtoEditando) {
        if (onEditarProduto) {
          await onEditarProduto(produtoEditando.id, {
            nome: nomeLimpo,
            categoria: categoriaFinal,
            codigoBarras: codigoBarras.trim(),
            unidade,
            custoUnitario: custoFinal,
            precoVenda: precoFinal,
            estoqueMinimo: minimoFinal,
          });
        }
        setDrawerAberto(false);
        setProdutoEditando(null);
        dispararSucesso(
          `Produto "${nomeLimpo}" atualizado! Novo preço de venda: ${formatBRL(precoFinal)}.`
        );
      } else {
        if (onNovoProduto) {
          await onNovoProduto({
            empresaId: '',
            nome: nomeLimpo,
            categoria: categoriaFinal,
            codigoBarras: codigoBarras.trim() || undefined,
            unidade,
            custoUnitario: custoFinal,
            precoVenda: precoFinal,
            estoqueAtual: estoqueFinal,
            estoqueMinimo: minimoFinal,
            ativo: true,
            possuiVariacoes: false,
          });
        }
        setDrawerAberto(false);
        dispararSucesso(`Produto "${nomeLimpo}" cadastrado com sucesso!`);
      }
    } catch (err: any) {
      setErroForm(
        err?.message ||
          (produtoEditando
            ? 'Não foi possível atualizar o produto. Tente novamente.'
            : 'Não foi possível cadastrar o produto. Tente novamente.')
      );
    } finally {
      setSalvando(false);
    }
  };

  const abrirModalRepor = (p: ProdutoDTO) => {
    setProdutoRepor(p);
    setQtdRepor(undefined);
    setErroRepor(null);
  };

  const handleConfirmarRepor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!produtoRepor) return;
    const qtd = roundCurrency(qtdRepor ?? 0);
    if (qtd <= 0) {
      setErroRepor('Informe uma quantidade maior que zero para adicionar ao estoque.');
      return;
    }

    setSalvandoRepor(true);
    try {
      if (onReporEstoque) {
        await onReporEstoque(produtoRepor.id, qtd);
      }
      dispararSucesso(
        `Estoque de "${produtoRepor.nome}" atualizado (+${qtd} ${produtoRepor.unidade}).`
      );
      setProdutoRepor(null);
    } catch (err: any) {
      setErroRepor(err?.message || 'Não foi possível repor o estoque. Tente novamente.');
    } finally {
      setSalvandoRepor(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Aviso de confirmação na tela */}
      {avisoSucesso && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-[#D1FAE5] border border-[#10B981] text-xs font-bold text-[#047857] flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span>{avisoSucesso}</span>
          </div>
          <button
            type="button"
            onClick={() => setAvisoSucesso(null)}
            className="text-[#047857] hover:underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* 1. FAIXA DE 4 KPIs DE ESTOQUE (Compactos, retangulares e títulos 100% legíveis) */}
      <section
        aria-label="Resumo do estoque"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5"
      >
        {/* KPI 1: ESTOQUE TOTAL */}
        <div className="althus-card px-4 py-3.5 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#DBEAFE] text-[#0056B3] flex items-center justify-center shrink-0">
                <Package className="w-4 h-4" strokeWidth={2} />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#475569] leading-tight">
                Estoque Total
              </span>
            </div>
            <IndicatorExplainer
              titulo="Valor do Estoque Total"
              significado="Mostra quanto dinheiro da sua empresa está investido nas mercadorias armazenadas atualmente na loja."
              comoCalculado="Soma de (Quantidade em Estoque × Custo de Compra Unitário) de cada produto ativo."
            />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-extrabold text-[#1E293B] tabular-nums tracking-tight">
              {formatBRL(valorEstoqueTotal)}
            </span>
            <span className="text-[11px] text-[#64748B] shrink-0">a custo</span>
          </div>
        </div>

        {/* KPI 2: ESTOQUE BAIXO */}
        <div className="althus-card px-4 py-3.5 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" strokeWidth={2} />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#475569] leading-tight">
                Estoque Baixo
              </span>
            </div>
            <IndicatorExplainer
              titulo="Produtos com Estoque Baixo"
              significado="Quantidade de produtos cujo saldo atual já atingiu ou ficou abaixo do limite mínimo de segurança para não faltar mercadoria ao cliente."
              comoCalculado="Contagem de produtos ativos em que o Estoque Atual é menor ou igual ao Estoque Mínimo configurado."
            />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-extrabold text-[#1E293B] tabular-nums tracking-tight">
              {produtosBaixoCount} {produtosBaixoCount === 1 ? 'produto' : 'produtos'}
            </span>
            <span className="text-[11px] text-[#64748B] shrink-0">para repor</span>
          </div>
        </div>

        {/* KPI 3: SEM GIRO (> 60 DIAS) */}
        <div className="althus-card px-4 py-3.5 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" strokeWidth={2} />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#475569] leading-tight">
                Sem Giro (&gt; 60 dias)
              </span>
            </div>
            <IndicatorExplainer
              titulo="Itens Sem Giro (> 60 dias)"
              significado="Itens que estão parados na prateleira há mais de dois meses sem nenhuma venda realizada."
              comoCalculado="Contagem de produtos com saldo positivo em estoque que não tiveram venda registrada nos últimos 60 dias."
            />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-extrabold text-[#1E293B] tabular-nums tracking-tight">
              {produtosSemGiro.length} {produtosSemGiro.length === 1 ? 'item' : 'itens'}
            </span>
            <span className="text-[11px] text-[#64748B] shrink-0">parados</span>
          </div>
        </div>

        {/* KPI 4: COBERTURA */}
        <div className="althus-card px-4 py-3.5 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#D1FAE5] text-[#047857] flex items-center justify-center shrink-0">
                <Boxes className="w-4 h-4" strokeWidth={2} />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#475569] leading-tight">
                Cobertura de Estoque
              </span>
            </div>
            <IndicatorExplainer
              titulo="Cobertura Média de Estoque"
              significado="Estima por quantos dias o seu estoque atual consegue atender às vendas da loja mantendo o ritmo médio diário."
              comoCalculado="Total de Unidades em Estoque ÷ Média de Unidades Vendidas por Dia nos últimos 30 dias."
            />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-extrabold text-[#1E293B] tabular-nums tracking-tight">
              {Math.round(coberturaDias)} {Math.round(coberturaDias) === 1 ? 'dia' : 'dias'}
            </span>
            <span className="text-[11px] text-[#64748B] shrink-0">estimativa</span>
          </div>
        </div>
      </section>

      {/* 2. CARTÃO PRINCIPAL DE LISTAGEM E FILTROS */}
      <section className="althus-card p-5 space-y-5">
        {/* Barra Superior: Filtros + Busca + Botão Novo Produto */}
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
              Todos ({produtosAtivos.length})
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
              Estoque baixo ({produtosBaixoCount})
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
              Sem giro ({produtosSemGiro.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-1 sm:flex-initial justify-end">
            {produtosAtivos.length > 0 && (
              <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar produto ou categoria..."
                  className="w-full pl-9 pr-3.5 py-2 min-h-[44px] rounded-xl border border-[#E2E8F0] text-xs text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
                />
              </div>
            )}

            {role === 'DONO' && (
              <button
                type="button"
                onClick={abrirCadastroProduto}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-xl text-xs font-bold shadow-sm transition shrink-0"
              >
                <Plus className="w-4 h-4" strokeWidth={2} />
                <span>Novo produto</span>
              </button>
            )}
          </div>
        </div>

        {/* Estado vazio ou Tabela Responsiva */}
        {listaExibida.length === 0 ? (
          <div className="p-10 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#0056B3] flex items-center justify-center mx-auto">
              <Package className="w-6 h-6" strokeWidth={1.8} />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#1E293B]">
                {produtosAtivos.length === 0
                  ? 'Nenhum produto cadastrado ainda'
                  : 'Nenhum produto encontrado neste filtro'}
              </h3>
              <p className="text-xs text-[#64748B] max-w-md mx-auto">
                {produtosAtivos.length === 0
                  ? 'Cadastre seus produtos com categoria, custo, preço de venda e estoque inicial para liberar o PDV e os indicadores de lucro.'
                  : 'Tente limpar a busca ou selecionar a aba "Todos" para ver todo o catálogo.'}
              </p>
            </div>
            {produtosAtivos.length === 0 && role === 'DONO' && (
              <button
                type="button"
                onClick={abrirCadastroProduto}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-xl text-xs font-bold shadow-sm transition"
              >
                <Plus className="w-4 h-4" strokeWidth={2} />
                <span>Cadastrar primeiro produto</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] text-[#64748B] text-xs font-medium">
                <tr>
                  <th className="py-3 px-4">Produto</th>
                  <th className="py-3 px-4">Categoria</th>
                  <th className="py-3 px-4 text-right">Em estoque</th>
                  {role === 'DONO' && <th className="py-3 px-4 text-right">Custo de compra</th>}
                  <th className="py-3 px-4 text-right">Preço de venda</th>
                  {role === 'DONO' && (
                    <th className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <span>Margem de Contribuição</span>
                        <IndicatorExplainer
                          titulo="Margem de Contribuição por Produto"
                          significado="Mostra quanto sobra em reais e em percentual de cada unidade vendida para pagar as despesas fixas e gerar lucro."
                          comoCalculado={
                            taxaDespesasVariaveisPct > 0
                              ? `Preço de Venda − Custo de Compra − Despesas Variáveis (${formatPercent(taxaDespesasVariaveisPct, 1)} sobre vendas do mês).`
                              : 'Preço de Venda − Custo de Compra (sem despesas variáveis proporcionais lançadas neste mês).'
                          }
                        />
                      </div>
                    </th>
                  )}
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7] text-[13px]">
                {listaExibida.map((p) => {
                  const isBaixo = p.estoqueAtual <= p.estoqueMinimo;
                  const mc = calcularMargemContribuicaoProduto(
                    p.precoVenda,
                    p.custoUnitario,
                    taxaDespesasVariaveisPct
                  );
                  const mcBadgeClass =
                    mc.status === 'NEGATIVA'
                      ? 'bg-[#FEE2E2] text-[#B91C1C]'
                      : mc.status === 'BAIXA'
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : 'bg-[#D1FAE5] text-[#047857]';
                  const mcTooltip =
                    mc.despesasVariaveisPercentualAplicado > 0
                      ? `Preço ${formatBRL(p.precoVenda)} − Custo ${formatBRL(p.custoUnitario)} − Var. ${formatBRL(mc.despesaVariavelUnitaria)} (${formatPercent(mc.despesasVariaveisPercentualAplicado, 1)})`
                      : `Preço ${formatBRL(p.precoVenda)} − Custo ${formatBRL(p.custoUnitario)}`;
                  return (
                    <tr key={p.id} className="hover:bg-[#F8FAFC] transition">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#1E293B]">{p.nome}</div>
                        {p.codigoBarras && (
                          <div className="text-[11px] font-mono text-[#64748B]">
                            Cód.: {p.codigoBarras}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#F1F5F9] text-[#475569] text-xs font-semibold">
                          {p.categoria}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right text-[#1E293B] tabular-nums">
                        {p.estoqueAtual} {p.unidade}
                      </td>
                      {role === 'DONO' && (
                        <td className="py-3.5 px-4 text-right text-[#64748B] tabular-nums">
                          {formatBRL(p.custoUnitario)}
                        </td>
                      )}
                      <td className="py-3.5 px-4 text-right font-semibold text-[#1E293B] tabular-nums">
                        {formatBRL(p.precoVenda)}
                      </td>
                      {role === 'DONO' && (
                        <td className="py-3.5 px-4 text-right tabular-nums" title={mcTooltip}>
                          <div className="inline-flex items-center justify-end gap-2">
                            <span
                              className={`font-bold text-xs ${
                                mc.status === 'NEGATIVA' ? 'text-[#B91C1C]' : 'text-[#1E293B]'
                              }`}
                            >
                              {formatBRL(mc.margemUnitaria)}
                            </span>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${mcBadgeClass}`}
                            >
                              {formatPercent(mc.margemPercentual, 1)}
                            </span>
                          </div>
                        </td>
                      )}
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
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {role === 'DONO' && (
                            <button
                              type="button"
                              onClick={() => abrirEdicaoProduto(p)}
                              aria-label={`Editar preço e dados de ${p.nome}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9] transition"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#0056B3]" />
                              <span>Editar</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => abrirModalRepor(p)}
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
        )}
      </section>

      {/* CAIXA LATERAL (DRAWER) DE CADASTRO DE PRODUTO NO ESTILO ALTHUS */}
      {drawerAberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-novo-produto"
          className="fixed inset-0 z-50 flex justify-end bg-[#0A1128]/50 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerAberto(false);
          }}
        >
          <div className="bg-white w-full max-w-lg h-full flex flex-col shadow-2xl border-l border-[#E2E8F0]">
            {/* Cabeçalho fixo */}
            <div className="px-6 py-5 border-b border-[#EDF2F7] flex items-center justify-between gap-3 bg-[#F8FAFC]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0056B3] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Package className="w-5 h-5" strokeWidth={1.9} />
                </div>
                <div>
                  <h3 id="titulo-novo-produto" className="text-base font-extrabold text-[#1E293B]">
                    {produtoEditando ? 'Editar Produto e Preço' : 'Cadastrar Novo Produto'}
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    {produtoEditando
                      ? 'Atualize preço de venda, custo, categoria ou estoque mínimo.'
                      : 'Preencha identificação, valores em reais e controle de estoque.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerAberto(false)}
                aria-label="Fechar janela de cadastro"
                className="p-2 rounded-xl text-[#64748B] hover:text-[#1E293B] hover:bg-[#E2E8F0]/60 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Corpo rolável do formulário */}
            <form
              id="form-novo-produto"
              onSubmit={handleSalvarNovoProduto}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-6"
            >
              {erroForm && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C] flex items-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{erroForm}</span>
                </div>
              )}

              {/* BLOCO 1: IDENTIFICAÇÃO (CAMPOS DE TEXTO E LISTA SUSPENSA) */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#1E293B]">
                    <Tag className="w-3.5 h-3.5 text-[#0056B3]" />
                    <span>1. Identificação do Produto</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[#64748B]">
                    Texto &amp; Lista
                  </span>
                </div>

                {/* Texto: Nome do produto */}
                <div>
                  <label
                    htmlFor="prod-nome"
                    className="block text-xs font-bold text-[#1E293B] mb-1.5"
                  >
                    Nome do produto *
                  </label>
                  <div className="relative">
                    <Tag className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="prod-nome"
                      type="text"
                      autoFocus
                      required
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      placeholder="Ex.: Camiseta Algodão Preta M"
                      className="w-full pl-10 pr-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0056B3] focus:ring-2 focus:ring-[#0056B3]/15 transition"
                    />
                  </div>
                </div>

                {/* Lista suspensa: Categoria */}
                <div>
                  <label
                    htmlFor="prod-categoria"
                    className="block text-xs font-bold text-[#1E293B] mb-1.5"
                  >
                    Categoria *
                  </label>
                  <div className="relative">
                    <Layers className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="prod-categoria"
                      required
                      value={categoriaSelecionada}
                      onChange={(e) => setCategoriaSelecionada(e.target.value)}
                      className={`w-full appearance-none pl-10 pr-10 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white text-sm focus:outline-none focus:border-[#0056B3] focus:ring-2 focus:ring-[#0056B3]/15 transition cursor-pointer ${
                        categoriaSelecionada ? 'text-[#1E293B] font-medium' : 'text-[#94A3B8]'
                      }`}
                    >
                      <option value="" disabled>
                        Selecione uma categoria...
                      </option>
                      {categoriasDisponiveis.map((cat) => (
                        <option key={cat} value={cat} className="text-[#1E293B]">
                          {cat}
                        </option>
                      ))}
                      <option value={OPCAO_OUTRA_CATEGORIA} className="text-[#0056B3] font-bold">
                        + Outra categoria (digitar nova)
                      </option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#64748B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {categoriaSelecionada === OPCAO_OUTRA_CATEGORIA && (
                    <div className="mt-2.5">
                      <input
                        type="text"
                        required
                        value={categoriaPersonalizada}
                        onChange={(e) => setCategoriaPersonalizada(e.target.value)}
                        placeholder="Digite o nome da nova categoria (ex.: Moda Fitness)"
                        className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[#0056B3]/50 bg-[#EFF6FF]/40 text-sm text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0056B3]"
                      />
                    </div>
                  )}
                </div>

                {/* Código de barras / SKU (opcional) */}
                <div>
                  <label
                    htmlFor="prod-codigo"
                    className="block text-xs font-bold text-[#1E293B] mb-1.5"
                  >
                    Código de barras / SKU{' '}
                    <span className="font-normal text-[#64748B]">(opcional)</span>
                  </label>
                  <div className="relative">
                    <Barcode className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="prod-codigo"
                      type="text"
                      value={codigoBarras}
                      onChange={(e) => setCodigoBarras(e.target.value)}
                      placeholder="Ex.: 7891234567890 ou REF-001"
                      className="w-full pl-10 pr-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white text-sm font-mono text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0056B3] focus:ring-2 focus:ring-[#0056B3]/15 transition"
                    />
                  </div>
                </div>
              </div>

              {/* BLOCO 2: VALORES FINANCEIROS (CAMPOS DE MOEDA R$) */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#1E293B]">
                    <DollarSign className="w-3.5 h-3.5 text-[#047857]" />
                    <span>2. Preços e Custo</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#D1FAE5] text-[#047857]">
                    Moeda (R$)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Moeda: Custo de compra */}
                  <div>
                    <label
                      htmlFor="prod-custo"
                      className="block text-xs font-bold text-[#1E293B] mb-1.5"
                    >
                      Custo de compra *
                    </label>
                    <div className="flex items-stretch rounded-xl border border-[#CBD5E1] bg-white overflow-hidden focus-within:border-[#047857] focus-within:ring-2 focus-within:ring-[#047857]/15 transition">
                      <span className="px-3 flex items-center justify-center bg-[#F1F5F9] border-r border-[#CBD5E1] text-xs font-extrabold text-[#047857] select-none">
                        R$
                      </span>
                      <NumericInput
                        id="prod-custo"
                        allowEmpty
                        min={0}
                        placeholder="0,00"
                        value={custoUnitario}
                        onChangeOptional={(val) => setCustoUnitario(val)}
                        className="w-full px-3 py-2.5 min-h-[44px] text-sm font-bold text-[#1E293B] placeholder-[#94A3B8] tabular-nums focus:outline-none bg-transparent"
                      />
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-1">
                      Quanto você paga pelo item ao fornecedor.
                    </p>
                  </div>

                  {/* Moeda: Preço de venda */}
                  <div>
                    <label
                      htmlFor="prod-preco"
                      className="block text-xs font-bold text-[#1E293B] mb-1.5"
                    >
                      Preço de venda *
                    </label>
                    <div className="flex items-stretch rounded-xl border border-[#CBD5E1] bg-white overflow-hidden focus-within:border-[#047857] focus-within:ring-2 focus-within:ring-[#047857]/15 transition">
                      <span className="px-3 flex items-center justify-center bg-[#D1FAE5]/60 border-r border-[#CBD5E1] text-xs font-extrabold text-[#047857] select-none">
                        R$
                      </span>
                      <NumericInput
                        id="prod-preco"
                        allowEmpty
                        min={0}
                        placeholder="0,00"
                        value={precoVenda}
                        onChangeOptional={(val) => setPrecoVenda(val)}
                        className="w-full px-3 py-2.5 min-h-[44px] text-sm font-extrabold text-[#1E293B] placeholder-[#94A3B8] tabular-nums focus:outline-none bg-transparent"
                      />
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-1">
                      Valor cobrado do cliente no PDV.
                    </p>
                  </div>
                </div>

                {/* Prévia dinâmica da margem bruta */}
                {previaMargem && (
                  <div
                    className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                      previaMargem.abaixoCusto
                        ? 'bg-[#FEE2E2]/70 border-[#FECACA] text-[#B91C1C]'
                        : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 shrink-0" />
                      <div>
                        <div className="font-bold">
                          {previaMargem.abaixoCusto
                            ? 'Atenção: margem de contribuição negativa!'
                            : 'Margem de contribuição estimada por item'}
                        </div>
                        <div className="text-[11px] opacity-90">
                          Sobra unitária: <strong>{formatBRL(previaMargem.lucroUnitario)}</strong>
                          {taxaDespesasVariaveisPct > 0 && (
                            <span>
                              {' '}
                              (já descontando {formatPercent(taxaDespesasVariaveisPct, 1)} de desp. variáveis)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="text-sm font-extrabold tabular-nums shrink-0">
                      {formatPercent(previaMargem.margemPct)}
                    </span>
                  </div>
                )}

                {produtoEditando && (
                  <p className="text-[11px] text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2">
                    A alteração de preço ou custo vale para <strong>novas vendas</strong>. O
                    histórico de vendas anteriores permanece intacto.
                  </p>
                )}
              </div>

              {/* BLOCO 3: CONTROLE DE ESTOQUE (CAMPOS NUMÉRICOS DE QUANTIDADE) */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#1E293B]">
                    <Boxes className="w-3.5 h-3.5 text-[#0056B3]" />
                    <span>3. Estoque e Unidade</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#DBEAFE] text-[#0056B3]">
                    Quantidade
                  </span>
                </div>

                {/* Unidade de medida */}
                <div>
                  <span className="block text-xs font-bold text-[#1E293B] mb-1.5">
                    Como este produto é vendido? *
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setUnidade('un')}
                      className={`px-3.5 py-2.5 min-h-[44px] rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 ${
                        unidade === 'un'
                          ? 'bg-[#EFF6FF] border-[#0056B3] text-[#0056B3] shadow-sm'
                          : 'bg-white border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <span>Por Unidade (un)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setUnidade('kg')}
                      className={`px-3.5 py-2.5 min-h-[44px] rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 ${
                        unidade === 'kg'
                          ? 'bg-[#EFF6FF] border-[#0056B3] text-[#0056B3] shadow-sm'
                          : 'bg-white border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <span>Por Peso / Granel (kg)</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Número: Estoque inicial (ou saldo atual somente leitura na edição) */}
                  {produtoEditando ? (
                    <div>
                      <span className="block text-xs font-bold text-[#1E293B] mb-1.5">
                        Estoque atual
                      </span>
                      <div className="flex items-center justify-between px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-sm font-bold text-[#1E293B] tabular-nums">
                        <span>
                          {produtoEditando.estoqueAtual} {produtoEditando.unidade}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const alvo = produtoEditando;
                            setDrawerAberto(false);
                            abrirModalRepor(alvo);
                          }}
                          className="text-xs font-bold text-[#0056B3] hover:underline"
                        >
                          Repor
                        </button>
                      </div>
                      <p className="text-[11px] text-[#64748B] mt-1">
                        Para adicionar saldo, use o botão Repor (gera histórico).
                      </p>
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="prod-estoque"
                        className="block text-xs font-bold text-[#1E293B] mb-1.5"
                      >
                        Quantidade inicial em estoque
                      </label>
                      <div className="flex items-stretch rounded-xl border border-[#CBD5E1] bg-white overflow-hidden focus-within:border-[#0056B3] focus-within:ring-2 focus-within:ring-[#0056B3]/15 transition">
                        <NumericInput
                          id="prod-estoque"
                          allowEmpty
                          integer={unidade === 'un'}
                          min={0}
                          placeholder={unidade === 'un' ? '0' : '0,000'}
                          value={estoqueAtual}
                          onChangeOptional={(val) => setEstoqueAtual(val)}
                          className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-bold text-[#1E293B] placeholder-[#94A3B8] tabular-nums focus:outline-none bg-transparent"
                        />
                        <span className="px-3 flex items-center justify-center bg-[#F1F5F9] border-l border-[#CBD5E1] text-xs font-bold text-[#0056B3] uppercase select-none">
                          {unidade}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Número: Estoque mínimo */}
                  <div>
                    <label
                      htmlFor="prod-estoque-min"
                      className="block text-xs font-bold text-[#1E293B] mb-1.5"
                    >
                      Estoque mínimo (alerta)
                    </label>
                    <div className="flex items-stretch rounded-xl border border-[#CBD5E1] bg-white overflow-hidden focus-within:border-[#0056B3] focus-within:ring-2 focus-within:ring-[#0056B3]/15 transition">
                      <NumericInput
                        id="prod-estoque-min"
                        allowEmpty
                        integer={unidade === 'un'}
                        min={0}
                        placeholder="5"
                        value={estoqueMinimo}
                        onChangeOptional={(val) => setEstoqueMinimo(val)}
                        className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-bold text-[#1E293B] placeholder-[#94A3B8] tabular-nums focus:outline-none bg-transparent"
                      />
                      <span className="px-3 flex items-center justify-center bg-[#F1F5F9] border-l border-[#CBD5E1] text-xs font-bold text-[#64748B] uppercase select-none">
                        {unidade}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-1">
                      Avisa no painel quando atingir este limite.
                    </p>
                  </div>
                </div>
              </div>
            </form>

            {/* Rodapé fixo com ações */}
            <div className="px-6 py-4 border-t border-[#EDF2F7] bg-[#F8FAFC] flex items-center gap-3">
              <button
                type="button"
                disabled={salvando}
                onClick={() => setDrawerAberto(false)}
                className="flex-1 py-2.5 px-4 min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#475569] hover:bg-[#F1F5F9] transition disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="form-novo-produto"
                disabled={salvando}
                className="flex-1 py-2.5 px-4 min-h-[44px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition disabled:opacity-60"
              >
                {salvando ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Salvando...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{produtoEditando ? 'Salvar alterações' : 'Cadastrar produto'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE REPOSIÇÃO RÁPIDA DE ESTOQUE */}
      {produtoRepor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-repor-estoque"
          className="fixed inset-0 z-50 bg-[#0A1128]/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProdutoRepor(null);
          }}
        >
          <form
            onSubmit={handleConfirmarRepor}
            className="bg-white rounded-2xl border border-[#E2E8F0] max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-3">
              <div>
                <h4 id="titulo-repor-estoque" className="text-base font-extrabold text-[#1E293B]">
                  Repor Estoque
                </h4>
                <p className="text-xs text-[#64748B] truncate">{produtoRepor.nome}</p>
              </div>
              <button
                type="button"
                onClick={() => setProdutoRepor(null)}
                aria-label="Fechar janela de reposição"
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F6F9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {erroRepor && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold">
                {erroRepor}
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
              <span className="text-[#64748B]">Saldo atual em estoque</span>
              <strong className="text-sm font-extrabold text-[#1E293B] tabular-nums">
                {produtoRepor.estoqueAtual} {produtoRepor.unidade}
              </strong>
            </div>

            <div>
              <label
                htmlFor="repor-qtd"
                className="block text-xs font-bold text-[#1E293B] mb-1.5"
              >
                Quantidade a adicionar *
              </label>
              <div className="flex items-stretch rounded-xl border border-[#CBD5E1] bg-white overflow-hidden focus-within:border-[#0056B3] focus-within:ring-2 focus-within:ring-[#0056B3]/15 transition">
                <NumericInput
                  id="repor-qtd"
                  allowEmpty
                  integer={produtoRepor.unidade === 'un'}
                  min={0}
                  placeholder={produtoRepor.unidade === 'un' ? 'Ex.: 10' : 'Ex.: 2,5'}
                  value={qtdRepor}
                  onChangeOptional={(val) => setQtdRepor(val)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-bold text-[#1E293B] placeholder-[#94A3B8] tabular-nums focus:outline-none bg-transparent"
                />
                <span className="px-3 flex items-center justify-center bg-[#F1F5F9] border-l border-[#CBD5E1] text-xs font-bold text-[#0056B3] uppercase select-none">
                  {produtoRepor.unidade}
                </span>
              </div>
              {qtdRepor !== undefined && qtdRepor > 0 && (
                <p className="text-[11px] text-[#047857] font-semibold mt-1.5 tabular-nums">
                  Novo saldo após reposição:{' '}
                  {roundCurrency(produtoRepor.estoqueAtual + qtdRepor)} {produtoRepor.unidade}
                </p>
              )}
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                disabled={salvandoRepor}
                onClick={() => setProdutoRepor(null)}
                className="flex-1 py-2.5 px-4 min-h-[42px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#475569] hover:bg-[#F8FAFC]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvandoRepor}
                className="flex-1 py-2.5 px-4 min-h-[42px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60"
              >
                {salvandoRepor ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Confirmar reposição</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
