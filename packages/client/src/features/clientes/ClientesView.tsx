import React from 'react';
import { Users } from 'lucide-react';

export const ClientesView: React.FC = () => {
  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm max-w-xl mx-auto text-center space-y-3">
      <Users className="w-10 h-10 text-emerald-700 mx-auto" />
      <h3 className="font-bold text-slate-900 text-lg">Gestão de Clientes e LGPD (F-11)</h3>
      <p className="text-xs text-slate-500">
        Documentos encriptados com índice cego HMAC-SHA-256 e anonimização de titulares em 1 clique em conformidade com a LGPD.
      </p>
    </div>
  );
};
