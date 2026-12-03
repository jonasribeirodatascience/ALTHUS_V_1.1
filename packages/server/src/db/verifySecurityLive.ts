/**
 * Verificacao ao vivo de seguranca na fonte (PostgreSQL / Supabase)
 * Executada integralmente dentro de uma transacao com ROLLBACK (zero residuo no banco).
 */

import path from 'node:path';
import dotenv from 'dotenv';
import postgres from 'postgres';

const ROOT = 'c:\\DATALIS_SOLUCOES\\ALTHUS_V_1.1';
dotenv.config({ path: path.join(ROOT, '.env') });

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

const checks: Array<{ nome: string; ok: boolean; detalhe?: string }> = [];
function logAudit(msg: string) {
  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line no-console
    console.log(msg);
  }
}
function assertCheck(nome: string, ok: boolean, detalhe?: string) {
  checks.push({ nome, ok, detalhe });
  logAudit(`${ok ? '✅' : '❌'} [DB-LIVE] ${nome}${detalhe ? ` — ${detalhe}` : ''}`);
}

const ROLLBACK_SENTINEL = 'ROLLBACK_INTENCIONAL_TESTE_SEGURO';

async function run() {
  try {
    // 1. Verificar relrowsecurity e relforcerowsecurity em pg_class (100% das tabelas)
    const rlsMeta = await sql`
      SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind = 'r'
      ORDER BY c.relname
    `;
    const semRls = rlsMeta.filter((r: any) => !r.relrowsecurity || !r.relforcerowsecurity);
    assertCheck(
      `100% das ${rlsMeta.length} tabelas publicas no Supabase possuem ENABLE + FORCE RLS`,
      semRls.length === 0 && rlsMeta.length >= 26,
      semRls.length ? `faltando: ${semRls.map((r: any) => r.relname).join(',')}` : `${rlsMeta.length}/${rlsMeta.length} protegidas`
    );

    // 2. Testes transacionais com ROLLBACK garantido
    try {
      await sql.begin(async (tx) => {
        const empA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
        const empB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

        await tx`SELECT set_config('app.current_empresa_id', ${empA}, true)`;

        // Cria empresa ficticia A dentro da transacao (sera revertida no ROLLBACK)
        await tx`
          INSERT INTO empresas (id, nome_fantasia, documento_encrypted, documento_blind_index, estado, tipo_negocio)
          VALUES (${empA}, 'Empresa Teste A (Rollback)', 'enc_ficticio_a', 'blind_ficticio_rollback_a', 'MS', 'Varejo')
        `;

        // Teste CHECK (valor_mensal >= 0) -> deve falhar
        let bloqueouValorNegativo = false;
        try {
          await tx`SAVEPOINT sp_neg`;
          await tx`
            INSERT INTO assinaturas (empresa_id, plano, status, valor_mensal, metodo_pagamento)
            VALUES (${empA}, 'PROFISSIONAL', 'ATIVA', -50.00, 'PIX')
          `;
        } catch (err: any) {
          bloqueouValorNegativo = String(err.message || '').includes('valor_mensal') || err.code === '23514';
          await tx`ROLLBACK TO SAVEPOINT sp_neg`;
        }
        assertCheck(
          'CHECK (valor_mensal >= 0) bloqueia valor negativo na tabela assinaturas',
          bloqueouValorNegativo
        );

        // Insere assinatura em TRIAL com periodicidade ANUAL e fatura validas para empresa A
        await tx`
          INSERT INTO assinaturas (empresa_id, plano, periodicidade, status, valor_mensal, valor_cobranca, metodo_pagamento, trial_inicio, trial_fim, trial_utilizado)
          VALUES (${empA}, 'ENTERPRISE', 'ANUAL', 'TRIAL', 0.00, 0.00, 'TRIAL_GRATIS', NOW(), NOW() + INTERVAL '30 days', TRUE)
        `;
        await tx`
          INSERT INTO trial_claims (documento_blind_index, empresa_id)
          VALUES ('blind_ficticio_rollback_a', ${empA})
        `;

        // Teste Anti-Abuso de Trial: impedir 2º claim para o mesmo blind_index
        let bloqueouTrialDuplicado = false;
        try {
          await tx`SAVEPOINT sp_trial_dup`;
          await tx`
            INSERT INTO trial_claims (documento_blind_index, empresa_id)
            VALUES ('blind_ficticio_rollback_a', ${empA})
          `;
        } catch (err: any) {
          bloqueouTrialDuplicado = err.code === '23505';
          await tx`ROLLBACK TO SAVEPOINT sp_trial_dup`;
        }
        assertCheck(
          'PK em trial_claims bloqueia segundo trial gratuito para o mesmo CPF/CNPJ (blind_index)',
          bloqueouTrialDuplicado
        );

        await tx`
          INSERT INTO faturas_assinatura (empresa_id, competencia, valor, vencimento, status, metodo_pagamento, stripe_invoice_id)
          VALUES (${empA}, '2026-12', 197.00, '2026-12-10', 'PAGA', 'PIX', 'in_rollback_test_001')
        `;

        // Teste Regra 1: trigger fn_prevent_physical_delete() em assinaturas
        let bloqueouDeleteAssin = false;
        try {
          await tx`SAVEPOINT sp_del_sub`;
          await tx`DELETE FROM assinaturas WHERE empresa_id = ${empA}`;
        } catch (err: any) {
          bloqueouDeleteAssin = String(err.message || '').includes('Exclusão física proibida');
          await tx`ROLLBACK TO SAVEPOINT sp_del_sub`;
        }
        assertCheck(
          'Trigger fn_prevent_physical_delete() bloqueia DELETE fisico em assinaturas (Regra 1)',
          bloqueouDeleteAssin
        );

        // Teste Regra 1: trigger fn_prevent_physical_delete() em faturas_assinatura
        let bloqueouDeleteFatura = false;
        try {
          await tx`SAVEPOINT sp_del_fat`;
          await tx`DELETE FROM faturas_assinatura WHERE empresa_id = ${empA}`;
        } catch (err: any) {
          bloqueouDeleteFatura = String(err.message || '').includes('Exclusão física proibida');
          await tx`ROLLBACK TO SAVEPOINT sp_del_fat`;
        }
        assertCheck(
          'Trigger fn_prevent_physical_delete() bloqueia DELETE fisico em faturas_assinatura (Regra 1)',
          bloqueouDeleteFatura
        );

        // Teste Regra 3: RLS multi-tenant real usando role non-bypassrls ('authenticated')
        await tx`GRANT SELECT ON assinaturas, faturas_assinatura TO authenticated`;
        await tx`SET LOCAL ROLE authenticated`;

        // Contexto Tenant A -> enxerga 1 assinatura e 1 fatura
        await tx`SELECT set_config('app.current_empresa_id', ${empA}, true)`;
        const visA = await tx`SELECT id FROM assinaturas`;
        const fatA = await tx`SELECT id FROM faturas_assinatura`;

        // Contexto Tenant B -> deve enxergar 0 assinaturas e 0 faturas de A
        await tx`SELECT set_config('app.current_empresa_id', ${empB}, true)`;
        const visB = await tx`SELECT id FROM assinaturas`;
        const fatB = await tx`SELECT id FROM faturas_assinatura`;

        assertCheck(
          'RLS multi-tenant (role authenticated): Tenant A ve seus registros e Tenant B ve 0 registros de A (Regra 3)',
          visA.length === 1 && fatA.length === 1 && visB.length === 0 && fatB.length === 0,
          `TenantA(sub=${visA.length},fat=${fatA.length}) | TenantB(sub=${visB.length},fat=${fatB.length})`
        );

        // Forca ROLLBACK completo para nao deixar nenhum dado ficticio no banco
        throw new Error(ROLLBACK_SENTINEL);
      });
    } catch (err: any) {
      if (err.message !== ROLLBACK_SENTINEL) {
        throw err;
      }
    }

    const okCount = checks.filter((c) => c.ok).length;
    logAudit(`\n======================================================`);
    logAudit(`DB-LIVE SECURITY: ${okCount}/${checks.length} VERIFICACOES APROVADAS (ROLLBACK CONCLUIDO)`);
    logAudit(`======================================================\n`);
    if (okCount < checks.length) process.exitCode = 1;
  } finally {
    await sql.end();
  }
}

run().catch((err) => {
  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line no-console
    console.error('Erro na verificacao DB-LIVE:', err.message);
  }
  process.exit(1);
});
