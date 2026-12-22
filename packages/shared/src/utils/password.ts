/**
 * ALTHUS by DATALIS — Validação de Senha Forte (Compartilhada Frontend + Backend)
 *
 * Política de segurança:
 * - Mínimo de 8 caracteres
 * - Pelo menos 1 letra maiúscula (A-Z)
 * - Pelo menos 1 letra minúscula (a-z)
 * - Pelo menos 1 número (0-9)
 * - Pelo menos 1 caractere especial (!@#$%&* etc.)
 */

export interface RequisitosSenhaForte {
  minLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
}

export interface AvaliacaoSenhaForte {
  valida: boolean;
  pontuacao: number; // 0 a 5
  nivel: 'FRACA' | 'MEDIA' | 'FORTE';
  requisitos: RequisitosSenhaForte;
  erros: string[];
}

export function avaliarSenhaForte(senha: string): AvaliacaoSenhaForte {
  const valor = typeof senha === 'string' ? senha : '';

  const requisitos: RequisitosSenhaForte = {
    minLength: valor.length >= 8,
    hasUppercase: /[A-Z]/.test(valor),
    hasLowercase: /[a-z]/.test(valor),
    hasNumber: /[0-9]/.test(valor),
    hasSpecial: /[^A-Za-z0-9\s]/.test(valor),
  };

  const erros: string[] = [];
  if (!requisitos.minLength) erros.push('mínimo de 8 caracteres');
  if (!requisitos.hasUppercase) erros.push('ao menos 1 letra maiúscula');
  if (!requisitos.hasLowercase) erros.push('ao menos 1 letra minúscula');
  if (!requisitos.hasNumber) erros.push('ao menos 1 número');
  if (!requisitos.hasSpecial) erros.push('ao menos 1 caractere especial (ex.: !@#$%*)');

  const pontuacao = Object.values(requisitos).filter(Boolean).length;
  const valida = erros.length === 0;
  const nivel: 'FRACA' | 'MEDIA' | 'FORTE' = valida
    ? 'FORTE'
    : pontuacao >= 3
    ? 'MEDIA'
    : 'FRACA';

  return { valida, pontuacao, nivel, requisitos, erros };
}

export function mensagemErroSenhaForte(senha: string): string | null {
  const aval = avaliarSenhaForte(senha);
  if (aval.valida) return null;
  return `A senha deve conter: ${aval.erros.join(', ')}.`;
}
