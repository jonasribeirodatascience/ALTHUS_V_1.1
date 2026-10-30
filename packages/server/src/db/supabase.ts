/**
 * ALTHUS by DATALIS — Camada de Conexão com Supabase & PostgreSQL
 * 
 * Implementa as diretrizes da skill supabase-postgres-best-practices:
 * - Connection Pooling via Supavisor (Porta 6543, Transaction Mode) para evitar Connection Exhaustion
 * - Cliente Supabase com Service Role Key para operações administrativas seguras
 * - RLS Context Injection para isolamento multi-tenant estrito
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import postgres from 'postgres';
import dotenv from 'dotenv';

dotenv.config({ path: '../../.env' });
dotenv.config();

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const DATABASE_URL = process.env.DATABASE_URL || '';

/**
 * Cliente Supabase com privilégios administrativos (Service Role).
 * ATENÇÃO: Utilizar estritamente no backend. Nunca expor ao client.
 */
let supabaseAdminInstance: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (!supabaseAdminInstance) {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || SUPABASE_URL.includes('[SEU_PROJETO_REF]')) {
      console.warn(
        '[Althus Supabase] Credenciais reais ainda não preenchidas no .env. Inicializando cliente em modo stand-by.'
      );
    }
    supabaseAdminInstance = createClient(
      SUPABASE_URL || 'https://placeholder.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY || 'placeholder-service-role-key',
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );
  }
  return supabaseAdminInstance;
}

/**
 * Pool de Conexões PostgreSQL nativo (Transaction Mode via Supavisor porta 6543).
 * Máxima performance com controle rígido de timeouts e limites de conexões.
 */
let sqlPoolInstance: postgres.Sql | null = null;

export function getSqlPool(): postgres.Sql {
  if (!sqlPoolInstance) {
    if (!DATABASE_URL || DATABASE_URL.includes('[SEU_PROJETO_REF]')) {
      console.warn(
        '[Althus Supabase Pooler] DATABASE_URL não configurada no .env. Usando mock temporário.'
      );
    }
    sqlPoolInstance = postgres(DATABASE_URL || 'postgres://localhost:5432/postgres', {
      max: 10, // Adequado para planos Supabase Free/Pro com Transaction Pooler
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: process.env.NODE_ENV === 'production' ? 'require' : { rejectUnauthorized: false },
    });
  }
  return sqlPoolInstance;
}

/**
 * Executa uma operação com RLS forçado para o tenant da sessão.
 * Regra security- da skill: injeta a claim do tenant no contexto de sessão da conexão.
 */
export async function withTenantContext<T>(
  empresaId: string,
  callback: (sql: postgres.Sql) => Promise<T>
): Promise<T> {
  const sql = getSqlPool();
  return sql.begin(async (tx) => {
    // Configura o current_setting para as políticas RLS no Postgres
    await tx`SELECT set_config('app.current_empresa_id', ${empresaId}, true)`;
    return callback(tx as unknown as postgres.Sql);
  });
}

/**
 * Health check de conectividade com o Supabase
 */
export async function testSupabaseConnection(): Promise<{ ok: boolean; message: string }> {
  try {
    const sql = getSqlPool();
    const result = await sql`SELECT NOW() as server_time, current_database() as db_name`;
    return {
      ok: true,
      message: `Conectado ao Supabase PostgreSQL (${result[0]?.db_name}) às ${result[0]?.server_time}`,
    };
  } catch (err: any) {
    return {
      ok: false,
      message: `Falha de conexão com o Supabase: ${err.message}`,
    };
  }
}
