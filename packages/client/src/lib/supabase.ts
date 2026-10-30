/**
 * ALTHUS by DATALIS — Cliente Supabase Frontend
 * 
 * Utiliza estritamente a chave pública anon (VITE_SUPABASE_ANON_KEY).
 * Usado para autenticação de clientes, canais Realtime de estoque e sincronização offline/online.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || import.meta.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  '';

let supabaseClientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!supabaseClientInstance) {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_URL.includes('[SEU_PROJETO_REF]')) {
      console.warn(
        '[Althus Client] Variáveis VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY ainda não preenchidas no .env. Inicializando cliente em modo stand-by.'
      );
    }

    supabaseClientInstance = createClient(
      SUPABASE_URL || 'https://placeholder.supabase.co',
      SUPABASE_ANON_KEY || 'placeholder-anon-key',
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      }
    );
  }

  return supabaseClientInstance;
}
