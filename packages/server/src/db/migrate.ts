/**
 * ALTHUS by DATALIS — Executor Seguro de Schema DDL e Diagnóstico Supabase
 * Executa a criação idempotente das tabelas, índices, funções, RLS e triggers no Supabase.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import postgres from 'postgres';
import { testSupabaseConnection, getSqlPool } from './supabase.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

async function runMigrationAndVerify() {
  const directUrl = (process.env.DIRECT_URL || process.env.DATABASE_URL || '')
    .replace('?pgbouncer=true', '')
    .replace('&pgbouncer=true', '');

  const sql = postgres(directUrl, {
    max: 1,
    connect_timeout: 15,
    prepare: false,
    onnotice: () => {},
    ssl: { rejectUnauthorized: false },
  });

  try {
    const schemaPath = path.resolve(__dirname, '../../sql/schema.sql');
    const ddl = fs.readFileSync(schemaPath, 'utf-8');

    await sql.unsafe(ddl);

    const tables = await sql`
      SELECT tablename, rowsecurity
      FROM pg_tables
      WHERE schemaname = 'public'
      ORDER BY tablename ASC
    `;

    const health = await testSupabaseConnection();

    // eslint-disable-next-line no-console
    console.log(JSON.stringify({
      migration: 'SUCCESS',
      health,
      totalTables: tables.length,
      tables,
    }, null, 2));
  } finally {
    await sql.end();
    const pool = getSqlPool();
    await pool.end();
  }
}

runMigrationAndVerify().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Migration Error:', err.message);
  process.exit(1);
});
