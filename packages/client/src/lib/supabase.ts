/// <reference types="vite/client" />
/**
 * ALTHUS by DATALIS — Cliente Supabase Frontend
 *
 * Conformidade com a regra seguranca-e-privacidade-de-dados-do-usuario:
 * - Utiliza estritamente a chave pública anon (VITE_SUPABASE_ANON_KEY)
 * - Armazenamento em memória (in-memory storage) para nunca expor sessões ou dados
 *   financeiros em localStorage/sessionStorage sem criptografia
 * - Sem console.log / console.warn de dados de sessão em produção
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || import.meta.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  '';

const inMemoryStorage = new Map<string, string>();

const memoryStorageAdapter = {
  getItem: (key: string): string | null => inMemoryStorage.get(key) ?? null,
  setItem: (key: string, value: string): void => {
    inMemoryStorage.set(key, value);
  },
  removeItem: (key: string): void => {
    inMemoryStorage.delete(key);
  },
};

let supabaseClientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!supabaseClientInstance) {
    supabaseClientInstance = createClient(
      SUPABASE_URL || 'https://placeholder.supabase.co',
      SUPABASE_ANON_KEY || 'placeholder-anon-key',
      {
        auth: {
          persistSession: true,
          storage: memoryStorageAdapter,
          autoRefreshToken: true,
          detectSessionInUrl: false,
        },
      }
    );
  }

  return supabaseClientInstance;
}
