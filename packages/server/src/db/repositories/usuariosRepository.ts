/**
 * ALTHUS by DATALIS — Repositório de Usuários, Operadores e Tokens de Autenticação (PostgreSQL/Supabase)
 *
 * Conformidade:
 * - Regra 1: Soft Delete universal (nenhum DELETE físico)
 * - Regra 3: Bloqueio por tentativas falhas persistido no banco + RLS na fonte + histórico append-only
 */

import { AcessoOperadorDTO, UserRole, UsuarioDTO } from '@althus/shared';
import { generateSecureToken, hashPassword, sha256Hex } from '../../security/crypto.js';
import { withSystemContext, withTenantContext } from '../supabase.js';

export interface UsuarioAuthRecord extends UsuarioDTO {
  senhaHash: string;
  tentativasFalhasLogin: number;
  bloqueadoAte?: string;
}

function mapUsuarioRow(row: any): UsuarioDTO {
  return {
    id: row.id,
    empresaId: row.empresa_id,
    nome: row.nome,
    email: row.email,
    username: row.username || undefined,
    role: row.role as UserRole,
    ativo: Boolean(row.ativo),
    emailConfirmado: Boolean(row.email_confirmado),
    senhaTemporaria: Boolean(row.senha_temporaria),
    ultimoAcesso: row.ultimo_acesso ? new Date(row.ultimo_acesso).toISOString() : undefined,
    preferenciasUi: row.preferencias_ui || { sidebarCollapsed: false },
    mfaEnabled: Boolean(row.mfa_enabled),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export class UsuariosRepository {
  /**
   * Busca usuário para autenticação (pré-tenant, controlado)
   */
  static async buscarParaLogin(params: {
    empresaId?: string;
    email?: string;
    username?: string;
    roleEsperado?: UserRole;
  }): Promise<UsuarioAuthRecord | null> {
    return withSystemContext(async (sql) => {
      let rows: any[] = [];

      if (params.email) {
        const emailLower = params.email.trim().toLowerCase();
        rows = params.empresaId
          ? await sql`
              SELECT * FROM usuarios
              WHERE empresa_id = ${params.empresaId}
                AND LOWER(email) = ${emailLower}
                AND is_deleted = FALSE
              LIMIT 1
            `
          : await sql`
              SELECT * FROM usuarios
              WHERE LOWER(email) = ${emailLower}
                AND is_deleted = FALSE
              LIMIT 1
            `;
      } else if (params.username && params.empresaId) {
        const userLower = params.username.trim().toLowerCase();
        rows = await sql`
          SELECT * FROM usuarios
          WHERE empresa_id = ${params.empresaId}
            AND (LOWER(username) = ${userLower} OR LOWER(email) = ${userLower})
            AND is_deleted = FALSE
          LIMIT 1
        `;
      }

      if (rows.length === 0) return null;
      const row = rows[0];
      if (params.roleEsperado && row.role !== params.roleEsperado && row.role !== 'FOUNDER') {
        return null;
      }

      return {
        ...mapUsuarioRow(row),
        senhaHash: row.senha_hash,
        tentativasFalhasLogin: Number(row.tentativas_falhas_login ?? 0),
        bloqueadoAte: row.bloqueado_ate ? new Date(row.bloqueado_ate).toISOString() : undefined,
      };
    });
  }

  /**
   * Busca usuário por e-mail (para recuperação de senha / reenvio de confirmação)
   */
  static async buscarPorEmail(email: string): Promise<UsuarioDTO | null> {
    const emailLower = email.trim().toLowerCase();
    return withSystemContext(async (sql) => {
      const rows = await sql`
        SELECT * FROM usuarios
        WHERE LOWER(email) = ${emailLower}
          AND is_deleted = FALSE
          AND ativo = TRUE
        LIMIT 1
      `;
      return rows.length > 0 ? mapUsuarioRow(rows[0]) : null;
    });
  }

  /**
   * Registra falha de login e aplica bloqueio temporário de 2 minutos após 5 falhas consecutivas
   */
  static async registrarTentativaFalha(
    empresaId: string,
    usuarioId: string,
    ipHash?: string,
    userAgent?: string
  ): Promise<{ bloqueadoAte?: Date; tentativas: number }> {
    return withTenantContext(empresaId, async (sql) => {
      const [row] = await sql`
        UPDATE usuarios
        SET
          tentativas_falhas_login = tentativas_falhas_login + 1,
          bloqueado_ate = CASE
            WHEN tentativas_falhas_login + 1 >= 5 THEN NOW() + INTERVAL '2 minutes'
            ELSE bloqueado_ate
          END,
          updated_at = NOW()
        WHERE id = ${usuarioId}
          AND empresa_id = ${empresaId}
          AND is_deleted = FALSE
        RETURNING tentativas_falhas_login, bloqueado_ate
      `;

      const tentativas = Number(row?.tentativas_falhas_login ?? 1);
      const bloqueado = tentativas >= 5;

      await sql`
        INSERT INTO acessos_operador_historico (empresa_id, usuario_id, evento, ip_hash, user_agent)
        VALUES (
          ${empresaId},
          ${usuarioId},
          ${bloqueado ? 'BLOQUEIO_TEMPORARIO' : 'LOGIN_FALHA'},
          ${ipHash || null},
          ${userAgent ? userAgent.slice(0, 250) : null}
        )
      `;

      return {
        tentativas,
        bloqueadoAte: row?.bloqueado_ate ? new Date(row.bloqueado_ate) : undefined,
      };
    });
  }

  /**
   * Registra login bem-sucedido, zera tentativas falhas e grava auditoria append-only
   */
  static async registrarLoginSucesso(
    empresaId: string,
    usuarioId: string,
    ipHash?: string,
    userAgent?: string
  ): Promise<void> {
    await withTenantContext(empresaId, async (sql) => {
      await sql`
        UPDATE usuarios
        SET
          tentativas_falhas_login = 0,
          bloqueado_ate = NULL,
          ultimo_acesso = NOW(),
          updated_at = NOW()
        WHERE id = ${usuarioId}
          AND empresa_id = ${empresaId}
          AND is_deleted = FALSE
      `;

      await sql`
        INSERT INTO acessos_operador_historico (empresa_id, usuario_id, evento, ip_hash, user_agent)
        VALUES (
          ${empresaId},
          ${usuarioId},
          'LOGIN_SUCESSO',
          ${ipHash || null},
          ${userAgent ? userAgent.slice(0, 250) : null}
        )
      `;
    });
  }

  /**
   * Obtém usuário autenticado com hash (quando necessário para salvaguarda destrutiva)
   */
  static async obterPorIdComHash(
    empresaId: string,
    usuarioId: string
  ): Promise<UsuarioAuthRecord | null> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        SELECT * FROM usuarios
        WHERE id = ${usuarioId}
          AND empresa_id = ${empresaId}
          AND is_deleted = FALSE
        LIMIT 1
      `;
      if (rows.length === 0) return null;
      const row = rows[0];
      return {
        ...mapUsuarioRow(row),
        senhaHash: row.senha_hash,
        tentativasFalhasLogin: Number(row.tentativas_falhas_login ?? 0),
        bloqueadoAte: row.bloqueado_ate ? new Date(row.bloqueado_ate).toISOString() : undefined,
      };
    });
  }

  /**
   * Lista operadores da empresa com histórico recente de acessos (respeitando RLS)
   */
  static async listarOperadores(
    empresaId: string
  ): Promise<
    Array<{
      id: string;
      nome: string;
      username: string;
      ativo: boolean;
      ultimoAcesso?: string;
      historicoAcessos: AcessoOperadorDTO[];
    }>
  > {
    return withTenantContext(empresaId, async (sql) => {
      const ops = await sql`
        SELECT id, nome, username, email, ativo, ultimo_acesso
        FROM usuarios
        WHERE empresa_id = ${empresaId}
          AND role = 'OPERADOR'
          AND is_deleted = FALSE
        ORDER BY created_at DESC
      `;

      const acessos = await sql`
        SELECT id, empresa_id, usuario_id, evento, created_at
        FROM acessos_operador_historico
        WHERE empresa_id = ${empresaId}
        ORDER BY created_at DESC
        LIMIT 100
      `;

      const porUsuario = new Map<string, AcessoOperadorDTO[]>();
      for (const a of acessos) {
        const list = porUsuario.get(a.usuario_id) || [];
        if (list.length < 10) {
          list.push({
            id: a.id,
            empresaId: a.empresa_id,
            usuarioId: a.usuario_id,
            evento: a.evento,
            dataHora: new Date(a.created_at).toISOString(),
          });
          porUsuario.set(a.usuario_id, list);
        }
      }

      return ops.map((op: any) => ({
        id: op.id,
        nome: op.nome,
        username: op.username || String(op.email).split('@')[0],
        ativo: Boolean(op.ativo),
        ultimoAcesso: op.ultimo_acesso ? new Date(op.ultimo_acesso).toISOString() : undefined,
        historicoAcessos: porUsuario.get(op.id) || [],
      }));
    });
  }

  /**
   * Conta operadores ativos da empresa (para validação do limite por plano pós-trial)
   */
  static async contarOperadoresAtivos(empresaId: string): Promise<number> {
    return withTenantContext(empresaId, async (sql) => {
      const [row] = await sql`
        SELECT COUNT(*)::int AS total
        FROM usuarios
        WHERE empresa_id = ${empresaId}
          AND role = 'OPERADOR'
          AND ativo = TRUE
          AND is_deleted = FALSE
      `;
      return Number(row?.total ?? 0);
    });
  }

  /**
   * Cria novo operador de caixa (apenas DONO)
   */
  static async criarOperador(
    empresaId: string,
    dados: { nome: string; username: string; senha: string }
  ): Promise<{ id: string; nome: string; username: string; ativo: boolean }> {
    const cleanUser = dados.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (cleanUser.length < 3) {
      throw new Error('Usuário do operador deve ter ao menos 3 caracteres.');
    }
    const senhaHash = await hashPassword(dados.senha);
    const emailSintetico = `${cleanUser}.${empresaId.slice(0, 8)}@operador.althus.local`;

    return withTenantContext(empresaId, async (sql) => {
      const [row] = await sql`
        INSERT INTO usuarios (
          empresa_id,
          nome,
          email,
          username,
          senha_hash,
          role,
          ativo,
          email_confirmado,
          senha_temporaria
        ) VALUES (
          ${empresaId},
          ${dados.nome.trim()},
          ${emailSintetico},
          ${cleanUser},
          ${senhaHash},
          'OPERADOR',
          TRUE,
          TRUE,
          TRUE
        )
        RETURNING id, nome, username, ativo
      `;
      return {
        id: row.id,
        nome: row.nome,
        username: row.username,
        ativo: Boolean(row.ativo),
      };
    });
  }

  /**
   * Atualiza status ou redefine senha do operador (Soft Delete / ativar / inativar)
   */
  static async atualizarOperador(
    empresaId: string,
    operadorId: string,
    dados: { nome?: string; ativo?: boolean; novaSenha?: string }
  ): Promise<{ id: string; nome: string; username: string; ativo: boolean }> {
    const senhaHash = dados.novaSenha ? await hashPassword(dados.novaSenha) : null;

    return withTenantContext(empresaId, async (sql) => {
      const [row] = await sql`
        UPDATE usuarios
        SET
          nome = COALESCE(${dados.nome ? dados.nome.trim() : null}, nome),
          ativo = COALESCE(${dados.ativo ?? null}, ativo),
          senha_hash = COALESCE(${senhaHash}, senha_hash),
          senha_temporaria = CASE WHEN ${Boolean(senhaHash)} THEN TRUE ELSE senha_temporaria END,
          updated_at = NOW()
        WHERE id = ${operadorId}
          AND empresa_id = ${empresaId}
          AND role = 'OPERADOR'
          AND is_deleted = FALSE
        RETURNING id, nome, username, ativo
      `;
      if (!row) {
        throw new Error('Operador não encontrado.');
      }

      if (senhaHash) {
        await sql`
          INSERT INTO acessos_operador_historico (empresa_id, usuario_id, evento)
          VALUES (${empresaId}, ${operadorId}, 'SENHA_REDEFINIDA')
        `;
      }

      return {
        id: row.id,
        nome: row.nome,
        username: row.username,
        ativo: Boolean(row.ativo),
      };
    });
  }

  /**
   * Soft Delete de operador preservando 100% do histórico de vendas (Regra 1)
   */
  static async softDeleteOperador(empresaId: string, operadorId: string): Promise<boolean> {
    return withTenantContext(empresaId, async (sql) => {
      const rows = await sql`
        UPDATE usuarios
        SET
          is_deleted = TRUE,
          ativo = FALSE,
          deleted_at = NOW(),
          updated_at = NOW()
        WHERE id = ${operadorId}
          AND empresa_id = ${empresaId}
          AND role = 'OPERADOR'
          AND is_deleted = FALSE
        RETURNING id
      `;
      if (rows.length === 0) {
        throw new Error('Operador não encontrado.');
      }
      return true;
    });
  }

  /**
   * Cria token criptograficamente seguro (armazena apenas SHA-256 no banco) para verificação de e-mail ou reset de senha
   */
  static async criarTokenAutenticacao(
    empresaId: string,
    usuarioId: string,
    tipo: 'VERIFICACAO_EMAIL' | 'RESET_SENHA',
    validadeMinutos = 60
  ): Promise<string> {
    const rawToken = generateSecureToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiraEm = new Date(Date.now() + validadeMinutos * 60 * 1000).toISOString();

    await withTenantContext(empresaId, async (sql) => {
      await sql`
        INSERT INTO tokens_autenticacao (usuario_id, empresa_id, tipo, token_hash, expira_em)
        VALUES (${usuarioId}, ${empresaId}, ${tipo}, ${tokenHash}, ${expiraEm})
      `;
    });

    return rawToken;
  }

  /**
   * Consome token de verificação de e-mail ou redefinição de senha de forma atômica
   */
  static async consumirTokenVerificacaoEmail(rawToken: string): Promise<boolean> {
    const tokenHash = sha256Hex(rawToken);
    return withSystemContext(async (sql) => {
      const rows = await sql`
        UPDATE tokens_autenticacao
        SET usado_em = NOW()
        WHERE token_hash = ${tokenHash}
          AND tipo = 'VERIFICACAO_EMAIL'
          AND usado_em IS NULL
          AND expira_em >= NOW()
        RETURNING usuario_id
      `;
      if (rows.length === 0) return false;

      await sql`
        UPDATE usuarios
        SET email_confirmado = TRUE, updated_at = NOW()
        WHERE id = ${rows[0].usuario_id}
      `;
      return true;
    });
  }

  static async consumirTokenResetSenha(rawToken: string, novaSenha: string): Promise<boolean> {
    const tokenHash = sha256Hex(rawToken);
    const senhaHash = await hashPassword(novaSenha);
    return withSystemContext(async (sql) => {
      const rows = await sql`
        UPDATE tokens_autenticacao
        SET usado_em = NOW()
        WHERE token_hash = ${tokenHash}
          AND tipo = 'RESET_SENHA'
          AND usado_em IS NULL
          AND expira_em >= NOW()
        RETURNING usuario_id, empresa_id
      `;
      if (rows.length === 0) return false;

      await sql`
        UPDATE usuarios
        SET
          senha_hash = ${senhaHash},
          tentativas_falhas_login = 0,
          bloqueado_ate = NULL,
          senha_temporaria = FALSE,
          updated_at = NOW()
        WHERE id = ${rows[0].usuario_id}
      `;
      return true;
    });
  }
}

