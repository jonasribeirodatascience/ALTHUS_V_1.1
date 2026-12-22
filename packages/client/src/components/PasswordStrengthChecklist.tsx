import React from 'react';
import { Check, Circle } from 'lucide-react';
import { avaliarSenhaForte } from '@althus/shared';

export interface PasswordStrengthChecklistProps {
  senha: string;
}

export const PasswordStrengthChecklist: React.FC<PasswordStrengthChecklistProps> = ({ senha }) => {
  const aval = avaliarSenhaForte(senha);
  const temTexto = senha.length > 0;

  const itens = [
    { ok: aval.requisitos.minLength, label: 'Mínimo de 8 caracteres' },
    { ok: aval.requisitos.hasUppercase, label: 'Letra maiúscula (A-Z)' },
    { ok: aval.requisitos.hasLowercase, label: 'Letra minúscula (a-z)' },
    { ok: aval.requisitos.hasNumber, label: 'Número (0-9)' },
    { ok: aval.requisitos.hasSpecial, label: 'Caractere especial (!@#$%*)' },
  ];

  const corBarra = !temTexto
    ? 'bg-[#E2E8F0]'
    : aval.nivel === 'FORTE'
    ? 'bg-[#10B981]'
    : aval.nivel === 'MEDIA'
    ? 'bg-[#F59E0B]'
    : 'bg-[#EF4444]';

  const rotuloNivel = !temTexto
    ? 'Requisitos de senha forte'
    : aval.nivel === 'FORTE'
    ? 'Senha forte'
    : aval.nivel === 'MEDIA'
    ? 'Senha média — falta pouco'
    : 'Senha fraca';

  const corTextoNivel = !temTexto
    ? 'text-[#64748B]'
    : aval.nivel === 'FORTE'
    ? 'text-[#047857]'
    : aval.nivel === 'MEDIA'
    ? 'text-[#B45309]'
    : 'text-[#B91C1C]';

  return (
    <div className="mt-2 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
      <div className="flex items-center justify-between text-[11px] font-bold">
        <span className={corTextoNivel}>{rotuloNivel}</span>
        {temTexto && (
          <span className="text-[#64748B] tabular-nums">{aval.pontuacao}/5</span>
        )}
      </div>

      <div className="w-full h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${corBarra}`}
          style={{ width: `${temTexto ? Math.max(12, (aval.pontuacao / 5) * 100) : 0}%` }}
        />
      </div>

      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px]">
        {itens.map((item) => (
          <li
            key={item.label}
            className={`flex items-center gap-1.5 ${
              item.ok ? 'text-[#047857] font-semibold' : 'text-[#64748B]'
            }`}
          >
            {item.ok ? (
              <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" strokeWidth={2.5} />
            ) : (
              <Circle className="w-3 h-3 text-[#CBD5E1] shrink-0" strokeWidth={2} />
            )}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
