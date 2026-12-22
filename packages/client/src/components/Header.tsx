import {
  Search,
  Bell,
  HelpCircle,
  Menu,
  Wifi,
  WifiOff,
  Shield,
  Users,
  ShieldAlert,
} from 'lucide-react';
import { UserRole } from '@althus/shared';
import { TabId } from './Navigation';

interface HeaderProps {
  activeTab: TabId;
  role: UserRole;
  isOnline: boolean;
  onToggleOnline: () => void;
  offlineCount: number;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onOpenMobileMenu?: () => void;
  alertCount?: number;
  onNavigate?: (tab: TabId) => void;
}

const PAGE_METADATA: Record<TabId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Painel Principal',
    subtitle: 'Visão geral do seu negócio e indicadores gerenciais',
  },
  pdv: {
    title: 'PDV (Vendas)',
    subtitle: 'Frente de caixa, seleção de cliente e relatório de vendas',
  },
  produtos: {
    title: 'Produtos & Estoque',
    subtitle: 'Controle de saldo, reposição e giro de mercadorias',
  },
  fornecedores: {
    title: 'Compras · Cadastro de Fornecedores',
    subtitle: 'Cadastro de fornecedores, contatos, prazos de entrega e histórico de compras',
  },
  compras: {
    title: 'Compras & Fornecedores',
    subtitle: 'Cadastro, edição e controle de compras de mercadoria',
  },
  nfe: {
    title: 'Compras · Entrada por Nota Fiscal (XML)',
    subtitle: 'Importação de XML de NF-e e atualização automática de custos',
  },
  importacao: {
    title: 'Compras · Importação Inteligente de Planilhas',
    subtitle: 'Modelos padronizados e importação de Produtos, Vendas e Despesas (.csv / .xlsx)',
  },
  clientes: {
    title: 'Clientes',
    subtitle: 'Cadastro completo, histórico de compras e proteção de dados (LGPD)',
  },
  caixa: {
    title: 'Financeiro · Fluxo de Caixa',
    subtitle: 'Movimentação diária, conferência de caixa e saldo disponível',
  },
  despesas: {
    title: 'Financeiro · Contas a Pagar & Despesas',
    subtitle: 'Despesas fixas, variáveis e evolução mensal dos últimos 12 meses',
  },
  contasReceber: {
    title: 'Financeiro · Contas a Receber',
    subtitle: 'Acompanhamento de vendas a prazo (crediário) e baixas',
  },
  dadosEmissao: {
    title: 'Financeiro · Dados para Emissão',
    subtitle: 'Relatório auxiliar de vendas confirmadas para contabilidade e nota fiscal',
  },
  precificacao: {
    title: 'Calculadora de Precificação',
    subtitle: 'Simulador de formação de preço de venda, ponto de equilíbrio e margem',
  },
  dre: {
    title: 'DRE (Demonstração Gerencial)',
    subtitle: 'Resultado operacional comparativo, margem de contribuição e EBITDA (gerencial)',
  },
  metasPlanoAcao: {
    title: 'Metas e Plano de Ação',
    subtitle: 'Acompanhamento de metas por indicador e planos de melhoria',
  },
  devolucoes: {
    title: 'Trocas & Devoluções',
    subtitle: 'Registro de devoluções com retorno automático ao estoque',
  },
  academy: {
    title: 'Conteúdos Educativos (Academy)',
    subtitle: 'Trilhas rápidas e práticas para organizar e fazer sua loja crescer',
  },
  centralAjuda: {
    title: 'Central de Ajuda',
    subtitle: 'Perguntas frequentes (FAQ), orientações rápidas e canais de suporte',
  },
  assinatura: {
    title: 'Minha Assinatura e Cobrança',
    subtitle: 'Plano contratado, histórico de faturas e forma de pagamento',
  },
  configuracoes: {
    title: 'Configurações do Gestor',
    subtitle: 'Dados da empresa, parâmetros da operação e gestão de operadores',
  },
  founder: {
    title: 'Painel do Founder · Administração SaaS',
    subtitle: 'Métricas globais de assinaturas (MRR, ARR, Churn, LTV, CAC) sem dados operacionais das lojas',
  },
  iaInsights: {
    title: 'IA & Insights',
    subtitle: 'Recomendações inteligentes para o negócio',
  },
  funcionarios: {
    title: 'Gestão de Operadores',
    subtitle: 'Controle de acessos e equipe de caixa',
  },
};

export function Header({
  activeTab,
  role,
  isOnline,
  onToggleOnline,
  offlineCount,
  searchQuery = '',
  onSearchChange,
  onOpenMobileMenu,
  alertCount = 0,
  onNavigate,
}: HeaderProps) {
  const meta = PAGE_METADATA[activeTab] || PAGE_METADATA.dashboard;

  return (
    <header className="bg-white border-b border-[#E2E8F0] sticky top-0 z-30">
      {/* V-16: Faixa exclusiva "Administração" quando no perfil Founder */}
      {role === 'FOUNDER' && (
        <div className="bg-[#4C1D95] text-white px-4 lg:px-7 py-1.5 text-xs font-bold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#DDD6FE]" strokeWidth={2} />
            <span>AMBIENTE DE ADMINISTRAÇÃO (FOUNDER) — Isolado das operações das empresas</span>
          </div>
          <span className="text-[11px] bg-white/15 px-2 py-0.5 rounded">
            Dados operacionais dos clientes ocultos por segurança
          </span>
        </div>
      )}

      <div className="px-4 lg:px-7 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* ESQUERDA: Botão "Menu" (gaveta mobile em 390px - V-01) + Título */}
        <div className="flex items-center gap-3 min-w-0">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Abrir menu lateral"
              className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-bold text-[#1E293B] bg-[#F4F6F9] hover:bg-[#E2E8F0] min-h-[40px] focus:outline-none focus:ring-2 focus:ring-[#0056B3]"
            >
              <Menu className="w-4 h-4" strokeWidth={2} />
              <span>Menu</span>
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-[#1E293B] leading-tight truncate">
              {meta.title}
            </h1>
            <p className="text-xs text-[#64748B] truncate mt-0.5 hidden sm:block">
              {meta.subtitle}
            </p>
          </div>
        </div>

        {/* CENTRO: Pesquisa Global */}
        {role !== 'FOUNDER' && (
          <div className="hidden xl:flex flex-1 max-w-sm mx-4">
            <label className="relative w-full flex items-center">
              <span className="sr-only">Buscar produtos, clientes, vendas</span>
              <Search
                className="w-4 h-4 text-[#64748B] absolute left-3.5 pointer-events-none"
                strokeWidth={1.8}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
                placeholder="Buscar produtos, clientes ou conteúdos..."
                className="w-full pl-9 pr-3 py-2 min-h-[40px] bg-[#F8FAFC] hover:bg-white focus:bg-white rounded-full border border-[#E2E8F0] text-xs text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:border-[#0056B3] transition"
              />
            </label>
          </div>
        )}

        {/* DIREITA: Status da Conexão, Seletor de Perfil (Gestor / Operador / Founder), Notificações, Conteúdos */}
        <div className="flex items-center gap-2 flex-wrap">
          {role !== 'FOUNDER' && (
            <button
              type="button"
              onClick={onToggleOnline}
              aria-label={isOnline ? 'Conexão ativa com a nuvem' : 'Operando sem internet'}
              title="Alternar simulação de internet para vendas offline"
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold border transition ${
                isOnline
                  ? 'bg-[#D1FAE5]/60 text-[#047857] border-[#10B981]/30 hover:bg-[#D1FAE5]'
                  : 'bg-[#FEF3C7] text-[#B45309] border-[#F59E0B]/40 hover:bg-[#FEF3C7]/80'
              }`}
            >
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-[#047857]" strokeWidth={1.8} />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-[#B45309]" strokeWidth={1.8} />
              )}
              <span>{isOnline ? 'Online' : 'Offline'}</span>
              {offlineCount > 0 && (
                <span className="ml-1 bg-[#B45309] text-white rounded-full px-1.5 py-0.5 text-[10px]">
                  {offlineCount}
                </span>
              )}
            </button>
          )}

          {/* Selo somente-leitura do perfil autenticado na sessão (sem alternador demo em produção) */}
          <div
            aria-label="Perfil autenticado"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border ${
              role === 'FOUNDER'
                ? 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]'
                : role === 'OPERADOR'
                  ? 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]'
                  : 'bg-[#EFF6FF] text-[#0056B3] border-[#BFDBFE]'
            }`}
          >
            {role === 'FOUNDER' ? (
              <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.8} />
            ) : role === 'OPERADOR' ? (
              <Users className="w-3.5 h-3.5" strokeWidth={1.8} />
            ) : (
              <Shield className="w-3.5 h-3.5" strokeWidth={1.8} />
            )}
            <span>
              {role === 'FOUNDER' ? 'Founder' : role === 'OPERADOR' ? 'Operador' : 'Gestor'}
            </span>
          </div>

          {role === 'DONO' && (
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('dashboard')}
              aria-label={`Notificações: ${alertCount} alertas ativos`}
              className="relative w-9 h-9 rounded-full flex items-center justify-center text-[#1E293B] hover:bg-[#F4F6F9] transition"
            >
              <Bell className="w-4 h-4" strokeWidth={1.8} />
              {alertCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center">
                  {alertCount}
                </span>
              )}
            </button>
          )}

          {/* Atalho rápido para a Central de Ajuda (FAQ - MVP) */}
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('centralAjuda')}
            aria-label="Abrir Central de Ajuda"
            title="Abrir Central de Ajuda (FAQ)"
            className={`flex w-9 h-9 rounded-full items-center justify-center transition ${
              activeTab === 'centralAjuda'
                ? 'bg-[#0056B3] text-white shadow-sm'
                : 'text-[#1E293B] hover:bg-[#F4F6F9]'
            }`}
          >
            <HelpCircle className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </header>
  );
}
