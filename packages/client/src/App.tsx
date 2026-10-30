import React, { useState, useMemo } from 'react';
import {
  calcularPrecificacao,
  calcularIndicadores,
  avaliarAlertas,
  ParametrosPrecificacao,
  ProdutoDTO,
  DespesaDTO,
  VendaDTO,
  UserRole,
  TituloReceberDTO,
  FechamentoCaixaDTO,
  RecursoDestrutivel,
  formatBRL,
} from '@althus/shared';

import { Header } from './components/Header';
import { Navigation, TabId } from './components/Navigation';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SafeguardModal } from './components/SafeguardModal';

import { DashboardView } from './features/dashboard/DashboardView';
import { PdvView, ItemCarrinho } from './features/pdv/PdvView';
import { ProdutosView } from './features/produtos/ProdutosView';
import { DespesasView } from './features/despesas/DespesasView';
import { CaixaView } from './features/caixa/CaixaView';
import { DevolucoesView } from './features/devolucoes/DevolucoesView';
import { ContasReceberView } from './features/contas-receber/ContasReceberView';
import { PrecificacaoView } from './features/precificacao/PrecificacaoView';
import { NfeView } from './features/nfe/NfeView';
import { ImportacaoView } from './features/importacao/ImportacaoView';
import { DadosEmissaoView } from './features/dados-emissao/DadosEmissaoView';
import { ClientesView } from './features/clientes/ClientesView';

export default function App() {
  // Controle de Perfil (F-02) e Aba Ativa
  const [role, setRole] = useState<UserRole>('DONO');
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');

  // Modo de Conexão (F-27: Contingência Offline)
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [offlineQueue, setOfflineQueue] = useState<any[]>([]);

  // Estado do Modal de Salvaguarda Destrutiva (Regra 1)
  const [safeguardState, setSafeguardState] = useState<{
    isOpen: boolean;
    recurso: RecursoDestrutivel;
    recursoId: string;
    nomeRecurso: string;
    registrosVinculados: number;
  }>({
    isOpen: false,
    recurso: 'PRODUTO',
    recursoId: '',
    nomeRecurso: '',
    registrosVinculados: 0,
  });

  // -------------------------------------------------------------
  // DADOS EM MEMÓRIA
  // -------------------------------------------------------------
  const [produtos, setProdutos] = useState<ProdutoDTO[]>([
    {
      id: 'p1',
      empresaId: 'demo',
      nome: 'Camiseta Polo Básica',
      categoria: 'Vestuário',
      unidade: 'un',
      custoUnitario: 35.0,
      precoVenda: 79.9,
      estoqueAtual: 42,
      estoqueMinimo: 15,
      ativo: true,
      possuiVariacoes: true,
      variacoes: [
        { id: 'v1', produtoId: 'p1', empresaId: 'demo', tamanho: 'M', cor: 'Azul', codigoBarras: '789100000001', estoqueAtual: 8, estoqueMinimo: 5, ativo: true, custoEfetivo: 35.0, precoEfetivo: 79.9 },
        { id: 'v2', produtoId: 'p1', empresaId: 'demo', tamanho: 'G', cor: 'Preto', codigoBarras: '789100000002', estoqueAtual: 14, estoqueMinimo: 5, ativo: true, custoEfetivo: 35.0, precoEfetivo: 79.9 },
        { id: 'v3', produtoId: 'p1', empresaId: 'demo', tamanho: 'P', cor: 'Branco', codigoBarras: '789100000003', estoqueAtual: 20, estoqueMinimo: 5, ativo: true, custoEfetivo: 35.0, precoEfetivo: 79.9 },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'p2',
      empresaId: 'demo',
      nome: 'Arroz Nobre Tipo 1 - 5kg',
      categoria: 'Mercearia',
      codigoBarras: '789200000001',
      unidade: 'un',
      custoUnitario: 22.5,
      precoVenda: 29.9,
      estoqueAtual: 4, // Abaixo do mínimo!
      estoqueMinimo: 10,
      ativo: true,
      possuiVariacoes: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'p3',
      empresaId: 'demo',
      nome: 'Óleo de Soja 900ml',
      categoria: 'Mercearia',
      codigoBarras: '789300000001',
      unidade: 'un',
      custoUnitario: 5.8,
      precoVenda: 7.5,
      estoqueAtual: 60,
      estoqueMinimo: 20,
      ativo: true,
      possuiVariacoes: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'p4',
      empresaId: 'demo',
      nome: 'Queijo Muçarela Granel (kg)',
      categoria: 'Laticínios',
      codigoBarras: '789400000001',
      unidade: 'kg',
      custoUnitario: 32.0,
      precoVenda: 48.0,
      estoqueAtual: 15.5,
      estoqueMinimo: 5.0,
      ativo: true,
      possuiVariacoes: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ]);

  const [despesas, setDespesas] = useState<DespesaDTO[]>([
    {
      id: 'd1',
      empresaId: 'demo',
      descricao: 'Aluguel do Ponto Comercial',
      tipo: 'FIXA',
      categoria: 'ALUGUEL',
      valor: 2200.0,
      dataCompetencia: new Date().toISOString().substring(0, 7) + '-05',
      dataVencimento: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10),
      status: 'PENDENTE',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'd2',
      empresaId: 'demo',
      descricao: 'Energia Elétrica',
      tipo: 'FIXA',
      categoria: 'ENERGIA_AGUA',
      valor: 680.0,
      dataCompetencia: new Date().toISOString().substring(0, 7) + '-10',
      dataVencimento: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10),
      status: 'PENDENTE',
      createdAt: new Date().toISOString(),
    },
  ]);

  const [vendas, setVendas] = useState<VendaDTO[]>([
    {
      id: 'v-101',
      empresaId: 'demo',
      usuarioId: 'u1',
      origem: 'PDV_NATIVO',
      status: 'CONFIRMADA',
      valorBruto: 159.8,
      valorDesconto: 9.9,
      valorLiquido: 149.9,
      formaPagamento: 'PIX',
      dataHoraVenda: new Date().toISOString(),
      itens: [
        {
          id: 'iv-1',
          vendaId: 'v-101',
          produtoId: 'p1',
          variacaoId: 'v1',
          produtoNome: 'Camiseta Polo Básica',
          tamanho: 'M',
          cor: 'Azul',
          quantidade: 2,
          precoUnitario: 79.9,
          custoUnitarioMomento: 35.0,
          valorDesconto: 9.9,
          valorTotal: 149.9,
        },
      ],
    },
  ]);

  const [titulosReceber, setTitulosReceber] = useState<TituloReceberDTO[]>([
    {
      id: 'tr-1',
      vendaId: 'v-prazo-antiga',
      empresaId: 'demo',
      clienteId: 'c1',
      clienteNome: 'Mariano Alencar',
      clienteTelefone: '(67) 99222-3344',
      valorTotal: 180.0,
      saldoRestante: 120.0,
      dataVenda: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10),
      dataVencimento: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10), // VENCIDO!
      status: 'VENCIDO',
      historicoRecebimentos: [
        { data: new Date().toISOString().substring(0, 10), valor: 60.0, formaPagamento: 'PIX', usuarioId: 'u1' },
      ],
    },
  ]);

  const [, setFechamentosCaixa] = useState<FechamentoCaixaDTO[]>([]);

  // -------------------------------------------------------------
  // ESTADO DO PDV NATIVO (F-05)
  // -------------------------------------------------------------
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([]);
  const [buscaPdv, setBuscaPdv] = useState('');
  const [formaPagamentoPdv, setFormaPagamentoPdv] = useState<string>('DINHEIRO');
  const [descontoTotalPdv, setDescontoTotalPdv] = useState<number>(0);
  const [clientePdvNome, setClientePdvNome] = useState('');
  const [clientePdvTelefone, setClientePdvTelefone] = useState('');
  const [comprovanteVenda, setComprovanteVenda] = useState<VendaDTO | null>(null);
  const [alertaPdv, setAlertaPdv] = useState<string | null>(null);

  // Totais do Carrinho do PDV
  const subtotalPdv = useMemo(() => {
    return carrinho.reduce((acc, item) => acc + item.quantidade * item.precoUnitario, 0);
  }, [carrinho]);

  const totalFinalPdv = Math.max(0, subtotalPdv - descontoTotalPdv);

  // Adicionar Item ao Carrinho (suportando peso kg e variações)
  const adicionarAoPdv = (prod: ProdutoDTO, variacao?: any) => {
    let preco = prod.precoVenda;
    if (variacao && variacao.precoEfetivo) preco = variacao.precoEfetivo;

    let qtd = 1;
    if (prod.unidade === 'kg') {
      const pesoDigitado = prompt(
        `Venda por Peso (Granel - Balança Externa):\nDigite o peso medido em kg para "${prod.nome}" (ex: 0.350):`,
        '0.350'
      );
      if (!pesoDigitado) return;
      qtd = parseFloat(pesoDigitado.replace(',', '.')) || 0;
      if (qtd <= 0) {
        alert('Peso inválido!');
        return;
      }
    }

    setCarrinho((prev) => {
      const index = prev.findIndex(
        (i) => i.produto.id === prod.id && (!variacao || i.variacao?.id === variacao.id)
      );
      if (index >= 0 && prod.unidade === 'un') {
        const novo = [...prev];
        novo[index].quantidade += 1;
        return novo;
      }
      return [...prev, { produto: prod, variacao, quantidade: qtd, precoUnitario: preco, desconto: 0 }];
    });
  };

  // Finalizar Venda no PDV
  const confirmarVendaPdv = () => {
    if (carrinho.length === 0) {
      alert('Carrinho vazio.');
      return;
    }

    if (formaPagamentoPdv === 'A_PRAZO' && !clientePdvNome) {
      alert('Venda a prazo (fiado) exige o nome do cliente!');
      return;
    }

    // Se estiver sem conexão (F-27)
    if (!isOnline) {
      const vendaOfflineId = `off-${Date.now()}`;
      const vendaOff: VendaDTO = {
        id: vendaOfflineId,
        empresaId: 'demo',
        usuarioId: 'u1',
        origem: 'PDV_NATIVO',
        status: 'CONFIRMADA',
        valorBruto: subtotalPdv,
        valorDesconto: descontoTotalPdv,
        valorLiquido: totalFinalPdv,
        formaPagamento: formaPagamentoPdv as any,
        dataHoraVenda: new Date().toISOString(),
        itens: carrinho.map((item, idx) => ({
          id: `off-item-${idx}`,
          vendaId: vendaOfflineId,
          produtoId: item.produto.id,
          variacaoId: item.variacao?.id,
          produtoNome: item.produto.nome,
          tamanho: item.variacao?.tamanho,
          cor: item.variacao?.cor,
          quantidade: item.quantidade,
          precoUnitario: item.precoUnitario,
          custoUnitarioMomento: item.variacao?.custoEfetivo || item.produto.custoUnitario,
          valorDesconto: 0,
          valorTotal: item.quantidade * item.precoUnitario,
        })),
      };

      setOfflineQueue((prev) => [...prev, { clientId: vendaOfflineId, venda: vendaOff, dataHora: new Date().toISOString() }]);
      setCarrinho([]);
      setDescontoTotalPdv(0);
      setClientePdvNome('');
      setAlertaPdv('Venda registrada localmente no aparelho (Modo Offline). Será sincronizada quando a internet retornar.');
      return;
    }

    // Venda Online
    const novaVendaId = `v-${Date.now()}`;
    const novaVenda: VendaDTO = {
      id: novaVendaId,
      empresaId: 'demo',
      usuarioId: 'u1',
      clienteId: clientePdvNome ? 'cliente-pdv' : undefined,
      origem: 'PDV_NATIVO',
      status: 'CONFIRMADA',
      valorBruto: subtotalPdv,
      valorDesconto: descontoTotalPdv,
      valorLiquido: totalFinalPdv,
      formaPagamento: formaPagamentoPdv as any,
      dataHoraVenda: new Date().toISOString(),
      itens: carrinho.map((item, idx) => ({
        id: `iv-${Date.now()}-${idx}`,
        vendaId: novaVendaId,
        produtoId: item.produto.id,
        variacaoId: item.variacao?.id,
        produtoNome: item.produto.nome,
        tamanho: item.variacao?.tamanho,
        cor: item.variacao?.cor,
        quantidade: item.quantidade,
        precoUnitario: item.precoUnitario,
        custoUnitarioMomento: item.variacao?.custoEfetivo || item.produto.custoUnitario,
        valorDesconto: 0,
        valorTotal: item.quantidade * item.precoUnitario,
      })),
    };

    // Baixa de estoque
    setProdutos((prev) =>
      prev.map((p) => {
        const itemCarrinho = carrinho.find((c) => c.produto.id === p.id);
        if (itemCarrinho) {
          if (itemCarrinho.variacao && p.variacoes) {
            return {
              ...p,
              variacoes: p.variacoes.map((v) =>
                v.id === itemCarrinho.variacao.id
                  ? { ...v, estoqueAtual: v.estoqueAtual - itemCarrinho.quantidade }
                  : v
              ),
            };
          }
          return { ...p, estoqueAtual: p.estoqueAtual - itemCarrinho.quantidade };
        }
        return p;
      })
    );

    // Se fiado (F-18), cria título
    if (formaPagamentoPdv === 'A_PRAZO') {
      const novoTitulo: TituloReceberDTO = {
        id: `tr-${Date.now()}`,
        vendaId: novaVendaId,
        empresaId: 'demo',
        clienteId: 'c-avulso',
        clienteNome: clientePdvNome,
        clienteTelefone: clientePdvTelefone,
        valorTotal: totalFinalPdv,
        saldoRestante: totalFinalPdv,
        dataVenda: new Date().toISOString().substring(0, 10),
        dataVencimento: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10),
        status: 'ABERTO',
        historicoRecebimentos: [],
      };
      setTitulosReceber((prev) => [novoTitulo, ...prev]);
    }

    setVendas((prev) => [novaVenda, ...prev]);
    setComprovanteVenda(novaVenda);
    setCarrinho([]);
    setDescontoTotalPdv(0);
    setClientePdvNome('');
    setClientePdvTelefone('');
    setAlertaPdv(null);
  };

  // Cálculo Dinâmico de Indicadores
  const relatorioIndicadores = useMemo(() => {
    const hoje = new Date();
    const inicioMes = new Date(hoje.getUTCFullYear(), hoje.getUTCMonth(), 1).toISOString();
    const fimMes = new Date(hoje.getUTCFullYear(), hoje.getUTCMonth() + 1, 0, 23, 59, 59).toISOString();

    return calcularIndicadores({
      vendas,
      despesas,
      produtos,
      saldoInicialCaixa: 1500.0,
      diasFuncionamentoMes: 26,
      retiradaMensalDono: 3500.0,
      periodoInicio: inicioMes,
      periodoFim: fimMes,
    });
  }, [vendas, despesas, produtos]);

  // Alertas Determinísticos
  const alertas = useMemo(() => {
    return avaliarAlertas({
      produtos,
      indicadoresAtuais: relatorioIndicadores,
      limiteDescontoDonoPercentual: 10,
      diasDecorridosMes: new Date().getUTCDate(),
      totalDiasMes: 30,
    });
  }, [produtos, relatorioIndicadores]);

  // Calculadora de Precificação (F-29)
  const [calcParams, setCalcParams] = useState<ParametrosPrecificacao>({
    custoUnitario: 60.0,
    despesasVariaveisPercentual: 7.0,
    despesasFixasPercentual: 20.0,
    margemLucroDesejadaPercentual: 10.0,
    arredondamento: 'TERMINADO_90',
  });

  const resultadoPrecificacao = useMemo(() => {
    try {
      return { data: calcularPrecificacao(calcParams), erro: null };
    } catch (e: any) {
      return { data: null, erro: e.message };
    }
  }, [calcParams]);

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole);
    if (newRole === 'OPERADOR') {
      const restrictedTabs: TabId[] = [
        'dashboard',
        'despesas',
        'precificacao',
        'devolucoes',
        'nfe',
        'contasReceber',
        'dadosEmissao',
        'importacao',
        'clientes',
      ];
      if (restrictedTabs.includes(activeTab)) {
        setActiveTab('pdv');
      }
    }
  };

  const handleToggleOnline = () => {
    if (!isOnline && offlineQueue.length > 0) {
      setVendas((prev) => [...offlineQueue.map((q) => q.venda), ...prev]);
      alert(`${offlineQueue.length} venda(s) offline sincronizada(s) com o servidor com sucesso!`);
      setOfflineQueue([]);
    }
    setIsOnline(!isOnline);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      {/* HEADER MODULAR */}
      <Header
        role={role}
        onRoleChange={handleRoleChange}
        isOnline={isOnline}
        onToggleOnline={handleToggleOnline}
        offlineCount={offlineQueue.length}
      />

      {/* BARRA DE NAVEGAÇÃO MODULAR */}
      <Navigation role={role} activeTab={activeTab} onTabChange={setActiveTab} />

      {/* ÁREA DE CONTEÚDO COM ERROR BOUNDARY */}
      <main className="flex-1 p-4 lg:p-6 max-w-7xl mx-auto w-full">
        <ErrorBoundary>
          {activeTab === 'pdv' && (
            <PdvView
              produtos={produtos}
              carrinho={carrinho}
              buscaPdv={buscaPdv}
              setBuscaPdv={setBuscaPdv}
              alertaPdv={alertaPdv}
              adicionarAoPdv={adicionarAoPdv}
              setCarrinho={setCarrinho}
              descontoTotalPdv={descontoTotalPdv}
              setDescontoTotalPdv={setDescontoTotalPdv}
              formaPagamentoPdv={formaPagamentoPdv}
              setFormaPagamentoPdv={setFormaPagamentoPdv}
              clientePdvNome={clientePdvNome}
              setClientePdvNome={setClientePdvNome}
              clientePdvTelefone={clientePdvTelefone}
              setClientePdvTelefone={setClientePdvTelefone}
              totalFinalPdv={totalFinalPdv}
              confirmarVendaPdv={confirmarVendaPdv}
              comprovanteVenda={comprovanteVenda}
              setComprovanteVenda={setComprovanteVenda}
            />
          )}

          {role === 'DONO' && activeTab === 'dashboard' && (
            <DashboardView alertas={alertas} relatorioIndicadores={relatorioIndicadores} />
          )}

          {activeTab === 'produtos' && (
            <ProdutosView
              produtos={produtos}
              role={role}
              onRequestSafeguard={(pId, pNome) =>
                setSafeguardState({
                  isOpen: true,
                  recurso: 'PRODUTO',
                  recursoId: pId,
                  nomeRecurso: pNome,
                  registrosVinculados: 1,
                })
              }
            />
          )}

          {role === 'DONO' && activeTab === 'despesas' && (
            <DespesasView
              despesas={despesas}
              onRequestSafeguard={(dId, desc, val) =>
                setSafeguardState({
                  isOpen: true,
                  recurso: 'DESPESA',
                  recursoId: dId,
                  nomeRecurso: `${desc} (${formatBRL(val)})`,
                  registrosVinculados: 0,
                })
              }
            />
          )}

          {activeTab === 'caixa' && (
            <CaixaView
              role={role}
              onConfirmFechamento={(fechamento) => setFechamentosCaixa((prev) => [fechamento, ...prev])}
            />
          )}

          {role === 'DONO' && activeTab === 'devolucoes' && <DevolucoesView vendas={vendas} />}

          {role === 'DONO' && activeTab === 'contasReceber' && (
            <ContasReceberView titulosReceber={titulosReceber} setTitulosReceber={setTitulosReceber} />
          )}

          {role === 'DONO' && activeTab === 'precificacao' && (
            <PrecificacaoView
              calcParams={calcParams}
              setCalcParams={setCalcParams}
              resultadoPrecificacao={resultadoPrecificacao}
            />
          )}

          {role === 'DONO' && activeTab === 'nfe' && <NfeView />}

          {role === 'DONO' && activeTab === 'importacao' && <ImportacaoView />}

          {role === 'DONO' && activeTab === 'dadosEmissao' && <DadosEmissaoView vendas={vendas} />}

          {activeTab === 'clientes' && <ClientesView />}
        </ErrorBoundary>
      </main>

      {/* Modal de Salvaguarda Destrutiva (Regra 1) */}
      <SafeguardModal
        isOpen={safeguardState.isOpen}
        onClose={() => setSafeguardState((prev) => ({ ...prev, isOpen: false }))}
        recurso={safeguardState.recurso}
        recursoId={safeguardState.recursoId}
        nomeRecurso={safeguardState.nomeRecurso}
        registrosVinculados={safeguardState.registrosVinculados}
        onConfirmSoftDelete={() => {
          if (safeguardState.recurso === 'PRODUTO') {
            setProdutos((prev) =>
              prev.map((p) =>
                p.id === safeguardState.recursoId ? { ...p, ativo: false, deletedAt: new Date().toISOString() } : p
              )
            );
          } else if (safeguardState.recurso === 'DESPESA') {
            setDespesas((prev) =>
              prev.map((d) =>
                d.id === safeguardState.recursoId ? { ...d, deletedAt: new Date().toISOString() } : d
              )
            );
          }
          alert(`Item "${safeguardState.nomeRecurso}" arquivado com sucesso (Soft Delete). Histórico preservado.`);
        }}
        onConfirmHardDelete={(justificativa) => {
          if (safeguardState.recurso === 'PRODUTO') {
            setProdutos((prev) => prev.filter((p) => p.id !== safeguardState.recursoId));
          } else if (safeguardState.recurso === 'DESPESA') {
            setDespesas((prev) => prev.filter((d) => d.id !== safeguardState.recursoId));
          }
          alert(
            `Item excluído fisicamente após 3 confirmações consecutivas.\nJustificativa registrada: "${justificativa}"`
          );
        }}
      />

      <footer className="bg-white border-t border-slate-200 py-3 px-8 text-center text-xs text-slate-500">
        ALTHUS by DATALIS · Gestão Integrada do Comércio Varejista · Arquitetura Modular Baseada em Boas Práticas
      </footer>
    </div>
  );
}
