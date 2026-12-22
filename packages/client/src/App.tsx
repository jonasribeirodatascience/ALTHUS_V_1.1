import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  AssinaturaDTO,
  ClienteDTO,
  CompraDTO,
  Decimal,
  DespesaDTO,
  EmpresaDTO,
  FeatureKey,
  FechamentoCaixaDTO,
  ParametrosPrecificacao,
  ProdutoDTO,
  RecursoDestrutivel,
  TituloReceberDTO,
  UserRole,
  UsuarioDTO,
  VendaDTO,
  avaliarAcessoAssinatura,
  avaliarAlertas,
  calcularIndicadores,
  calcularPrecificacao,
  empresaPossuiFuncionalidade,
  formatBRL,
  roundCurrency,
} from '@althus/shared';
import { Clock, Loader2 } from 'lucide-react';

import { Header } from './components/Header';
import { Navigation, TabId } from './components/Navigation';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SafeguardModal } from './components/SafeguardModal';
import { TrialBanner, PlanUpgradePrompt } from './components/TrialBannerAndPaywall';
import { LegalModal } from './components/LegalModal';

import { DashboardView } from './features/dashboard/DashboardView';
import { PdvView, ItemCarrinho } from './features/pdv/PdvView';
import { ProdutosView } from './features/produtos/ProdutosView';
import { DespesasView } from './features/despesas/DespesasView';
import { ComprasView } from './features/compras/ComprasView';
import { CaixaView } from './features/caixa/CaixaView';
import { DevolucoesView } from './features/devolucoes/DevolucoesView';
import { ContasReceberView } from './features/contas-receber/ContasReceberView';
import { PrecificacaoView } from './features/precificacao/PrecificacaoView';
import { NfeView } from './features/nfe/NfeView';
import { ImportacaoView } from './features/importacao/ImportacaoView';
import { DadosEmissaoView } from './features/dados-emissao/DadosEmissaoView';
import { ClientesView } from './features/clientes/ClientesView';
import { IaInsightsView } from './features/ia-insights/IaInsightsView';
import { DreView } from './features/dre/DreView';
import { MetasPlanoAcaoView } from './features/metas/MetasPlanoAcaoView';
import { AcademyView } from './features/academy/AcademyView';
import { CentralAjudaView } from './features/central-ajuda/CentralAjudaView';
import { AssinaturaView } from './features/assinatura/AssinaturaView';
import { FounderPanelView } from './features/founder/FounderPanelView';
import {
  ConfiguracoesGestorView,
  DadosEmpresaOperacao,
  OperadorItem,
} from './features/configuracoes/ConfiguracoesGestorView';
import {
  OnboardingAuthView,
  SessaoAutenticadaPayload,
} from './features/onboarding/OnboardingAuthView';
import { apiRequest, ApiError } from './lib/apiClient';

const FEATURE_POR_ABA: Partial<Record<TabId, { feature: FeatureKey; titulo: string }>> = {
  dre: { feature: 'DRE_GERENCIAL', titulo: 'DRE Gerencial e EBITDA' },
  precificacao: { feature: 'PRECIFICACAO', titulo: 'Calculadora de Precificação' },
  contasReceber: { feature: 'CONTAS_RECEBER', titulo: 'Contas a Receber (Fiado)' },
  devolucoes: { feature: 'DEVOLUCOES', titulo: 'Trocas e Devoluções' },
  compras: { feature: 'COMPRAS', titulo: 'Gestão de Compras e Fornecedores' },
  academy: { feature: 'ACADEMY', titulo: 'Conteúdos Educativos (Academy)' },
  iaInsights: { feature: 'IA_INSIGHTS', titulo: 'IA & Insights Gerenciais' },
  nfe: { feature: 'NFE_XML', titulo: 'Entrada por Nota Fiscal (XML de NF-e)' },
  importacao: { feature: 'IMPORTACAO_LOTE', titulo: 'Importação Avançada de Planilhas' },
};

function mapEmpresaParaOperacao(emp: EmpresaDTO): DadosEmpresaOperacao {
  return {
    nomeFantasia: emp.nomeFantasia,
    razaoSocial: emp.razaoSocial || emp.nomeFantasia,
    cnpj: emp.documentoMasked,
    codigoAcesso: emp.codigoAcesso || '—',
    estado: emp.estado,
    tipoNegocio: emp.tipoNegocio,
    regimeTributario: emp.regimeTributario || 'Simples Nacional',
    saldoInicialCaixa: emp.saldoInicialCaixa,
    diasFuncionamentoMes: emp.diasFuncionamentoMes,
    limiteDescontoOperador: emp.limiteDescontoOperador,
    retiradaMensalDono: emp.retiradaMensalDono ?? 0,
    depreciacaoMensal: emp.depreciacaoMensal ?? 0,
    aliquotaImpostoLucro: emp.aliquotaImpostoLucro ?? 0,
    metasFeatureFlagAtiva: Boolean(emp.featureFlags?.metasPlanoAcao),
  };
}

export default function App() {
  const [verificandoSessao, setVerificandoSessao] = useState<boolean>(true);
  const [usuario, setUsuario] = useState<UsuarioDTO | null>(null);
  const [assinatura, setAssinatura] = useState<AssinaturaDTO | null>(null);
  const [billingLiveEnabled, setBillingLiveEnabled] = useState<boolean>(false);
  const [primeiroAcessoWizard, setPrimeiroAcessoWizard] = useState<boolean>(false);
  const [legalModal, setLegalModal] = useState<'termos' | 'privacidade' | null>(null);
  const [avisoGlobal, setAvisoGlobal] = useState<string | null>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('althus_ui_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('althus_ui_sidebar_collapsed', sidebarCollapsed ? '1' : '0');
    } catch {
      // ignora em modo privado
    }
  }, [sidebarCollapsed]);

  const [dadosEmpresa, setDadosEmpresa] = useState<DadosEmpresaOperacao>({
    nomeFantasia: '',
    razaoSocial: '',
    cnpj: '',
    codigoAcesso: '',
    estado: 'MS',
    tipoNegocio: 'Comércio Varejista',
    regimeTributario: 'Simples Nacional',
    saldoInicialCaixa: 0,
    diasFuncionamentoMes: 26,
    limiteDescontoOperador: 10,
    retiradaMensalDono: 0,
    depreciacaoMensal: 0,
    aliquotaImpostoLucro: 0,
    metasFeatureFlagAtiva: false,
  });

  const role: UserRole = usuario?.role || 'DONO';
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueue, setOfflineQueue] = useState<any[]>([]);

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

  // Dados reais carregados do Supabase via API
  const [produtos, setProdutos] = useState<ProdutoDTO[]>([]);
  const [despesas, setDespesas] = useState<DespesaDTO[]>([]);
  const [compras, setCompras] = useState<CompraDTO[]>([]);
  const [clientes, setClientes] = useState<ClienteDTO[]>([]);
  const [operadores, setOperadores] = useState<OperadorItem[]>([]);
  const [vendas, setVendas] = useState<VendaDTO[]>([]);
  const [titulosReceber, setTitulosReceber] = useState<TituloReceberDTO[]>([]);
  const [, setFechamentosCaixa] = useState<FechamentoCaixaDTO[]>([]);

  const carregarDadosOperacionais = useCallback(async (userRole: UserRole) => {
    if (userRole === 'FOUNDER') return;

    const safeGet = async <T,>(path: string, fallback: T): Promise<T> => {
      try {
        return await apiRequest<T>(path);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setUsuario(null);
        }
        return fallback;
      }
    };

    const [prods, vends, clis] = await Promise.all([
      safeGet<ProdutoDTO[]>('/api/produtos', []),
      safeGet<VendaDTO[]>('/api/vendas', []),
      safeGet<ClienteDTO[]>('/api/clientes', []),
    ]);
    setProdutos(prods);
    setVendas(vends);
    setClientes(clis);

    if (userRole === 'DONO') {
      const [desps, comps, titulos, ops, fechs] = await Promise.all([
        safeGet<DespesaDTO[]>('/api/despesas', []),
        safeGet<CompraDTO[]>('/api/compras', []),
        safeGet<TituloReceberDTO[]>('/api/contas-receber', []),
        safeGet<OperadorItem[]>('/api/operadores', []),
        safeGet<FechamentoCaixaDTO[]>('/api/caixa/fechamentos', []),
      ]);
      setDespesas(desps);
      setCompras(comps);
      setTitulosReceber(titulos);
      setOperadores(ops);
      setFechamentosCaixa(fechs);
    }
  }, []);

  const aplicarSessao = useCallback(
    async (sessao: SessaoAutenticadaPayload) => {
      setUsuario(sessao.user);
      setDadosEmpresa(mapEmpresaParaOperacao(sessao.empresa));
      setAssinatura(sessao.assinatura);
      setBillingLiveEnabled(Boolean(sessao.billingLiveEnabled));

      const params = new URLSearchParams(window.location.search);
      const tabUrl = params.get('tab') as TabId | null;

      if (tabUrl === 'assinatura' && sessao.user.role === 'DONO') {
        setActiveTab('assinatura');
      } else if (sessao.user.role === 'OPERADOR') {
        setActiveTab('pdv');
      } else if (sessao.user.role === 'FOUNDER') {
        setActiveTab('founder');
      } else if (sessao.primeiroAcesso) {
        setPrimeiroAcessoWizard(true);
        setActiveTab('configuracoes');
      } else {
        setActiveTab('dashboard');
      }

      await carregarDadosOperacionais(sessao.user.role);
    },
    [carregarDadosOperacionais]
  );

  // Restaura sessão via Cookie HttpOnly ao abrir a página
  useEffect(() => {
    apiRequest<SessaoAutenticadaPayload>('/api/auth/me')
      .then((sessao) => aplicarSessao(sessao))
      .catch(() => {
        setUsuario(null);
      })
      .finally(() => {
        setVerificandoSessao(false);
      });
  }, [aplicarSessao]);

  // Monitora conectividade real do navegador
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // limpa estado local mesmo se rede falhar
    }
    setUsuario(null);
    setAssinatura(null);
    setProdutos([]);
    setDespesas([]);
    setCompras([]);
    setClientes([]);
    setVendas([]);
    setTitulosReceber([]);
    setOperadores([]);
  };

  // Estado do PDV
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([]);
  const [buscaPdv, setBuscaPdv] = useState('');
  const [formaPagamentoPdv, setFormaPagamentoPdv] = useState<string>('PIX');
  const [descontoTotalPdv, setDescontoTotalPdv] = useState<number>(0);
  const [clientePdvNome, setClientePdvNome] = useState('');
  const [clientePdvTelefone, setClientePdvTelefone] = useState('');
  const [comprovanteVenda, setComprovanteVenda] = useState<VendaDTO | null>(null);
  const [alertaPdv, setAlertaPdv] = useState<string | null>(null);

  const subtotalPdv = useMemo(() => {
    const total = carrinho.reduce(
      (acc, item) => acc.plus(new Decimal(item.quantidade).mul(item.precoUnitario)),
      new Decimal(0)
    );
    return roundCurrency(total);
  }, [carrinho]);

  const totalFinalPdv = roundCurrency(Decimal.max(0, new Decimal(subtotalPdv).minus(descontoTotalPdv)));

  const adicionarAoPdv = (prod: ProdutoDTO, variacao?: any) => {
    let preco = prod.precoVenda;
    if (variacao && variacao.precoEfetivo) preco = variacao.precoEfetivo;

    let qtd = 1;
    if (prod.unidade === 'kg') {
      const pesoDigitado = prompt(
        `Venda por Peso (Granel):\nInforme o peso medido em kg para "${prod.nome}" (ex: 0.350):`,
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
        novo[index] = { ...novo[index], quantidade: novo[index].quantidade + 1 };
        return novo;
      }
      return [
        ...prev,
        { produto: prod, variacao, quantidade: qtd, precoUnitario: preco, desconto: 0 },
      ];
    });
  };

  const confirmarVendaPdv = async () => {
    if (carrinho.length === 0) {
      setAlertaPdv('Adicione pelo menos um produto à venda antes de finalizar.');
      return;
    }

    if (formaPagamentoPdv === 'A_PRAZO' && !clientePdvNome) {
      setAlertaPdv('Para venda a prazo (crediário), informe ou selecione o cliente.');
      return;
    }

    const itensPayload = carrinho.map((item) => ({
      produtoId: item.produto.id,
      variacaoId: item.variacao?.id,
      tamanho: item.variacao?.tamanho,
      cor: item.variacao?.cor,
      quantidade: item.quantidade,
      desconto: item.desconto || 0,
    }));

    if (!isOnline) {
      const offlineId = `offline-${Date.now()}`;
      setOfflineQueue((prev) => [
        ...prev,
        {
          clientId: offlineId,
          dataHoraLocal: new Date().toISOString(),
          venda: {
            valorBruto: subtotalPdv,
            valorDesconto: descontoTotalPdv,
            valorLiquido: totalFinalPdv,
            formaPagamento: formaPagamentoPdv,
            itens: itensPayload,
          },
        },
      ]);
      setCarrinho([]);
      setDescontoTotalPdv(0);
      setClientePdvNome('');
      setAlertaPdv(
        'Venda salva neste aparelho (Modo Offline). Será sincronizada quando a conexão voltar.'
      );
      return;
    }

    try {
      const resp = await apiRequest<{
        sucesso: boolean;
        venda: VendaDTO;
        alertasEstoqueInconsistente?: string | null;
      }>('/api/pdv/vender', {
        method: 'POST',
        body: {
          itens: itensPayload,
          formaPagamento: formaPagamentoPdv,
          clienteNome: clientePdvNome || undefined,
          clienteTelefone: clientePdvTelefone || undefined,
          valorDesconto: descontoTotalPdv,
        },
      });

      setComprovanteVenda(resp.venda);
      setCarrinho([]);
      setDescontoTotalPdv(0);
      setClientePdvNome('');
      setClientePdvTelefone('');
      setAlertaPdv(resp.alertasEstoqueInconsistente || null);
      await carregarDadosOperacionais(role);
    } catch (err: any) {
      setAlertaPdv(err instanceof ApiError ? err.message : 'Erro ao registrar venda.');
    }
  };

  const handleToggleOnline = async () => {
    if (!isOnline && offlineQueue.length > 0) {
      try {
        await apiRequest('/api/pdv/sync-offline', {
          method: 'POST',
          body: { vendasOffline: offlineQueue },
        });
        setOfflineQueue([]);
        await carregarDadosOperacionais(role);
      } catch (err: any) {
        setAvisoGlobal(err instanceof ApiError ? err.message : 'Erro ao sincronizar vendas offline.');
      }
    }
    setIsOnline(!isOnline);
  };

  // Indicadores calculados com Decimal.js sobre os dados reais
  const relatorioIndicadores = useMemo(() => {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = hoje.getMonth();
    const ultimoDiaMes = new Date(ano, mes + 1, 0).getDate();
    const mesStr = String(mes + 1).padStart(2, '0');
    const inicioMes = `${ano}-${mesStr}-01`;
    const fimMes = `${ano}-${mesStr}-${String(ultimoDiaMes).padStart(2, '0')}`;

    const totalContasReceber = titulosReceber
      .filter((t) => t.status !== 'PAGO_TOTAL')
      .reduce((acc, t) => new Decimal(acc).plus(t.saldoRestante).toNumber(), 0);

    return calcularIndicadores({
      vendas,
      despesas,
      produtos,
      saldoInicialCaixa: dadosEmpresa.saldoInicialCaixa,
      diasFuncionamentoMes: dadosEmpresa.diasFuncionamentoMes,
      retiradaMensalDono: dadosEmpresa.retiradaMensalDono,
      periodoInicio: inicioMes,
      periodoFim: fimMes,
      contasReceberAbertasTotal: totalContasReceber,
      depreciacaoMensal: dadosEmpresa.depreciacaoMensal,
      aliquotaImpostoLucro: dadosEmpresa.aliquotaImpostoLucro,
    });
  }, [vendas, despesas, produtos, dadosEmpresa, titulosReceber]);

  const alertas = useMemo(() => {
    return avaliarAlertas({
      produtos,
      indicadoresAtuais: relatorioIndicadores,
      limiteDescontoDonoPercentual: dadosEmpresa.limiteDescontoOperador,
      diasDecorridosMes: new Date().getUTCDate(),
      totalDiasMes: 30,
    });
  }, [produtos, relatorioIndicadores, dadosEmpresa.limiteDescontoOperador]);

  const [calcParams, setCalcParams] = useState<ParametrosPrecificacao>({
    custoUnitario: 0,
    despesasVariaveisPercentual: 0,
    despesasFixasPercentual: 0,
    margemLucroDesejadaPercentual: 0,
    arredondamento: 'TERMINADO_90',
  });

  const resultadoPrecificacao = useMemo(() => {
    if (calcParams.custoUnitario <= 0) {
      return { data: null, erro: null };
    }
    try {
      return { data: calcularPrecificacao(calcParams), erro: null };
    } catch (e: any) {
      return { data: null, erro: e.message };
    }
  }, [calcParams]);

  if (verificandoSessao) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center gap-2.5 text-sm font-semibold text-[#475569]">
        <Loader2 className="w-5 h-5 animate-spin text-[#0056B3]" />
        <span>Verificando sessão segura no ALTHUS...</span>
      </div>
    );
  }

  if (!usuario) {
    return <OnboardingAuthView onAutenticado={aplicarSessao} />;
  }

  // Avaliação do Trial de 30 dias e do bloqueio por plano pós-trial
  const avaliacaoAssinatura = assinatura
    ? assinatura.avaliacao || avaliarAcessoAssinatura(assinatura)
    : null;
  const paywallAtivo =
    role !== 'FOUNDER' &&
    Boolean(avaliacaoAssinatura && !avaliacaoAssinatura.acessoPermitido) &&
    (billingLiveEnabled || avaliacaoAssinatura?.statusEfetivo !== 'TRIAL_EXPIRADO');

  const metaFeatureAba = FEATURE_POR_ABA[activeTab];
  const abaBloqueadaPorPlano =
    role !== 'FOUNDER' &&
    Boolean(
      metaFeatureAba &&
        assinatura &&
        !empresaPossuiFuncionalidade(assinatura, metaFeatureAba.feature)
    );

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] text-[#1E293B]">
      <Navigation
        role={role}
        activeTab={paywallAtivo ? 'assinatura' : activeTab}
        onTabChange={(tab) => {
          if (paywallAtivo && tab !== 'assinatura' && tab !== 'centralAjuda') {
            setActiveTab('assinatura');
            return;
          }
          setActiveTab(tab);
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((prev) => !prev)}
        nomeEmpresa={dadosEmpresa.nomeFantasia || 'Minha Loja'}
        ramoEmpresa={dadosEmpresa.tipoNegocio}
        nomeUsuario={`${usuario.nome} (${role === 'OPERADOR' ? 'Operador' : role === 'FOUNDER' ? 'Founder' : 'Gestor'})`}
        onVoltarOnboarding={handleLogout}
        metasFeatureFlagAtiva={Boolean(dadosEmpresa.metasFeatureFlagAtiva)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {role === 'DONO' && (
          <TrialBanner
            assinatura={assinatura}
            onIrParaAssinatura={() => setActiveTab('assinatura')}
          />
        )}

        <Header
          activeTab={paywallAtivo ? 'assinatura' : activeTab}
          role={role}
          isOnline={isOnline}
          onToggleOnline={handleToggleOnline}
          offlineCount={offlineQueue.length}
          searchQuery={globalSearch}
          onSearchChange={(q) => {
            setGlobalSearch(q);
            if (activeTab === 'pdv') setBuscaPdv(q);
          }}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          alertCount={alertas.length}
          onNavigate={setActiveTab}
        />

        {avisoGlobal && (
          <div className="mx-4 lg:mx-7 mt-4 p-3 rounded-xl bg-[#FEE2E2] border border-[#EF4444]/30 text-xs font-bold text-[#B91C1C] flex items-center justify-between gap-2">
            <span>{avisoGlobal}</span>
            <button
              type="button"
              onClick={() => setAvisoGlobal(null)}
              className="underline text-xs"
            >
              Fechar
            </button>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-7 max-w-[1440px] w-full mx-auto">
          <ErrorBoundary>
            {paywallAtivo && activeTab !== 'centralAjuda' ? (
              <AssinaturaView
                assinaturaInicial={assinatura}
                modoPaywall
                onAssinaturaAtualizada={setAssinatura}
              />
            ) : abaBloqueadaPorPlano && metaFeatureAba && assinatura ? (
              <PlanUpgradePrompt
                feature={metaFeatureAba.feature}
                tituloFuncionalidade={metaFeatureAba.titulo}
                planoAtual={assinatura.plano}
                onIrParaAssinatura={() => setActiveTab('assinatura')}
              />
            ) : (
              <>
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
                    vendas={vendas}
                    clientes={clientes}
                    onCadastrarClienteRapido={async (novoCli) => {
                      try {
                        const salvo = await apiRequest<ClienteDTO>('/api/clientes', {
                          method: 'POST',
                          body: novoCli,
                        });
                        setClientes((prev) => [salvo, ...prev]);
                      } catch (err: any) {
                        setAvisoGlobal(err instanceof ApiError ? err.message : 'Erro ao cadastrar cliente.');
                      }
                    }}
                    role={role}
                    nomeEmpresa={dadosEmpresa.nomeFantasia}
                    documentoEmpresa={dadosEmpresa.cnpj}
                    operadorNome={usuario.nome}
                    onNavigate={setActiveTab}
                  />
                )}

                {role !== 'OPERADOR' && activeTab === 'dashboard' && (
                  <DashboardView
                    alertas={alertas}
                    relatorioIndicadores={relatorioIndicadores}
                    produtos={produtos}
                    vendas={vendas}
                    onNavigate={setActiveTab}
                    metasFeatureFlagAtiva={Boolean(dadosEmpresa.metasFeatureFlagAtiva)}
                  />
                )}

                {activeTab === 'produtos' && (
                  <ProdutosView
                    produtos={produtos}
                    vendas={vendas}
                    coberturaDias={relatorioIndicadores.coberturaEstoqueDias.valor}
                    taxaDespesasVariaveisPct={
                      relatorioIndicadores.faturamento.valor > 0 &&
                      relatorioIndicadores.despesasVariaveis.valor > 0
                        ? new Decimal(relatorioIndicadores.despesasVariaveis.valor)
                            .div(relatorioIndicadores.faturamento.valor)
                            .mul(100)
                            .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
                            .toNumber()
                        : 0
                    }
                    role={role}
                    onReporEstoque={async (pId, qtd) => {
                      try {
                        await apiRequest(`/api/produtos/${pId}/repor`, {
                          method: 'POST',
                          body: { quantidade: qtd },
                        });
                        await carregarDadosOperacionais(role);
                      } catch (err: any) {
                        const msg =
                          err instanceof ApiError ? err.message : 'Erro ao repor estoque.';
                        setAvisoGlobal(msg);
                        throw new Error(msg);
                      }
                    }}
                    onNovoProduto={async (novo) => {
                      try {
                        const criado = await apiRequest<ProdutoDTO>('/api/produtos', {
                          method: 'POST',
                          body: novo,
                        });
                        setProdutos((prev) => [criado, ...prev]);
                      } catch (err: any) {
                        const msg =
                          err instanceof ApiError ? err.message : 'Erro ao cadastrar produto.';
                        setAvisoGlobal(msg);
                        throw new Error(msg);
                      }
                    }}
                    onEditarProduto={async (produtoId, dadosAtualizados) => {
                      try {
                        const atualizado = await apiRequest<ProdutoDTO>(
                          `/api/produtos/${produtoId}`,
                          {
                            method: 'PUT',
                            body: dadosAtualizados,
                          }
                        );
                        setProdutos((prev) =>
                          prev.map((p) => (p.id === atualizado.id ? atualizado : p))
                        );
                      } catch (err: any) {
                        const msg =
                          err instanceof ApiError ? err.message : 'Erro ao atualizar produto.';
                        setAvisoGlobal(msg);
                        throw new Error(msg);
                      }
                    }}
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

                {role !== 'OPERADOR' && activeTab === 'despesas' && (
                  <DespesasView
                    despesas={despesas}
                    onSalvarDespesa={async (despSalva) => {
                      try {
                        const existe = despesas.some((d) => d.id === despSalva.id);
                        const resp = await apiRequest<DespesaDTO>(
                          existe ? `/api/despesas/${despSalva.id}` : '/api/despesas',
                          {
                            method: existe ? 'PUT' : 'POST',
                            body: despSalva,
                          }
                        );
                        setDespesas((prev) =>
                          existe ? prev.map((d) => (d.id === resp.id ? resp : d)) : [resp, ...prev]
                        );
                      } catch (err: any) {
                        setAvisoGlobal(err instanceof ApiError ? err.message : 'Erro ao salvar despesa.');
                      }
                    }}
                    onRequestSafeguard={(dId, desc, val) =>
                      setSafeguardState({
                        isOpen: true,
                        recurso: 'DESPESA',
                        recursoId: dId,
                        nomeRecurso: `${desc} (${formatBRL(val)})`,
                        registrosVinculados: 0,
                      })
                    }
                    onNavigate={setActiveTab}
                  />
                )}

                {role !== 'OPERADOR' && activeTab === 'compras' && (
                  <ComprasView
                    compras={compras}
                    role={role}
                    onSalvarCompra={async (compraSalva) => {
                      try {
                        const existe = compras.some((c) => c.id === compraSalva.id);
                        const resp = await apiRequest<CompraDTO>(
                          existe ? `/api/compras/${compraSalva.id}` : '/api/compras',
                          {
                            method: existe ? 'PUT' : 'POST',
                            body: compraSalva,
                          }
                        );
                        setCompras((prev) =>
                          existe ? prev.map((c) => (c.id === resp.id ? resp : c)) : [resp, ...prev]
                        );
                      } catch (err: any) {
                        setAvisoGlobal(err instanceof ApiError ? err.message : 'Erro ao salvar compra.');
                      }
                    }}
                    onExcluirCompra={(compId, forn, val) =>
                      setSafeguardState({
                        isOpen: true,
                        recurso: 'COMPRA',
                        recursoId: compId,
                        nomeRecurso: `Compra ${forn} (${formatBRL(val)})`,
                        registrosVinculados: 0,
                      })
                    }
                    onNavigate={setActiveTab}
                  />
                )}

                {activeTab === 'caixa' && (
                  <CaixaView
                    role={role}
                    usuarioNome={usuario?.nome}
                    vendas={vendas}
                    onConfirmFechamento={async (fechamento) => {
                      try {
                        const resp = await apiRequest<{ fechamento: FechamentoCaixaDTO }>(
                          '/api/caixa/fechamento',
                          {
                            method: 'POST',
                            body: {
                              fundoTrocoInformado: fechamento.fundoTrocoInformado,
                              dinheiroContado: fechamento.dinheiroContado,
                              observacoes: fechamento.observacoes,
                            },
                          }
                        );
                        setFechamentosCaixa((prev) => [resp.fechamento, ...prev]);
                      } catch (err: any) {
                        setAvisoGlobal(
                          err instanceof ApiError ? err.message : 'Erro ao registrar fechamento.'
                        );
                      }
                    }}
                  />
                )}

                {role !== 'OPERADOR' && activeTab === 'devolucoes' && (
                  <DevolucoesView
                    vendas={vendas}
                    onRegistrarDevolucaoApi={async (vendaId, payload) => {
                      await apiRequest(`/api/vendas/${vendaId}/devolver`, {
                        method: 'POST',
                        body: payload,
                      });
                      await carregarDadosOperacionais(role);
                    }}
                  />
                )}

                {role !== 'OPERADOR' && activeTab === 'contasReceber' && (
                  <ContasReceberView
                    titulosReceber={titulosReceber}
                    setTitulosReceber={setTitulosReceber}
                    onBaixarTituloApi={async (tituloId, valorRecebido, formaPagamento) => {
                      const resp = await apiRequest<{ titulo: TituloReceberDTO }>(
                        `/api/contas-receber/${tituloId}/baixar`,
                        {
                          method: 'POST',
                          body: { valorRecebido, formaPagamento },
                        }
                      );
                      return resp.titulo;
                    }}
                  />
                )}

                {role !== 'OPERADOR' && activeTab === 'precificacao' && (
                  <PrecificacaoView
                    calcParams={calcParams}
                    setCalcParams={setCalcParams}
                    resultadoPrecificacao={resultadoPrecificacao}
                  />
                )}

                {role !== 'OPERADOR' && activeTab === 'dre' && (
                  <DreView vendas={vendas} despesas={despesas} onNavigate={setActiveTab} />
                )}

                {role !== 'OPERADOR' && activeTab === 'metasPlanoAcao' && (
                  <MetasPlanoAcaoView
                    featureFlagAtiva={Boolean(dadosEmpresa.metasFeatureFlagAtiva)}
                    onToggleFeatureFlag={async (ativa) => {
                      setDadosEmpresa((prev) => ({ ...prev, metasFeatureFlagAtiva: ativa }));
                      await apiRequest('/api/empresa', {
                        method: 'PUT',
                        body: { metasFeatureFlagAtiva: ativa },
                      }).catch(() => {});
                    }}
                  />
                )}

                {activeTab === 'academy' && <AcademyView role={role} />}

                {activeTab === 'centralAjuda' && (
                  <CentralAjudaView role={role} onNavigate={setActiveTab} />
                )}

                {role !== 'OPERADOR' && activeTab === 'assinatura' && (
                  <AssinaturaView
                    assinaturaInicial={assinatura}
                    onAssinaturaAtualizada={setAssinatura}
                  />
                )}

                {role === 'FOUNDER' && activeTab === 'founder' && <FounderPanelView />}

                {role !== 'OPERADOR' &&
                  (activeTab === 'configuracoes' || activeTab === 'funcionarios') && (
                    <ConfiguracoesGestorView
                      role={role === 'FOUNDER' ? 'DONO' : role}
                      dadosEmpresa={dadosEmpresa}
                      onSalvarDadosEmpresa={async (novosDados) => {
                        setDadosEmpresa(novosDados);
                        try {
                          await apiRequest('/api/empresa', {
                            method: 'PUT',
                            body: novosDados,
                          });
                        } catch (err: any) {
                          setAvisoGlobal(
                            err instanceof ApiError ? err.message : 'Erro ao salvar configurações.'
                          );
                        }
                      }}
                      operadores={operadores}
                      onChangeOperadores={setOperadores}
                      onCriarOperadorApi={async (dados) => {
                        const criado = await apiRequest<{
                          id: string;
                          nome: string;
                          username: string;
                          ativo: boolean;
                        }>('/api/operadores', {
                          method: 'POST',
                          body: dados,
                        });
                        return {
                          ...criado,
                          ultimoAcesso: 'Nunca acessou',
                          historicoAcessos: [],
                        };
                      }}
                      onAtualizarOperadorApi={async (operadorId, dados) => {
                        await apiRequest(`/api/operadores/${operadorId}`, {
                          method: 'PUT',
                          body: dados,
                        });
                      }}
                      onExcluirOperadorApi={async (operadorId) => {
                        await apiRequest(`/api/operadores/${operadorId}`, {
                          method: 'DELETE',
                        });
                      }}
                      modoAssistentePrimeiroLogin={primeiroAcessoWizard}
                      onConcluirPrimeiroLogin={async () => {
                        setPrimeiroAcessoWizard(false);
                        await apiRequest('/api/empresa', {
                          method: 'PUT',
                          body: { onboardingConcluido: true, onboardingEtapa: 5 },
                        }).catch(() => {});
                        setActiveTab('dashboard');
                      }}
                    />
                  )}

                {role !== 'OPERADOR' && activeTab === 'nfe' && <NfeView />}
                {role !== 'OPERADOR' && activeTab === 'importacao' && <ImportacaoView />}
                {activeTab === 'dadosEmissao' && <DadosEmissaoView vendas={vendas} />}

                {activeTab === 'clientes' && (
                  <ClientesView
                    clientes={clientes}
                    role={role === 'FOUNDER' ? 'DONO' : role}
                    onSalvarCliente={async (cliSalvo) => {
                      try {
                        const existe = clientes.some((c) => c.id === cliSalvo.id);
                        const resp = await apiRequest<ClienteDTO>(
                          existe ? `/api/clientes/${cliSalvo.id}` : '/api/clientes',
                          {
                            method: existe ? 'PUT' : 'POST',
                            body: cliSalvo,
                          }
                        );
                        setClientes((prev) =>
                          existe ? prev.map((c) => (c.id === resp.id ? resp : c)) : [resp, ...prev]
                        );
                      } catch (err: any) {
                        setAvisoGlobal(err instanceof ApiError ? err.message : 'Erro ao salvar cliente.');
                      }
                    }}
                    onExcluirCliente={async (cliId) => {
                      try {
                        await apiRequest(`/api/clientes/${cliId}`, { method: 'DELETE' });
                        await carregarDadosOperacionais(role);
                      } catch (err: any) {
                        setAvisoGlobal(err instanceof ApiError ? err.message : 'Erro ao anonimizar cliente.');
                      }
                    }}
                  />
                )}

                {role !== 'OPERADOR' && activeTab === 'iaInsights' && (
                  <IaInsightsView onNavigate={setActiveTab} />
                )}
              </>
            )}
          </ErrorBoundary>
        </main>

        <footer className="no-print px-4 lg:px-7 py-4 border-t border-[#E2E8F0] text-xs text-[#64748B] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Clock className="w-3.5 h-3.5 text-[#64748B]" strokeWidth={1.8} />
            <span className="font-medium text-[#1E293B]">
              ALTHUS — Desenvolvido por Datalis Soluções
            </span>
            <span className="mx-1 text-[#CBD5E1]">·</span>
            <button
              type="button"
              onClick={() => setLegalModal('termos')}
              className="hover:text-[#0056B3] hover:underline"
            >
              Termos de Uso
            </button>
            <span className="text-[#CBD5E1]">·</span>
            <button
              type="button"
              onClick={() => setLegalModal('privacidade')}
              className="hover:text-[#0056B3] hover:underline"
            >
              Privacidade (LGPD)
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span>Persistência segura em nuvem</span>
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-[#10B981] inline-block"
            />
          </div>
        </footer>
      </div>

      <LegalModal tipo={legalModal} onClose={() => setLegalModal(null)} />

      <SafeguardModal
        isOpen={safeguardState.isOpen}
        onClose={() => setSafeguardState((prev) => ({ ...prev, isOpen: false }))}
        recurso={safeguardState.recurso}
        recursoId={safeguardState.recursoId}
        nomeRecurso={safeguardState.nomeRecurso}
        registrosVinculados={safeguardState.registrosVinculados}
        onConfirmSoftDelete={async () => {
          try {
            if (safeguardState.recurso === 'PRODUTO') {
              await apiRequest(`/api/produtos/${safeguardState.recursoId}`, { method: 'DELETE' });
            } else if (safeguardState.recurso === 'DESPESA') {
              await apiRequest(`/api/despesas/${safeguardState.recursoId}`, { method: 'DELETE' });
            } else if (safeguardState.recurso === 'COMPRA') {
              await apiRequest(`/api/compras/${safeguardState.recursoId}`, { method: 'DELETE' });
            }
            await carregarDadosOperacionais(role);
          } catch (err: any) {
            setAvisoGlobal(err instanceof ApiError ? err.message : 'Erro ao arquivar registro.');
          }
        }}
        onConfirmHardDelete={async () => {
          // Mesmo após as 3 confirmações, preservamos a integridade via Soft Delete na camada de dados (Regra 1)
          try {
            if (safeguardState.recurso === 'PRODUTO') {
              await apiRequest(`/api/produtos/${safeguardState.recursoId}`, { method: 'DELETE' });
            } else if (safeguardState.recurso === 'DESPESA') {
              await apiRequest(`/api/despesas/${safeguardState.recursoId}`, { method: 'DELETE' });
            } else if (safeguardState.recurso === 'COMPRA') {
              await apiRequest(`/api/compras/${safeguardState.recursoId}`, { method: 'DELETE' });
            }
            await carregarDadosOperacionais(role);
          } catch (err: any) {
            setAvisoGlobal(err instanceof ApiError ? err.message : 'Erro ao remover registro.');
          }
        }}
      />
    </div>
  );
}
