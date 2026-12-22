import React, { useState, useMemo } from 'react';
import { NumericInput } from '../../components/NumericInput';
import {
  Search,
  AlertCircle,
  Trash2,
  CreditCard,
  Banknote,
  QrCode,
  BookOpen,
  UserPlus,
  FileText,
  Download,
  ChevronDown,
  ChevronUp,
  ShoppingCart,
  ListFilter,
  AlertTriangle,
  X,
  Check,
  Receipt,
} from 'lucide-react';
import {
  ProdutoDTO,
  VendaDTO,
  ClienteDTO,
  UserRole,
  formatBRL,
  Decimal,
} from '@althus/shared';
import { ComprovanteModal } from '../../components/ComprovanteModal';
import { TabId } from '../../components/Navigation';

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
  vendas?: VendaDTO[];
  clientes?: ClienteDTO[];
  onCadastrarClienteRapido?: (novoCliente: ClienteDTO) => void;
  role?: UserRole;
  nomeEmpresa?: string;
  documentoEmpresa?: string;
  operadorNome?: string;
  onNavigate?: (tab: TabId) => void;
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
  clientePdvTelefone: _clientePdvTelefone,
  setClientePdvTelefone,
  totalFinalPdv,
  confirmarVendaPdv,
  comprovanteVenda,
  setComprovanteVenda,
  vendas = [],
  clientes = [],
  onCadastrarClienteRapido,
  role = 'DONO',
  nomeEmpresa = 'Minha Empresa',
  documentoEmpresa,
  operadorNome,
  onNavigate,
}) => {
  // V-04: Duas abas dentro de PDV: "Venda" e "Relatório de vendas"
  const [subAba, setSubAba] = useState<'VENDA' | 'RELATORIO'>('VENDA');
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>('Todos');

  // V-04: Busca de cliente na venda + painel lateral de cadastro rápido sem perder o carrinho
  const [buscaClienteTermo, setBuscaClienteTermo] = useState('');
  const [clienteSelecionado, setClienteSelecionado] = useState<ClienteDTO | null>(null);
  const [drawerNovoClienteOpen, setDrawerNovoClienteOpen] = useState(false);
  const [novoCliNome, setNovoCliNome] = useState('');
  const [novoCliTelefone, setNovoCliTelefone] = useState('');
  const [novoCliDocumento, setNovoCliDocumento] = useState('');
  const [erroNovoCli, setErroNovoCli] = useState<string | null>(null);

  // V-04: Filtros do Relatório de Vendas
  const [filtroPeriodo, setFiltroPeriodo] = useState<'HOJE' | '7DIAS' | 'MES' | 'TODOS'>('TODOS');
  const [filtroOperador, setFiltroOperador] = useState<string>('TODOS');
  const [filtroFormaPag, setFiltroFormaPag] = useState<string>('TODAS');
  const [filtroStatus, setFiltroStatus] = useState<string>('TODOS');
  const [filtroClienteRel, setFiltroClienteRel] = useState<string>('');
  const [vendaExpandidaId, setVendaExpandidaId] = useState<string | null>(null);

  const categorias = useMemo(() => {
    const cats = Array.from(new Set(produtos.filter((p) => p.ativo).map((p) => p.categoria)));
    return ['Todos', ...cats];
  }, [produtos]);

  const subtotal = useMemo(() => {
    return carrinho.reduce((acc, item) => acc + item.quantidade * item.precoUnitario, 0);
  }, [carrinho]);

  const produtosFiltrados = useMemo(() => {
    return produtos.filter((p) => {
      if (!p.ativo) return false;
      const matchCat = categoriaAtiva === 'Todos' || p.categoria === categoriaAtiva;
      const matchBusca =
        !buscaPdv ||
        p.nome.toLowerCase().includes(buscaPdv.toLowerCase()) ||
        (p.codigoBarras && p.codigoBarras.includes(buscaPdv));
      return matchCat && matchBusca;
    });
  }, [produtos, categoriaAtiva, buscaPdv]);

  // Busca de clientes por nome, telefone ou documento (V-04)
  const clientesSugeridos = useMemo(() => {
    if (!buscaClienteTermo.trim()) return [];
    const termo = buscaClienteTermo.toLowerCase();
    return clientes
      .filter(
        (c) =>
          !c.deletedAt &&
          (c.nome.toLowerCase().includes(termo) ||
            (c.telefone && c.telefone.toLowerCase().includes(termo)) ||
            (c.documento && c.documento.toLowerCase().includes(termo)))
      )
      .slice(0, 5);
  }, [clientes, buscaClienteTermo]);

  const handleSelecionarCliente = (c: ClienteDTO | null) => {
    setClienteSelecionado(c);
    if (c) {
      setClientePdvNome(c.nome);
      setClientePdvTelefone(c.telefone || '');
      setBuscaClienteTermo('');
    } else {
      setClientePdvNome('');
      setClientePdvTelefone('');
      setBuscaClienteTermo('');
    }
  };

  const handleSalvarClienteRapido = (e: React.FormEvent) => {
    e.preventDefault();
    setErroNovoCli(null);
    if (novoCliNome.trim().length < 2) {
      setErroNovoCli('Informe o nome do cliente.');
      return;
    }
    if (novoCliTelefone.replace(/\D/g, '').length < 8) {
      setErroNovoCli('Informe um telefone válido.');
      return;
    }

    const novo: ClienteDTO = {
      id: `c-pdv-${Date.now()}`,
      empresaId: 'demo',
      nome: novoCliNome.trim(),
      telefone: novoCliTelefone.trim(),
      documento: novoCliDocumento.trim() || undefined,
      totalComprado: 0,
      saldoDevedor: 0,
      consentimentoLgpd: {
        aceito: true,
        dataHora: new Date().toISOString(),
        finalidade: 'Cadastro rápido no PDV',
        registradoPor: 'u1',
      },
      anonimizado: false,
      version: 1,
      createdAt: new Date().toISOString(),
    };

    if (onCadastrarClienteRapido) {
      onCadastrarClienteRapido(novo);
    }
    handleSelecionarCliente(novo);
    setNovoCliNome('');
    setNovoCliTelefone('');
    setNovoCliDocumento('');
    setDrawerNovoClienteOpen(false);
  };

  // Filtragem do Relatório de Vendas (V-04)
  const vendasFiltradas = useMemo(() => {
    const agora = Date.now();
    return vendas.filter((v) => {
      if (filtroFormaPag !== 'TODAS' && v.formaPagamento !== filtroFormaPag) return false;
      if (filtroStatus !== 'TODOS' && v.status !== filtroStatus) return false;
      if (filtroOperador !== 'TODOS' && v.usuarioId !== filtroOperador) return false;
      if (filtroClienteRel.trim()) {
        const nomeCli = ((v as any).clienteNome || 'Consumidor final').toLowerCase();
        if (!nomeCli.includes(filtroClienteRel.toLowerCase())) return false;
      }
      if (filtroPeriodo !== 'TODOS') {
        const dataMs = new Date(v.dataHoraVenda).getTime();
        const diffDias = (agora - dataMs) / (1000 * 60 * 60 * 24);
        if (filtroPeriodo === 'HOJE' && diffDias > 1) return false;
        if (filtroPeriodo === '7DIAS' && diffDias > 7) return false;
        if (filtroPeriodo === 'MES' && diffDias > 31) return false;
      }
      return true;
    });
  }, [vendas, filtroFormaPag, filtroStatus, filtroOperador, filtroClienteRel, filtroPeriodo]);

  // Totais do rodapé fixo do relatório usando Decimal.js (Regra de Integridade Financeira)
  const totaisRelatorio = useMemo(() => {
    let somaBruto = new Decimal(0);
    let somaDesc = new Decimal(0);
    let somaLiquido = new Decimal(0);

    for (const v of vendasFiltradas) {
      if (v.status === 'CONFIRMADA') {
        somaBruto = somaBruto.plus(new Decimal(v.valorBruto || 0));
        somaDesc = somaDesc.plus(new Decimal(v.valorDesconto || 0));
        somaLiquido = somaLiquido.plus(new Decimal(v.valorLiquido || 0));
      }
    }

    return {
      quantidade: vendasFiltradas.length,
      bruto: somaBruto.toDecimalPlaces(2).toNumber(),
      desconto: somaDesc.toDecimalPlaces(2).toNumber(),
      liquido: somaLiquido.toDecimalPlaces(2).toNumber(),
    };
  }, [vendasFiltradas]);

  const handleExportarCsv = () => {
    const cabecalho = 'Data/Hora;Venda;Cliente;Operador;Forma Pagamento;Status;Valor Bruto;Desconto;Valor Liquido\n';
    const linhas = vendasFiltradas
      .map((v) => {
        const dataStr = new Date(v.dataHoraVenda).toLocaleString('pt-BR');
        const cli = (v as any).clienteNome || 'Consumidor final';
        const op = v.usuarioId === 'u1' ? 'Gestor / Caixa 01' : v.usuarioId;
        return `${dataStr};${v.id};${cli};${op};${v.formaPagamento};${v.status};${v.valorBruto
          .toFixed(2)
          .replace('.', ',')};${v.valorDesconto.toFixed(2).replace('.', ',')};${v.valorLiquido
          .toFixed(2)
          .replace('.', ',')}`;
      })
      .join('\n');

    const blob = new Blob(['\uFEFF' + cabecalho + linhas], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-vendas-${new Date().toISOString().substring(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Barra superior com as 2 abas do PDV (V-04): "Venda" e "Relatório de vendas" + atalho "Dados da venda" para operador (V-11) */}
      <div className="althus-card p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-[#F1F5F9] p-1 border border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => setSubAba('VENDA')}
            className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg text-xs font-bold transition ${
              subAba === 'VENDA'
                ? 'bg-[#0056B3] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#1E293B]'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Venda</span>
          </button>

          <button
            type="button"
            onClick={() => setSubAba('RELATORIO')}
            className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg text-xs font-bold transition ${
              subAba === 'RELATORIO'
                ? 'bg-[#0056B3] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#1E293B]'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Relatório de vendas ({vendas.length})</span>
          </button>
        </div>

        {/* V-11: Atalho "Dados da venda" no PDV */}
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('dadosEmissao')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#1E293B] hover:bg-[#F8FAFC] transition"
          >
            <Receipt className="w-4 h-4 text-[#0056B3]" />
            <span>Dados da venda (emissão fiscal)</span>
          </button>
        )}
      </div>

      {subAba === 'VENDA' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ESQUERDA: CHIPS DE CATEGORIA + GRELHA DE PRODUTOS (8 COLUNAS) */}
          <div className="lg:col-span-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {categorias.map((cat) => {
                  const isSelected = categoriaAtiva === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoriaAtiva(cat)}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[44px] border transition ${
                        isSelected
                          ? 'bg-[#EFF6FF] text-[#0056B3] border-[#0056B3]'
                          : 'bg-white text-[#1E293B] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <label className="relative flex items-center min-w-[240px] flex-1 sm:flex-initial">
                <span className="sr-only">Filtrar produto ou código de barras</span>
                <Search
                  className="w-4 h-4 text-[#64748B] absolute left-3 pointer-events-none"
                  strokeWidth={1.8}
                />
                <input
                  type="search"
                  placeholder="Código de barras ou nome..."
                  value={buscaPdv}
                  onChange={(e) => setBuscaPdv(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 min-h-[44px] bg-white border border-[#E2E8F0] rounded-xl text-xs text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0056B3]"
                />
              </label>
            </div>

            {alertaPdv && (
              <div className="p-3.5 bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#B45309] rounded-xl text-xs font-medium flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-[#B45309] shrink-0" strokeWidth={1.8} />
                <span>{alertaPdv}</span>
              </div>
            )}

            <div className="althus-card-grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
              {produtosFiltrados.map((p) => (
                <div
                  key={p.id}
                  onClick={() => {
                    if (!p.possuiVariacoes) adicionarAoPdv(p);
                  }}
                  className={`althus-card p-4 flex flex-col justify-between transition hover:border-[#0056B3] ${
                    !p.possuiVariacoes ? 'cursor-pointer' : ''
                  }`}
                >
                  <div>
                    <div className="w-full h-24 rounded-xl bg-[#F4F6F9] flex items-center justify-center text-xs text-[#64748B] mb-3 select-none">
                      {p.categoria}
                    </div>

                    <h3 className="font-bold text-[#1E293B] text-sm leading-snug">{p.nome}</h3>
                    <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                      {p.estoqueAtual} {p.unidade === 'kg' ? 'kg' : 'un'} em estoque
                    </p>

                    <div className="mt-2.5 text-lg font-extrabold text-[#1E293B] tabular-nums">
                      {formatBRL(p.precoVenda)}
                      {p.unidade === 'kg' && (
                        <span className="text-xs font-normal text-[#64748B]"> / kg</span>
                      )}
                    </div>
                  </div>

                  {p.possuiVariacoes && p.variacoes && (
                    <div className="mt-3 pt-2.5 border-t border-[#EDF2F7]">
                      <span className="text-[11px] text-[#64748B] font-medium block mb-1.5">
                        Selecione a opção:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {p.variacoes.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              adicionarAoPdv(p, v);
                            }}
                            className="px-2.5 py-1.5 min-h-[34px] bg-[#F4F6F9] hover:bg-[#EFF6FF] hover:text-[#0056B3] hover:border-[#0056B3] text-[#1E293B] text-xs font-semibold rounded-lg border border-[#E2E8F0] transition"
                          >
                            {v.tamanho} · {v.cor}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* DIREITA: PAINEL DA VENDA EM ANDAMENTO (4 COLUNAS) */}
          <div className="lg:col-span-4 althus-card p-5 space-y-4 sticky top-24">
            <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-3">
              <h2 className="text-[15px] font-bold uppercase tracking-wide text-[#1E293B]">
                CAIXA ABERTO
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#D1FAE5] text-[#047857] text-[11px] font-bold">
                Pronto p/ venda
              </span>
            </div>

            {/* V-04: Campo de Cliente na venda com "Consumidor final" por padrão, busca e botão "Cadastrar cliente" */}
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E293B]">
                  Cliente:{' '}
                  <strong className="text-[#0056B3]">
                    {clientePdvNome || 'Consumidor final'}
                  </strong>
                </span>
                {clientePdvNome ? (
                  <button
                    type="button"
                    onClick={() => handleSelecionarCliente(null)}
                    className="text-[11px] font-semibold text-[#B91C1C] hover:underline"
                  >
                    Usar Consumidor final
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDrawerNovoClienteOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0056B3] hover:underline"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Cadastrar cliente</span>
                  </button>
                )}
              </div>

              {/* Busca rápida por nome, telefone ou documento */}
              <div className="relative">
                <input
                  type="text"
                  placeholder="Buscar cliente por nome, telefone ou CPF..."
                  value={buscaClienteTermo}
                  onChange={(e) => setBuscaClienteTermo(e.target.value)}
                  className="w-full px-3 py-2 min-h-[38px] border border-[#CBD5E1] rounded-lg text-xs bg-white focus:outline-none focus:border-[#0056B3]"
                />
                {clientesSugeridos.length > 0 && (
                  <div className="absolute z-20 left-0 right-0 mt-1 bg-white rounded-xl shadow-lg border border-[#E2E8F0] divide-y divide-[#EDF2F7] max-h-48 overflow-y-auto">
                    {clientesSugeridos.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelecionarCliente(c)}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-[#EFF6FF] flex items-center justify-between"
                      >
                        <div>
                          <div className="font-bold text-[#1E293B]">{c.nome}</div>
                          <div className="text-[11px] text-[#64748B]">{c.telefone}</div>
                        </div>
                        {role === 'DONO' && (c.saldoDevedor || 0) > 0 && (
                          <span className="px-2 py-0.5 rounded bg-[#FEF3C7] text-[#B45309] font-bold text-[10px]">
                            Em atraso
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* V-04: Aviso discreto de saldo em atraso visível para o gestor */}
              {role === 'DONO' && clienteSelecionado && (clienteSelecionado.saldoDevedor || 0) > 0 && (
                <div className="p-2.5 rounded-lg bg-[#FEF3C7] border border-[#F59E0B] flex items-center gap-2 text-xs text-[#92400E]">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-[#B45309]" />
                  <span>
                    Aviso ao gestor: cliente possui saldo em aberto de{' '}
                    <strong>{formatBRL(clienteSelecionado.saldoDevedor || 0)}</strong>.
                  </span>
                </div>
              )}
            </div>

            {/* Lista de Itens da Venda */}
            <div className="divide-y divide-[#EDF2F7] max-h-64 overflow-y-auto pr-1">
              {carrinho.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#64748B]">
                  Clique nos produtos ao lado para adicionar à venda.
                </div>
              ) : (
                carrinho.map((item, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-[#1E293B] truncate">
                        {item.produto.nome}
                        {item.variacao ? ` (${item.variacao.tamanho}/${item.variacao.cor})` : ''}
                      </div>
                      <div className="text-[#64748B] mt-0.5 tabular-nums">
                        {item.quantidade} × {formatBRL(item.precoUnitario)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <strong className="font-bold text-[#1E293B] tabular-nums">
                        {formatBRL(item.quantidade * item.precoUnitario)}
                      </strong>
                      <button
                        type="button"
                        onClick={() => setCarrinho((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remover ${item.produto.nome} da venda`}
                        className="p-1.5 text-[#64748B] hover:text-[#B91C1C] rounded-lg hover:bg-[#FEE2E2]/50 transition"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.8} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Subtotal, Desconto e Total */}
            <div className="pt-3 border-t border-[#EDF2F7] space-y-2 text-xs">
              <div className="flex items-center justify-between text-[#64748B]">
                <span>Subtotal</span>
                <strong className="font-semibold text-[#1E293B] tabular-nums">
                  {formatBRL(subtotal)}
                </strong>
              </div>

              <div className="flex items-center justify-between text-[#64748B]">
                <label htmlFor="pdv-desconto">Desconto</label>
                <div className="flex items-center gap-1">
                  <span className="text-[#64748B]">R$</span>
                  <NumericInput
                    id="pdv-desconto"
                    min={0}
                    placeholder="0,00"
                    value={descontoTotalPdv}
                    onChange={(val) => setDescontoTotalPdv(val)}
                    className="w-20 px-2 py-1 text-right font-semibold text-[#1E293B] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#0056B3] tabular-nums"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-baseline justify-between">
                <span className="text-sm font-bold text-[#1E293B]">Total</span>
                <span className="text-2xl font-extrabold text-[#1E293B] leading-none tabular-nums">
                  {formatBRL(totalFinalPdv)}
                </span>
              </div>
            </div>

            {/* Formas de Pagamento */}
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setFormaPagamentoPdv('PIX')}
                  className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 min-h-[56px] text-xs font-semibold transition ${
                    formaPagamentoPdv === 'PIX'
                      ? 'bg-[#EFF6FF] border-[#0056B3] text-[#0056B3]'
                      : 'bg-white border-[#E2E8F0] text-[#1E293B] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <QrCode className="w-4 h-4" strokeWidth={1.8} />
                  <span>Pix</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFormaPagamentoPdv('CREDITO')}
                  className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 min-h-[56px] text-xs font-semibold transition ${
                    formaPagamentoPdv === 'CREDITO' || formaPagamentoPdv === 'DEBITO'
                      ? 'bg-[#EFF6FF] border-[#0056B3] text-[#0056B3]'
                      : 'bg-white border-[#E2E8F0] text-[#1E293B] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <CreditCard className="w-4 h-4" strokeWidth={1.8} />
                  <span>Cartão</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFormaPagamentoPdv('DINHEIRO')}
                  className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 min-h-[56px] text-xs font-semibold transition ${
                    formaPagamentoPdv === 'DINHEIRO'
                      ? 'bg-[#EFF6FF] border-[#0056B3] text-[#0056B3]'
                      : 'bg-white border-[#E2E8F0] text-[#1E293B] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <Banknote className="w-4 h-4" strokeWidth={1.8} />
                  <span>Dinheiro</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setFormaPagamentoPdv('A_PRAZO')}
                className={`w-full py-2 px-3 rounded-xl border flex items-center justify-center gap-2 min-h-[40px] text-xs font-semibold transition ${
                  formaPagamentoPdv === 'A_PRAZO'
                    ? 'bg-[#FEF3C7] border-[#B45309] text-[#B45309]'
                    : 'bg-white border-[#E2E8F0] text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" strokeWidth={1.8} />
                <span>Venda a Prazo (Crediário da Loja)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={confirmarVendaPdv}
              className="w-full py-3.5 min-h-[48px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-xl text-sm font-bold shadow-sm transition"
            >
              Finalizar venda
            </button>
          </div>
        </div>
      ) : (
        /* ABA 2: RELATÓRIO DE VENDAS (V-04) */
        <div className="althus-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EDF2F7] pb-4">
            <div className="flex items-center gap-2.5">
              <ListFilter className="w-5 h-5 text-[#0056B3]" />
              <div>
                <h2 className="font-bold text-[#1E293B] text-base">Relatório de Vendas</h2>
                <p className="text-xs text-[#64748B]">
                  Consulte vendas realizadas, expanda para ver itens e descontos ou emita o comprovante.
                </p>
              </div>
            </div>

            {/* Exportar CSV disponível apenas para o gestor (V-04) */}
            {role === 'DONO' && (
              <button
                type="button"
                onClick={handleExportarCsv}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold transition shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>Exportar CSV</span>
              </button>
            )}
          </div>

          {/* Filtros do Relatório (período, operador, forma de pagamento, status e cliente) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#64748B] uppercase mb-1">
                Período
              </label>
              <select
                value={filtroPeriodo}
                onChange={(e) => setFiltroPeriodo(e.target.value as any)}
                className="w-full px-3 py-2 min-h-[40px] rounded-xl border border-[#CBD5E1] text-xs bg-white"
              >
                <option value="TODOS">Todo o histórico</option>
                <option value="HOJE">Hoje</option>
                <option value="7DIAS">Últimos 7 dias</option>
                <option value="MES">Últimos 30 dias</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] uppercase mb-1">
                Operador
              </label>
              <select
                value={filtroOperador}
                onChange={(e) => setFiltroOperador(e.target.value)}
                className="w-full px-3 py-2 min-h-[40px] rounded-xl border border-[#CBD5E1] text-xs bg-white"
              >
                <option value="TODOS">Todos os operadores</option>
                <option value="u1">Gestor / Caixa 01</option>
                <option value="op-1">Lucas Ferreira (caixa01)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] uppercase mb-1">
                Forma de Pagamento
              </label>
              <select
                value={filtroFormaPag}
                onChange={(e) => setFiltroFormaPag(e.target.value)}
                className="w-full px-3 py-2 min-h-[40px] rounded-xl border border-[#CBD5E1] text-xs bg-white"
              >
                <option value="TODAS">Todas</option>
                <option value="PIX">Pix</option>
                <option value="CREDITO">Cartão de Crédito</option>
                <option value="DEBITO">Cartão de Débito</option>
                <option value="DINHEIRO">Dinheiro</option>
                <option value="A_PRAZO">A Prazo (Crediário)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] uppercase mb-1">
                Status
              </label>
              <select
                value={filtroStatus}
                onChange={(e) => setFiltroStatus(e.target.value)}
                className="w-full px-3 py-2 min-h-[40px] rounded-xl border border-[#CBD5E1] text-xs bg-white"
              >
                <option value="TODOS">Todos</option>
                <option value="CONFIRMADA">Confirmada</option>
                <option value="CANCELADA">Cancelada</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] uppercase mb-1">
                Cliente
              </label>
              <input
                type="text"
                value={filtroClienteRel}
                onChange={(e) => setFiltroClienteRel(e.target.value)}
                placeholder="Filtrar por cliente..."
                className="w-full px-3 py-2 min-h-[40px] rounded-xl border border-[#CBD5E1] text-xs bg-white"
              />
            </div>
          </div>

          {/* Tabela de Vendas com linha expansível e rodapé fixo de totais */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] text-[#64748B] text-xs font-medium">
                <tr>
                  <th className="py-3 px-3">Venda / Data</th>
                  <th className="py-3 px-3">Cliente</th>
                  <th className="py-3 px-3">Pagamento</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Desconto</th>
                  <th className="py-3 px-3 text-right">Valor Líquido</th>
                  <th className="py-3 px-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7] text-xs">
                {vendasFiltradas.map((v) => {
                  const expandida = vendaExpandidaId === v.id;
                  const cliNome = (v as any).clienteNome || 'Consumidor final';
                  return (
                    <React.Fragment key={v.id}>
                      <tr className="hover:bg-[#F8FAFC] transition">
                        <td className="py-3 px-3">
                          <div className="font-bold text-[#1E293B]">#{v.id.slice(-4)}</div>
                          <div className="text-[11px] text-[#64748B] tabular-nums">
                            {new Date(v.dataHoraVenda).toLocaleString('pt-BR')}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-semibold text-[#1E293B]">{cliNome}</td>
                        <td className="py-3 px-3 text-[#475569]">{v.formaPagamento}</td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              v.status === 'CONFIRMADA'
                                ? 'bg-[#D1FAE5] text-[#047857]'
                                : 'bg-[#FEE2E2] text-[#B91C1C]'
                            }`}
                          >
                            {v.status === 'CONFIRMADA' ? 'Confirmada' : 'Cancelada'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right text-[#64748B] tabular-nums">
                          {formatBRL(v.valorDesconto)}
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold text-[#1E293B] tabular-nums">
                          {formatBRL(v.valorLiquido)}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setComprovanteVenda(v)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-bold text-[#0056B3] hover:bg-[#EFF6FF] transition"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Comprovante</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setVendaExpandidaId(expandida ? null : v.id)}
                              aria-label="Ver itens da venda"
                              className="p-1.5 rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-[#1E293B]"
                            >
                              {expandida ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {expandida && (
                        <tr className="bg-[#F8FAFC]">
                          <td colSpan={7} className="p-4">
                            <div className="text-xs space-y-2">
                              <div className="font-bold text-[#1E293B]">
                                Itens e descontos da venda #{v.id.slice(-4)}:
                              </div>
                              <div className="divide-y divide-[#E2E8F0]">
                                {(v.itens || []).map((it, i) => (
                                  <div
                                    key={i}
                                    className="py-1.5 flex items-center justify-between text-[#475569]"
                                  >
                                    <span>
                                      {it.quantidade}x {it.produtoNome}{' '}
                                      {it.tamanho ? `(${it.tamanho}/${it.cor})` : ''} — Preço un.:{' '}
                                      {formatBRL(it.precoUnitario)}
                                    </span>
                                    <strong className="text-[#1E293B] tabular-nums">
                                      {formatBRL(it.valorTotal)}
                                    </strong>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
              {/* Rodapé fixo com totais (V-04) */}
              <tfoot className="bg-[#0A1128] text-white font-bold text-xs sticky bottom-0">
                <tr>
                  <td colSpan={4} className="py-3.5 px-3">
                    TOTAL DO PERÍODO FILTRADO ({totaisRelatorio.quantidade} venda(s))
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums text-amber-300">
                    Desc.: {formatBRL(totaisRelatorio.desconto)}
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums text-emerald-300 text-sm">
                    {formatBRL(totaisRelatorio.liquido)}
                  </td>
                  <td className="py-3.5 px-3" />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Painel lateral rápido de cadastro de cliente sem perder a venda (V-04) */}
      {drawerNovoClienteOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#0A1128]/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md h-full shadow-2xl border-l border-[#E2E8F0] p-6 flex flex-col justify-between">
            <form onSubmit={handleSalvarClienteRapido} className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-3">
                <div>
                  <h3 className="font-bold text-[#1E293B] text-base">
                    Cadastro rápido de cliente
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Sua venda em andamento permanece intacta no caixa.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerNovoClienteOpen(false)}
                  className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {erroNovoCli && (
                <div className="p-3 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-bold">
                  {erroNovoCli}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Nome completo *
                </label>
                <input
                  type="text"
                  value={novoCliNome}
                  onChange={(e) => setNovoCliNome(e.target.value)}
                  placeholder="Ex.: Fernanda Lima"
                  autoFocus
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Telefone / WhatsApp *
                </label>
                <input
                  type="text"
                  value={novoCliTelefone}
                  onChange={(e) => setNovoCliTelefone(e.target.value)}
                  placeholder="(00) 00000-0000"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  CPF ou CNPJ (opcional)
                </label>
                <input
                  type="text"
                  value={novoCliDocumento}
                  onChange={(e) => setNovoCliDocumento(e.target.value)}
                  placeholder="000.000.000-00"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm"
                />
              </div>

              <div className="pt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDrawerNovoClienteOpen(false)}
                  className="flex-1 py-2.5 px-4 min-h-[44px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#475569]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 min-h-[44px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  Vincular à venda
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Comprovante Não Fiscal em A4 e 80 mm (V-05) */}
      <ComprovanteModal
        venda={comprovanteVenda}
        nomeEmpresa={nomeEmpresa}
        documentoEmpresa={documentoEmpresa}
        operadorNome={operadorNome}
        clienteNome={(comprovanteVenda as any)?.clienteNome || clientePdvNome || 'Consumidor final'}
        onClose={() => setComprovanteVenda(null)}
      />
    </div>
  );
};
