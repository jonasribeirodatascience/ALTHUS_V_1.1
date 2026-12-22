import { useState, useEffect, ComponentType } from 'react';
import {
  Home,
  ShoppingCart,
  Package,
  Truck,
  Users,
  Wallet,
  BarChart3,
  Settings,
  ChevronDown,
  Store,
  X,
  LogOut,
  PlusCircle,
  Calculator,
  Target,
  GraduationCap,
  CreditCard,
  ShieldAlert,
  PanelLeftClose,
  PanelLeftOpen,
  FileSpreadsheet,
  HelpCircle,
  Sparkles,
} from 'lucide-react';
import { UserRole } from '@althus/shared';
import { AlthusLogo } from './AlthusLogo';

export type TabId =
  | 'dashboard'
  | 'pdv'
  | 'produtos'
  | 'fornecedores'
  | 'compras'
  | 'nfe'
  | 'importacao'
  | 'clientes'
  | 'caixa'
  | 'despesas'
  | 'contasReceber'
  | 'dadosEmissao'
  | 'precificacao'
  | 'dre'
  | 'metasPlanoAcao'
  | 'devolucoes'
  | 'academy'
  | 'centralAjuda'
  | 'assinatura'
  | 'configuracoes'
  | 'founder'
  | 'iaInsights'
  | 'funcionarios';

interface SubMenuItem {
  id: TabId;
  label: string;
  donoOnly?: boolean;
}

interface SidebarGroupItem {
  key: string;
  label: string;
  icon: ComponentType<{ className?: string; strokeWidth?: string | number }>;
  tabId?: TabId;
  donoOnly?: boolean;
  founderOnly?: boolean;
  badge?: string;
  subItems?: SubMenuItem[];
}

const sidebarMenu: SidebarGroupItem[] = [
  {
    key: 'painel',
    label: 'Painel Principal',
    icon: Home,
    tabId: 'dashboard',
    donoOnly: true,
  },
  {
    key: 'pdv',
    label: 'PDV (Vendas)',
    icon: ShoppingCart,
    tabId: 'pdv',
  },
  {
    key: 'produtos',
    label: 'Produtos & Estoque',
    icon: Package,
    tabId: 'produtos',
  },
  {
    key: 'compras',
    label: 'Compras & Fornecedores',
    icon: Truck,
    donoOnly: true,
    subItems: [
      { id: 'fornecedores', label: 'Cadastro de Fornecedores', donoOnly: true },
      { id: 'compras', label: 'Gestão de Compras', donoOnly: true },
      { id: 'nfe', label: 'Entrada por Nota Fiscal (XML)', donoOnly: true },
      { id: 'importacao', label: 'Importar Planilhas (CSV/Excel)', donoOnly: true },
    ],
  },
  {
    key: 'clientes',
    label: 'Clientes',
    icon: Users,
    tabId: 'clientes',
  },
  // V-11: Financeiro com sub-abas Fluxo de caixa, Contas a pagar, Contas a receber e Dados para emissão
  {
    key: 'financeiro',
    label: 'Financeiro',
    icon: Wallet,
    subItems: [
      { id: 'caixa', label: 'Fluxo de caixa' },
      { id: 'despesas', label: 'Contas a pagar', donoOnly: true },
      { id: 'contasReceber', label: 'Contas a receber', donoOnly: true },
      { id: 'dadosEmissao', label: 'Dados para emissão', donoOnly: true },
    ],
  },
  // V-12: Aba da calculadora de precificação em item de menu próprio
  {
    key: 'precificacao',
    label: 'Calculadora de Precificação',
    icon: Calculator,
    tabId: 'precificacao',
    donoOnly: true,
  },
  // V-13: Aba DRE
  {
    key: 'dre',
    label: 'DRE (Gerencial)',
    icon: FileSpreadsheet,
    tabId: 'dre',
    donoOnly: true,
  },
  // IA & Insights Gerenciais
  {
    key: 'iaInsights',
    label: 'IA & Insights',
    icon: Sparkles,
    tabId: 'iaInsights',
    donoOnly: true,
    badge: 'Em breve',
  },
  // V-10: Aba "Metas e plano de ação" (em desenvolvimento) com selo "Em breve"
  {
    key: 'metas',
    label: 'Metas e plano de ação',
    icon: Target,
    tabId: 'metasPlanoAcao',
    donoOnly: true,
    badge: 'Em breve',
  },
  {
    key: 'relatorios',
    label: 'Trocas & Devoluções',
    icon: BarChart3,
    tabId: 'devolucoes',
    donoOnly: true,
  },
  // V-17: Academy / Conteúdos
  {
    key: 'academy',
    label: 'Conteúdos',
    icon: GraduationCap,
    tabId: 'academy',
  },
  // Central de Ajuda (FAQ - MVP)
  {
    key: 'centralAjuda',
    label: 'Central de Ajuda',
    icon: HelpCircle,
    tabId: 'centralAjuda',
  },
  // V-18: Minha assinatura e cobrança
  {
    key: 'assinatura',
    label: 'Minha assinatura e cobrança',
    icon: CreditCard,
    tabId: 'assinatura',
    donoOnly: true,
  },
  // V-03: Configurações do gestor e gestão de operadores
  {
    key: 'configuracoes',
    label: 'Configurações do gestor',
    icon: Settings,
    tabId: 'configuracoes',
    donoOnly: true,
  },
  // V-16: Painel do Founder
  {
    key: 'founder',
    label: 'Painel do Founder',
    icon: ShieldAlert,
    tabId: 'founder',
    founderOnly: true,
  },
];

export interface NavigationProps {
  role: UserRole;
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  nomeEmpresa?: string;
  ramoEmpresa?: string;
  nomeUsuario?: string;
  onVoltarOnboarding?: () => void;
  metasFeatureFlagAtiva?: boolean;
}

export function Navigation({
  role,
  activeTab,
  onTabChange,
  mobileOpen = false,
  onCloseMobile,
  collapsed = false,
  onToggleCollapsed,
  nomeEmpresa = 'Minha Empresa',
  ramoEmpresa = 'Comércio / Produtos',
  nomeUsuario = 'Gestor',
  onVoltarOnboarding,
}: NavigationProps) {
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    financeiro: true,
    compras: false,
  });
  const [menuUnidadeAberto, setMenuUnidadeAberto] = useState(false);

  // V-01: Fecha gaveta mobile com tecla Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileOpen && onCloseMobile) {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSelectTab = (tab: TabId) => {
    onTabChange(tab);
    if (onCloseMobile) onCloseMobile();
  };

  const iniciaisUsuario =
    nomeUsuario
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'JS';

  // V-01: Cada perfil vê só os itens que pode usar
  const visibleMenu = sidebarMenu.filter((item) => {
    if (role === 'FOUNDER') {
      return item.founderOnly || item.key === 'academy' || item.key === 'centralAjuda';
    }
    if (item.founderOnly) return false;
    if (item.donoOnly && role !== 'DONO') return false;
    return true;
  });

  const renderSidebar = (isMobileDrawer: boolean) => {
    const isCollapsed = !isMobileDrawer && collapsed;

    return (
      <aside
        aria-label="Menu principal da aplicação"
        className={`${
          isCollapsed ? 'w-[72px]' : 'w-[252px]'
        } bg-[#0A1128] text-white flex flex-col justify-between min-h-screen shrink-0 select-none border-r border-white/5 transition-all duration-200`}
      >
        {/* TOPO + BOTÃO DE ALTERNAR (V-01) + MENU */}
        <div className="p-3 space-y-3 flex-1 overflow-y-auto">
          <div
            className={`flex items-center ${
              isCollapsed ? 'flex-col gap-2 justify-center' : 'justify-between px-1'
            } pt-1`}
          >
            <button
              type="button"
              onClick={() =>
                handleSelectTab(
                  role === 'FOUNDER' ? 'founder' : role === 'DONO' ? 'dashboard' : 'pdv'
                )
              }
              title="Ir para o início"
              className="text-left focus:outline-none focus:ring-2 focus:ring-[#00D2FF] rounded-lg"
            >
              <AlthusLogo variant={isCollapsed ? 'sidebar-collapsed' : 'sidebar'} />
            </button>

            {/* Botão de recolher/expandir no topo da barra (V-01) */}
            {!isMobileDrawer && onToggleCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapsed}
                title={isCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
                aria-label={isCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
                aria-expanded={!isCollapsed}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-[#00D2FF] transition"
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" strokeWidth={1.8} />
                ) : (
                  <PanelLeftClose className="w-4 h-4" strokeWidth={1.8} />
                )}
              </button>
            )}

            {isMobileDrawer && onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Fechar menu lateral (Esc)"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
              >
                <X className="w-5 h-5" strokeWidth={1.8} />
              </button>
            )}
          </div>

          {/* Seletor de unidade ativa */}
          {role !== 'FOUNDER' && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuUnidadeAberto((prev) => !prev)}
                title={`${nomeEmpresa} — ${ramoEmpresa}`}
                className={`w-full bg-[#0D2344]/80 hover:bg-[#0D2344] border border-white/10 rounded-xl ${
                  isCollapsed ? 'p-2 justify-center' : 'p-2.5 justify-between'
                } flex items-center transition text-left min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[#00D2FF]`}
                aria-label={`Unidade comercial ativa: ${nomeEmpresa}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#0066FF] flex items-center justify-center text-white shrink-0">
                    <Store className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  {!isCollapsed && (
                    <div className="truncate">
                      <div className="text-xs font-bold text-white leading-tight truncate">
                        {nomeEmpresa}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">{ramoEmpresa}</div>
                    </div>
                  )}
                </div>
                {!isCollapsed && (
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      menuUnidadeAberto ? 'rotate-180 text-white' : ''
                    }`}
                    strokeWidth={1.8}
                  />
                )}
              </button>

              {!isCollapsed && menuUnidadeAberto && onVoltarOnboarding && (
                <div className="mt-1.5 rounded-xl bg-[#0D2344] border border-white/15 p-2 shadow-xl space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuUnidadeAberto(false);
                      onVoltarOnboarding();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-[#00D2FF] hover:bg-white/10 transition text-left"
                  >
                    <PlusCircle className="w-4 h-4 shrink-0" strokeWidth={1.8} />
                    <span>Trocar Conta / Tela de Login</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Lista de navegação oficial */}
          <nav className="space-y-1 pt-1" aria-label="Navegação por módulos">
            {visibleMenu.map((item) => {
              const Icon = item.icon;
              const visibleSubs = item.subItems?.filter((s) =>
                s.donoOnly ? role === 'DONO' : true
              );
              const hasSubs = visibleSubs && visibleSubs.length > 0;
              const isSubActive = hasSubs && visibleSubs.some((s) => s.id === activeTab);
              const isDirectActive = item.tabId === activeTab;
              const isActive = isDirectActive || isSubActive;
              const isExpanded = expandedGroups[item.key] || isSubActive;

              return (
                <div key={item.key} className="relative group">
                  <button
                    type="button"
                    title={item.badge ? `${item.label} (${item.badge})` : item.label}
                    aria-label={item.badge ? `${item.label} (${item.badge})` : item.label}
                    onClick={() => {
                      if (hasSubs) {
                        if (isCollapsed && onToggleCollapsed) {
                          onToggleCollapsed();
                        }
                        toggleGroup(item.key);
                        if (!isSubActive && visibleSubs[0]) {
                          handleSelectTab(visibleSubs[0].id);
                        }
                      } else if (item.tabId) {
                        handleSelectTab(item.tabId);
                      }
                    }}
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                    } py-2.5 rounded-lg text-[13px] min-h-[42px] transition focus:outline-none focus:ring-2 focus:ring-[#00D2FF] ${
                      isActive
                        ? 'bg-[#0056B3] text-white font-semibold shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-white/5 font-normal'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-[18px] h-[18px] shrink-0 ${
                          isActive ? 'text-white' : 'text-slate-400'
                        }`}
                        strokeWidth={1.8}
                      />
                      {!isCollapsed && (
                        <span className="truncate leading-tight text-left">{item.label}</span>
                      )}
                    </div>

                    {!isCollapsed && item.badge && (
                      <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#00A2E8]/20 text-[#00D2FF] border border-[#00A2E8]/30 shrink-0">
                        {item.badge}
                      </span>
                    )}

                    {!isCollapsed && hasSubs && (
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ${
                          isExpanded ? 'rotate-180 text-white' : ''
                        }`}
                        strokeWidth={1.8}
                      />
                    )}
                  </button>

                  {/* Dica acessível ao passar o mouse ou focar quando recolhido (V-01) */}
                  {isCollapsed && (
                    <div
                      role="tooltip"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity fixed left-[76px] z-50 px-2.5 py-1.5 rounded-lg bg-[#0A1128] text-white text-xs font-semibold border border-white/15 shadow-lg whitespace-nowrap"
                    >
                      {item.label}
                      {item.badge ? ` · ${item.badge}` : ''}
                    </div>
                  )}

                  {/* Sub-itens expansíveis */}
                  {!isCollapsed && hasSubs && isExpanded && (
                    <div className="mt-1 ml-5 pl-2.5 border-l border-white/10 space-y-0.5">
                      {visibleSubs.map((sub) => {
                        const subActive = activeTab === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleSelectTab(sub.id)}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs min-h-[34px] flex items-center transition focus:outline-none focus:ring-2 focus:ring-[#00D2FF] ${
                              subActive
                                ? 'text-[#00D2FF] font-semibold bg-white/10'
                                : 'text-slate-400 hover:text-white hover:bg-white/5'
                            }`}
                          >
                            {sub.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* RODAPÉ DA SIDEBAR: PERFIL + PLANO */}
        <div className="p-3 pt-2 space-y-3 border-t border-white/10">
          <div
            className={`flex items-center ${
              isCollapsed ? 'flex-col gap-2 justify-center' : 'justify-between'
            } pt-1`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                title={
                  role === 'FOUNDER'
                    ? 'Founder (Administração)'
                    : role === 'DONO'
                    ? `${nomeUsuario} (Gestor)`
                    : 'Mariana Costa (Operadora)'
                }
                className={`w-9 h-9 rounded-full ${
                  role === 'FOUNDER' ? 'bg-[#6D28D9]' : 'bg-[#0056B3]'
                } text-white font-bold text-xs flex items-center justify-center shrink-0`}
              >
                {role === 'FOUNDER' ? 'FD' : role === 'DONO' ? iniciaisUsuario : 'OP'}
              </div>
              {!isCollapsed && (
                <div className="truncate">
                  <div className="text-xs font-bold text-white truncate">
                    {role === 'FOUNDER'
                      ? 'Administração Founder'
                      : role === 'DONO'
                      ? nomeUsuario
                      : 'Mariana Costa'}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {role === 'FOUNDER'
                      ? 'Acesso 2FA Verificado'
                      : role === 'DONO'
                      ? 'Gestor da Empresa'
                      : 'Operador de Caixa'}
                  </div>
                </div>
              )}
            </div>
            {onVoltarOnboarding && (
              <button
                type="button"
                onClick={onVoltarOnboarding}
                title="Sair para a tela de login"
                aria-label="Sair para a tela de login"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.8} />
              </button>
            )}
          </div>

          {!isCollapsed && role === 'DONO' && (
            <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1 border-t border-white/5">
              <span>
                Plano: <strong className="text-white font-semibold">Profissional</strong>
              </span>
              <button
                type="button"
                onClick={() => handleSelectTab('assinatura')}
                className="text-[#00A2E8] hover:underline font-medium"
              >
                Minha assinatura
              </button>
            </div>
          )}
        </div>
      </aside>
    );
  };

  return (
    <>
      <div className="hidden lg:block shrink-0">{renderSidebar(false)}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-[#0A1128]/60 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 flex">{renderSidebar(true)}</div>
        </div>
      )}
    </>
  );
}
