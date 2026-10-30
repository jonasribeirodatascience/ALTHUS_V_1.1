import React from 'react';
import {
  TrendingUp,
  ShoppingCart,
  Package,
  Receipt,
  RotateCcw,
  CreditCard,
  FileCode,
  DollarSign,
  Calculator,
  FileText,
  FileSpreadsheet,
  Users,
} from 'lucide-react';
import { UserRole } from '@althus/shared';

export type TabId =
  | 'dashboard'
  | 'pdv'
  | 'produtos'
  | 'dadosEmissao'
  | 'devolucoes'
  | 'caixa'
  | 'importacao'
  | 'despesas'
  | 'precificacao'
  | 'nfe'
  | 'contasReceber'
  | 'clientes';

interface NavItem {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  donoOnly?: boolean;
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Painel & DRE', icon: TrendingUp, donoOnly: true },
  { id: 'pdv', label: 'PDV (Caixa)', icon: ShoppingCart },
  { id: 'produtos', label: 'Produtos', icon: Package },
  { id: 'caixa', label: 'Fechamento Caixa', icon: Receipt },
  { id: 'devolucoes', label: 'Trocas & Devoluções', icon: RotateCcw },
  { id: 'contasReceber', label: 'Fiado & Receber', icon: CreditCard, donoOnly: true },
  { id: 'nfe', label: 'Entrada NF-e XML', icon: FileCode, donoOnly: true },
  { id: 'despesas', label: 'Despesas', icon: DollarSign, donoOnly: true },
  { id: 'precificacao', label: 'Precificação', icon: Calculator, donoOnly: true },
  { id: 'dadosEmissao', label: 'Dados p/ Emissão', icon: FileText, donoOnly: true },
  { id: 'importacao', label: 'Importar Vendas', icon: FileSpreadsheet, donoOnly: true },
  { id: 'clientes', label: 'Clientes & LGPD', icon: Users, donoOnly: true },
];

interface NavigationProps {
  role: UserRole;
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
}

export function Navigation({ role, activeTab, onTabChange }: NavigationProps) {
  const visibleItems = navItems.filter((item) => (item.donoOnly ? role === 'DONO' : true));

  return (
    <nav className="bg-white border-b border-slate-200 px-6 overflow-x-auto shadow-sm">
      <div className="flex space-x-1 min-w-max py-2">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                isActive
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/80 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-700' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
