import React from 'react';
import { Shield, Users, Wifi, WifiOff } from 'lucide-react';
import { UserRole } from '@althus/shared';

interface HeaderProps {
  role: UserRole;
  onRoleChange: (newRole: UserRole) => void;
  isOnline: boolean;
  onToggleOnline: () => void;
  offlineCount: number;
}

export function Header({
  role,
  onRoleChange,
  isOnline,
  onToggleOnline,
  offlineCount,
}: HeaderProps) {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
      {/* Identidade */}
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-800 to-teal-600 flex items-center justify-center text-white font-black text-xl shadow-md shadow-emerald-900/10">
          A
        </div>
        <div>
          <h1 className="text-lg font-black tracking-tight text-slate-900 leading-none">
            ALTHUS <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full ml-1 border border-emerald-200">v1.1</span>
          </h1>
          <p className="text-[11px] text-slate-500 font-medium">DATALIS SOLUÇÕES · Comércio Varejista</p>
        </div>
      </div>

      {/* Controles de Status e Perfil */}
      <div className="flex items-center space-x-3">
        {/* Indicador e Alternador de Conexão Offline (F-27) */}
        <button
          onClick={onToggleOnline}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
            isOnline
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
              : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
          }`}
          title="Clique para simular modo Offline/Online"
        >
          {isOnline ? <Wifi className="w-3.5 h-3.5 text-emerald-600" /> : <WifiOff className="w-3.5 h-3.5 text-amber-600" />}
          <span>{isOnline ? 'Online (Nuvem)' : 'Modo Offline (Contingência)'}</span>
          {offlineCount > 0 && (
            <span className="ml-1 bg-amber-600 text-white rounded-full px-1.5 py-0.2 text-[10px]">
              {offlineCount}
            </span>
          )}
        </button>

        {/* Seletor de Perfil (F-02: Dono vs Operador) */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-medium">
          <button
            onClick={() => onRoleChange('DONO')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition ${
              role === 'DONO'
                ? 'bg-white text-slate-900 shadow-sm font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shield className="w-3.5 h-3.5 text-emerald-700" />
            <span>Dono</span>
          </button>
          <button
            onClick={() => onRoleChange('OPERADOR')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition ${
              role === 'OPERADOR'
                ? 'bg-white text-slate-900 shadow-sm font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-slate-600" />
            <span>Operador</span>
          </button>
        </div>
      </div>
    </header>
  );
}
