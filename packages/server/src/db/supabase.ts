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

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '')
  .trim()
  .replace(/^["']|["']$/g, '');
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '')
  .trim()
  .replace(/^["']|["']$/g, '');
const DATABASE_URL = (process.env.DATABASE_URL || '')
  .trim()
  .replace(/^["']|["']$/g, '');

/**
 * Cliente Supabase com privilégios administrativos (Service Role).
 * ATENÇÃO: Utilizar estritamente no backend. Nunca expor ao client.
 */
let supabaseAdminInstance: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (!supabaseAdminInstance) {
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
 * Verifica se a conexão PostgreSQL está configurada com credenciais reais
 */
export function isDatabaseConfigured(): boolean {
  return Boolean(
    DATABASE_URL &&
      !DATABASE_URL.includes('[SEU_PROJETO]') &&
      !DATABASE_URL.includes('[SEU_PROJETO_REF]') &&
      !DATABASE_URL.includes('[SUA_SENHA]')
  );
}

/**
 * Pool de Conexões PostgreSQL nativo (Transaction Mode via Supavisor porta 6543).
 * Máxima performance com controle rígido de timeouts, limites de conexões e prepare: false.
 */
let sqlPoolInstance: postgres.Sql | null = null;

export function getSqlPool(): postgres.Sql {
  if (!sqlPoolInstance) {
    const cleanUrl = (DATABASE_URL || 'postgres://localhost:5432/postgres')
      .replace('?pgbouncer=true', '')
      .replace('&pgbouncer=true', '');
    sqlPoolInstance = postgres(cleanUrl, {
      max: Number(process.env.DB_POOL_MAX) || 20, // Escalável com Supavisor Transaction Mode (:6543)
      idle_timeout: 20,
      max_lifetime: 60 * 30,
      connect_timeout: 10,
      prepare: false, // OBRIGATÓRIO para Supavisor Transaction Pooler (porta 6543)
      ssl: { rejectUnauthorized: false },
    });
  }
  return sqlPoolInstance;
}

/**
 * Executa uma operação transacional ACID com RLS forçado para o tenant da sessão (Regra 3).
 * Injeta a claim do tenant e do usuário no contexto local da transação SQL e reduz privilégios
 * para role NOBYPASSRLS (althus_app ou authenticated) para impor isolamento real na fonte.
 */
let cachedTenantRole: 'althus_app' | 'authenticated' | null | undefined = undefined;

async function resolveTenantRole(tx: any): Promise<'althus_app' | 'authenticated' | null> {
  if (cachedTenantRole !== undefined) return cachedTenantRole;
  try {
    const rows = await tx`
      SELECT rolname
      FROM pg_roles
      WHERE rolname IN ('althus_app', 'authenticated')
        AND rolbypassrls = FALSE
      ORDER BY CASE WHEN rolname = 'althus_app' THEN 1 ELSE 2 END
      LIMIT 1
    `;
    cachedTenantRole = rows.length > 0 ? (rows[0].rolname as 'althus_app' | 'authenticated') : null;
  } catch {
    cachedTenantRole = null;
  }
  return cachedTenantRole;
}

export async function withTenantContext<T>(
  empresaId: string,
  callback: (sql: postgres.Sql) => Promise<T>,
  usuarioId?: string,
  roleClaim?: string
): Promise<T> {
  if (!isDatabaseConfigured()) {
    throw new Error('DATABASE_URL não configurada com credenciais ativas do Supabase.');
  }
  const sql = getSqlPool();
  return sql.begin(async (tx) => {
    const tenantRole = await resolveTenantRole(tx);
    if (tenantRole === 'althus_app') {
      await tx`SET LOCAL ROLE althus_app`;
    } else if (tenantRole === 'authenticated') {
      await tx`SET LOCAL ROLE authenticated`;
    }

    // Configura o current_setting local à transação (is_local = true) para as políticas RLS no Postgres
    await tx`SELECT set_config('app.current_empresa_id', ${empresaId}, true)`;
    if (usuarioId) {
      await tx`SELECT set_config('app.current_user_id', ${usuarioId}, true)`;
    }
    if (roleClaim) {
      await tx`SELECT set_config('request.jwt.claim.role', ${roleClaim}, true)`;
    }
    return callback(tx as unknown as postgres.Sql);
  }) as Promise<T>;
}

/**
 * Executa operação administrativa controlada em transação ACID (ex: login pré-tenant,
 * cadastro atômico de nova empresa + trial, webhook Stripe e painel global Founder).
 */
export async function withSystemContext<T>(
  callback: (sql: postgres.Sql) => Promise<T>,
  options?: { roleClaim?: string }
): Promise<T> {
  if (!isDatabaseConfigured()) {
    throw new Error('DATABASE_URL não configurada com credenciais ativas do Supabase.');
  }
  const sql = getSqlPool();
  return sql.begin(async (tx) => {
    if (options?.roleClaim) {
      await tx`SELECT set_config('request.jwt.claim.role', ${options.roleClaim}, true)`;
    }
    return callback(tx as unknown as postgres.Sql);
  }) as Promise<T>;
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
