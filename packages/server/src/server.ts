/**
 * ALTHUS by DATALIS — Servidor API Fastify (Produção v1.1 — 100% PostgreSQL/Supabase)
 *
 * Arquitetura e Segurança:
 * - Persistência 100% real no PostgreSQL/Supabase com RLS forçado via role NOBYPASSRLS (Regra 3)
 * - Soft Delete universal + Salvaguarda em 3 etapas (Regra 1)
 * - Sessão segura via Cookie HttpOnly/Secure/SameSite + fallback Bearer JWT
 * - Teste Grátis de 30 dias (Opção A — sem cartão, 100% funcionalidades) + Paywall/Bloqueio por Plano na fonte
 * - Planos Mensal e Anual (2 meses grátis) com Stripe Live em 2 Marcos (BILLING_LIVE_ENABLED)
 * - Zero logs de credenciais, documentos ou valores financeiros sensíveis em produção
 */

import Fastify, { FastifyReply, FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyJwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CATALOGO_PLANOS_ALTHUS,
  CARENCIA_INADIMPLENCIA_DIAS,
  DestructiveActionRequest,
  ParametrosPrecificacao,
  PeriodicidadePlano,
  PlanoAssinatura,
  StatusAssinatura,
  UserRole,
  Decimal,
  avaliarAcessoAssinatura,
  avaliarAlertas,
  avaliarSenhaForte,
  mensagemErroSenhaForte,
  calcularDreGerencial,
  calcularIndicadores,
  calcularMrrMensalizado,
  calcularPrecificacao,
  calcularQuebraFechamentoCaixa,
  calcularTotalItemVenda,
  converterCentavosGateway,
  formatBRL,
  isValidDocument,
  obterValorPlano,
  roundCurrency,
  validarValorDespesa,
  validarValorReceita,
} from '@althus/shared';
import { z } from 'zod';

import {
  assertProductionSecurityEnv,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from './security/crypto.js';
import {
  criarDesafioExclusao,
  processarDesafioExclusao,
} from './security/destructiveGuard.js';
import { requireSubscriptionFeature } from './security/subscriptionGuard.js';
import {
  inspecionarArquivo,
  processarVendasComMapeamento,
  processarProdutosComMapeamento,
  processarDespesasComMapeamento,
  normalizarTextoComparacao,
  MapeamentoColunasVenda,
  MapeamentoColunasProduto,
  MapeamentoColunasDespesa,
  TipoImportacaoPlanilha,
} from './modules/import/parser.js';
import { extrairDadosNfeXml } from './modules/nfe/parser.js';
import { isDatabaseConfigured, testSupabaseConnection } from './db/supabase.js';
import { EmpresasRepository } from './db/repositories/empresasRepository.js';
import { UsuariosRepository } from './db/repositories/usuariosRepository.js';
import { ProdutosRepository } from './db/repositories/produtosRepository.js';
import { VendasRepository } from './db/repositories/vendasRepository.js';
import { DespesasRepository } from './db/repositories/despesasRepository.js';
import { AssinaturasRepository } from './db/repositories/assinaturasRepository.js';
import {
  AuditoriaRepository,
  CaixaRepository,
  ClientesRepository,
  ComprasRepository,
  DevolucoesRepository,
  FornecedoresRepository,
  NfeRepository,
  TitulosReceberRepository,
} from './db/repositories/operacionalRepositories.js';
import {
  GatewayAuthError,
  GatewayRequestError,
  criarSessaoCheckoutStripe,
  criarSessaoPortalStripe,
  isBillingLiveEnabled,
  isStripeConfigured,
  resolverPlanoPorPriceId,
  verificarAssinaturaWebhookStripe,
} from './modules/billing/stripeService.js';
import { EmailService, isEmailProviderConfigured } from './modules/email/emailService.js';
import { executarCicloDiarioTrials } from './modules/billing/trialScheduler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_COOKIE_NAME = 'althus_session';

// Fail-fast de variáveis críticas em produção (Regra 3)
assertProductionSecurityEnv();
if (IS_PROD) {
  if (!isDatabaseConfigured()) {
    throw new Error('DATABASE_URL válida do Supabase é obrigatória em produção.');
  }
  if (!process.env.CORS_ORIGIN || !process.env.CLIENT_URL) {
    throw new Error('CORS_ORIGIN e CLIENT_URL são obrigatórios em produção.');
  }
  if (process.env.BILLING_LIVE_ENABLED === 'true') {
    if (!isStripeConfigured() || !process.env.STRIPE_WEBHOOK_SECRET) {
      throw new Error(
        'BILLING_LIVE_ENABLED=true exige STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET configurados.'
      );
    }
  }
}

const server = Fastify({
  trustProxy: true,
  logger: {
    level: IS_PROD ? 'info' : 'debug',
    redact: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["stripe-signature"]',
      '*.senha',
      '*.senhaHash',
      '*.password',
      '*.documento',
      '*.docCriptografado',
      '*.cartao',
      '*.valor',
      '*.valorTotal',
      '*.valorMensal',
      '*.valorCobranca',
      '*.amount_paid',
      '*.saldoRestante',
      '*.token',
    ],
  },
  bodyLimit: 25 * 1024 * 1024,
});

const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
  : true;

await server.register(helmet, {
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
});

await server.register(cors, {
  origin: corsOrigin,
  credentials: true,
});

await server.register(cookie);

await server.register(rateLimit, {
  max: 240,
  timeWindow: '1 minute',
});

await server.register(fastifyJwt, {
  secret: process.env.JWT_SECRET || 'althus-dev-only-jwt-secret-min-32-chars-long',
  cookie: {
    cookieName: SESSION_COOKIE_NAME,
    signed: false,
  },
  sign: {
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  },
});

await server.register(multipart, {
  limits: {
    fileSize: 20 * 1024 * 1024,
  },
});

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: {
      userId: string;
      empresaId: string;
      role: UserRole;
    };
    user: {
      userId: string;
      empresaId: string;
      role: UserRole;
    };
  }
}

const DUMMY_BCRYPT_HASH = await hashPassword('althus-dummy-constant-time-secret');

function setSessionCookie(reply: FastifyReply, token: string): void {
  const isCrossSite =
    IS_PROD ||
    (process.env.CLIENT_URL || '').startsWith('https://');

  reply.setCookie(SESSION_COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    secure: isCrossSite,
    sameSite: isCrossSite ? 'none' : 'lax',
    maxAge: 8 * 60 * 60,
  });
}

async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();
  } catch {
    return reply.status(401).send({ error: 'Token de autenticação inválido ou expirado.' });
  }
}

// -------------------------------------------------------------
// SCHEMAS ZOD DE VALIDAÇÃO NA FONTE
// -------------------------------------------------------------
const registerSchema = z.object({
  nome: z.string().min(2, 'Nome deve ter ao menos 2 caracteres'),
  email: z.string().email('E-mail em formato inválido'),
  senha: z
    .string()
    .min(8, 'A senha deve ter no mínimo 8 caracteres.')
    .refine((val) => avaliarSenhaForte(val).valida, {
      message:
        'A senha deve ser forte: mínimo 8 caracteres, com letra maiúscula, minúscula, número e caractere especial.',
    }),
  nomeFantasia: z.string().min(2, 'Nome fantasia obrigatório'),
  documento: z.string().min(11, 'CPF ou CNPJ obrigatório'),
  estado: z.string().length(2, 'UF deve ter exatamente 2 caracteres'),
  tipoNegocio: z.string().optional().default('Comércio Varejista'),
  razaoSocial: z.string().optional(),
  regimeTributario: z.string().optional().default('Simples Nacional'),
  saldoInicialCaixa: z.number().min(0, 'Saldo inicial não pode ser negativo').optional().default(0),
  diasFuncionamentoMes: z.number().min(1).max(31).optional().default(26),
  limiteDescontoOperador: z.number().min(0).max(100).optional().default(10),
  retiradaMensalDono: z.number().min(0).optional(),
  aceiteTermos: z.boolean().optional(),
});

const loginSchema = z.object({
  empresaIdentificador: z.string().optional(),
  email: z.string().optional(),
  username: z.string().optional(),
  perfil: z.enum(['DONO', 'OPERADOR', 'FOUNDER']).optional(),
  senha: z.string().min(1, 'Senha é obrigatória'),
});

const checkoutAssinaturaSchema = z.object({
  plano: z.enum(['ESSENCIAL', 'PROFISSIONAL', 'ENTERPRISE']),
  periodicidade: z.enum(['MENSAL', 'ANUAL']).optional().default('MENSAL'),
  metodoPagamento: z.enum(['PIX', 'CARTAO']).optional().default('CARTAO'),
});

const challengeRequestSchema = z.object({
  recurso: z.enum(['PRODUTO', 'DESPESA', 'CLIENTE', 'COMPRA', 'OPERADOR', 'EMPRESA']),
  recursoId: z.string().min(1, 'Identificador do recurso obrigatório'),
});

const verifyRequestSchema = z.object({
  challengeId: z.string().optional(),
  etapa: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  recurso: z.enum(['PRODUTO', 'DESPESA', 'CLIENTE', 'COMPRA', 'OPERADOR', 'EMPRESA']),
  recursoId: z.string().min(1),
  fraseDigitada: z.string().optional(),
  justificativa: z.string().optional(),
  senhaDono: z.string().optional(),
  preferirSoftDelete: z.boolean().optional(),
});

// -------------------------------------------------------------
// ROTAS DE AUTENTICAÇÃO E CADASTRO COM TRIAL 30 DIAS (OPÇÃO A)
// -------------------------------------------------------------

server.post(
  '/api/auth/register',
  { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
  async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0].message });
    }

    const d = parsed.data;
    if (!isValidDocument(d.documento)) {
      return reply.status(400).send({ error: 'CPF ou CNPJ inválido pelos dígitos verificadores.' });
    }

    try {
      const { empresa, usuario, assinatura } = await EmpresasRepository.cadastrarEmpresaComTrial({
        nomeGestor: d.nome,
        emailGestor: d.email,
        senha: d.senha,
        nomeFantasia: d.nomeFantasia,
        razaoSocial: d.razaoSocial,
        documento: d.documento,
        estado: d.estado,
        tipoNegocio: d.tipoNegocio,
        regimeTributario: d.regimeTributario,
        saldoInicialCaixa: d.saldoInicialCaixa,
        diasFuncionamentoMes: d.diasFuncionamentoMes,
        limiteDescontoOperador: d.limiteDescontoOperador,
        retiradaMensalDono: d.retiradaMensalDono,
      });

      const tokenVerificacao = await UsuariosRepository.criarTokenAutenticacao(
        empresa.id,
        usuario.id,
        'VERIFICACAO_EMAIL',
        24 * 60
      );

      const emailRes = await EmailService.enviarBoasVindasEConfirmacao({
        email: usuario.email,
        nome: usuario.nome,
        nomeFantasia: empresa.nomeFantasia,
        codigoAcesso: empresa.codigoAcesso || '',
        tokenVerificacao,
        trialFimIso: assinatura.trialFim || new Date().toISOString(),
      });

      const jwtToken = server.jwt.sign({
        userId: usuario.id,
        empresaId: empresa.id,
        role: usuario.role,
      });
      setSessionCookie(reply, jwtToken);

      await AuditoriaRepository.registrar({
        empresaId: empresa.id,
        usuarioId: usuario.id,
        acao: 'CADASTRO_EMPRESA_TRIAL_30D',
        tabelaAfetada: 'empresas',
        registroId: empresa.id,
        detalhes: `Nova empresa criada com status inicial ${assinatura.status}.`,
      });

      return reply.status(201).send({
        user: usuario,
        empresa,
        assinatura,
        billingLiveEnabled: isBillingLiveEnabled(),
        emailConfirmacaoEnviado: emailRes.enviado,
      });
    } catch (err: any) {
      return reply.status(400).send({ error: err.message || 'Erro ao cadastrar empresa.' });
    }
  }
);

server.post(
  '/api/auth/login',
  { config: { rateLimit: { max: 20, timeWindow: '5 minutes' } } },
  async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Dados inválidos' });
    }

    const { empresaIdentificador, email, username, perfil, senha } = parsed.data;
    const ipHash = sha256Hex(request.ip || 'unknown');
    const userAgent = String(request.headers['user-agent'] || '');

    let empresaIdBusca: string | undefined;
    if (empresaIdentificador && empresaIdentificador.trim()) {
      const emp = await EmpresasRepository.buscarParaLogin(empresaIdentificador);
      if (emp) {
        empresaIdBusca = emp.id;
      } else {
        // Tempo constante contra enumeração de empresas
        await verifyPassword(senha, DUMMY_BCRYPT_HASH);
        return reply.status(401).send({ error: 'Dados inválidos' });
      }
    }

    const usuario = await UsuariosRepository.buscarParaLogin({
      empresaId: empresaIdBusca,
      email: email?.trim() || undefined,
      username: username?.trim() || undefined,
      roleEsperado: perfil,
    });

    if (usuario?.bloqueadoAte) {
      const bloqueadoAteMs = new Date(usuario.bloqueadoAte).getTime();
      if (bloqueadoAteMs > Date.now()) {
        const segundosRestantes = Math.ceil((bloqueadoAteMs - Date.now()) / 1000);
        return reply.status(429).send({
          error: 'Dados inválidos',
          bloqueadoTemporariamente: true,
          tempoRestanteSegundos: segundosRestantes,
        });
      }
    }

    const hashParaVerificar = usuario ? usuario.senhaHash : DUMMY_BCRYPT_HASH;
    const senhaValida = await verifyPassword(senha, hashParaVerificar);

    if (!usuario || !usuario.ativo || !senhaValida) {
      if (usuario) {
        const resFalha = await UsuariosRepository.registrarTentativaFalha(
          usuario.empresaId,
          usuario.id,
          ipHash,
          userAgent
        );
        if (resFalha.bloqueadoAte && resFalha.bloqueadoAte.getTime() > Date.now()) {
          return reply.status(429).send({
            error: 'Dados inválidos',
            bloqueadoTemporariamente: true,
            tempoRestanteSegundos: Math.ceil((resFalha.bloqueadoAte.getTime() - Date.now()) / 1000),
          });
        }
      }
      return reply.status(401).send({ error: 'Dados inválidos' });
    }

    await UsuariosRepository.registrarLoginSucesso(usuario.empresaId, usuario.id, ipHash, userAgent);

    const [empresa, assinatura] = await Promise.all([
      EmpresasRepository.obterPorId(usuario.empresaId),
      AssinaturasRepository.obterPorEmpresa(usuario.empresaId),
    ]);

    const jwtToken = server.jwt.sign({
      userId: usuario.id,
      empresaId: usuario.empresaId,
      role: usuario.role,
    });
    setSessionCookie(reply, jwtToken);

    const { senhaHash: _omit, tentativasFalhasLogin: _t, bloqueadoAte: _b, ...userPublic } = usuario;

    return {
      user: userPublic,
      empresa,
      assinatura,
      billingLiveEnabled: isBillingLiveEnabled(),
    };
  }
);

server.post('/api/auth/logout', async (_request, reply) => {
  reply.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  return { sucesso: true };
});

server.get('/api/auth/me', { preHandler: [authenticate] }, async (request, reply) => {
  const { userId, empresaId } = request.user;
  const [usuario, empresa, assinatura] = await Promise.all([
    UsuariosRepository.obterPorIdComHash(empresaId, userId),
    EmpresasRepository.obterPorId(empresaId),
    AssinaturasRepository.obterPorEmpresa(empresaId),
  ]);

  if (!usuario || !usuario.ativo || !empresa) {
    reply.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    return reply.status(401).send({ error: 'Sessão inválida ou usuário inativo.' });
  }

  const { senhaHash: _omit, tentativasFalhasLogin: _t, bloqueadoAte: _b, ...userPublic } = usuario;

  return {
    user: userPublic,
    empresa,
    assinatura,
    billingLiveEnabled: isBillingLiveEnabled(),
    emailProviderConfigured: isEmailProviderConfigured(),
  };
});

server.post('/api/auth/verify-email', async (request, reply) => {
  const { token } = (request.body || {}) as { token?: string };
  if (!token) return reply.status(400).send({ error: 'Token ausente.' });
  const ok = await UsuariosRepository.consumirTokenVerificacaoEmail(token);
  if (!ok) return reply.status(400).send({ error: 'Link inválido ou expirado.' });
  return { sucesso: true, mensagem: 'E-mail confirmado com sucesso.' };
});

server.post(
  '/api/auth/resend-verification',
  { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } },
  async (request) => {
    const { email } = (request.body || {}) as { email?: string };
    if (email) {
      const usuario = await UsuariosRepository.buscarPorEmail(email);
      if (usuario && !usuario.emailConfirmado) {
        const [empresa, assinatura, tokenVerificacao] = await Promise.all([
          EmpresasRepository.obterPorId(usuario.empresaId),
          AssinaturasRepository.obterPorEmpresa(usuario.empresaId),
          UsuariosRepository.criarTokenAutenticacao(usuario.empresaId, usuario.id, 'VERIFICACAO_EMAIL', 24 * 60),
        ]);
        if (empresa) {
          await EmailService.enviarBoasVindasEConfirmacao({
            email: usuario.email,
            nome: usuario.nome,
            nomeFantasia: empresa.nomeFantasia,
            codigoAcesso: empresa.codigoAcesso || '',
            tokenVerificacao,
            trialFimIso: assinatura?.trialFim || new Date().toISOString(),
          });
        }
      }
    }
    return {
      sucesso: true,
      mensagem: 'Se o e-mail estiver cadastrado, enviamos um novo link de confirmação.',
    };
  }
);

server.post(
  '/api/auth/forgot-password',
  { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } },
  async (request) => {
    const { email } = (request.body || {}) as { email?: string };
    if (email) {
      const usuario = await UsuariosRepository.buscarPorEmail(email);
      if (usuario && usuario.role === 'DONO') {
        const tokenReset = await UsuariosRepository.criarTokenAutenticacao(
          usuario.empresaId,
          usuario.id,
          'RESET_SENHA',
          30
        );
        await EmailService.enviarResetSenha({
          email: usuario.email,
          nome: usuario.nome,
          tokenReset,
        });
      }
    }
    return {
      sucesso: true,
      mensagem: 'Se o e-mail informado estiver vinculado a uma conta ativa, enviaremos as instruções de redefinição.',
    };
  }
);

server.post(
  '/api/auth/reset-password',
  { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
  async (request, reply) => {
    const { token, novaSenha } = (request.body || {}) as { token?: string; novaSenha?: string };
    if (!token || !novaSenha) {
      return reply.status(400).send({ error: 'Token e nova senha são obrigatórios.' });
    }
    const erroSenha = mensagemErroSenhaForte(novaSenha);
    if (erroSenha) {
      return reply.status(400).send({ error: erroSenha });
    }
    const ok = await UsuariosRepository.consumirTokenResetSenha(token, novaSenha);
    if (!ok) {
      return reply.status(400).send({ error: 'Link de redefinição inválido ou expirado.' });
    }
    return { sucesso: true, mensagem: 'Senha redefinida com sucesso.' };
  }
);

// -------------------------------------------------------------
// CONFIGURAÇÕES DA EMPRESA E GESTÃO DE OPERADORES
// -------------------------------------------------------------

server.get(
  '/api/empresa',
  { preHandler: [authenticate, requireSubscriptionFeature('DASHBOARD_ESSENCIAL')] },
  async (request, reply) => {
    const empresa = await EmpresasRepository.obterPorId(request.user.empresaId);
    if (!empresa) return reply.status(404).send({ error: 'Empresa não encontrada.' });
    return empresa;
  }
);

server.put(
  '/api/empresa',
  { preHandler: [authenticate, requireSubscriptionFeature('DASHBOARD_ESSENCIAL')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Apenas o Dono pode alterar dados da empresa.' });
    }
    try {
      const atualizada = await EmpresasRepository.atualizarOperacao(
        request.user.empresaId,
        request.body as any
      );
      return atualizada;
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.get(
  '/api/operadores',
  { preHandler: [authenticate, requireSubscriptionFeature('OPERADORES')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Acesso restrito ao Dono.' });
    }
    return UsuariosRepository.listarOperadores(request.user.empresaId);
  }
);

server.post(
  '/api/operadores',
  { preHandler: [authenticate, requireSubscriptionFeature('OPERADORES')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Apenas o Dono pode cadastrar operadores.' });
    }

    const { nome, username, senha } = (request.body || {}) as {
      nome?: string;
      username?: string;
      senha?: string;
    };
    if (!nome || !username || !senha) {
      return reply.status(400).send({ error: 'Informe nome, usuário e senha do operador.' });
    }
    const erroSenhaOp = mensagemErroSenhaForte(senha);
    if (erroSenhaOp) {
      return reply.status(400).send({ error: erroSenhaOp });
    }

    const assinatura = await AssinaturasRepository.obterPorEmpresa(request.user.empresaId);
    const avaliacao = avaliarAcessoAssinatura(assinatura);
    if (avaliacao.limiteOperadores !== null) {
      const ativos = await UsuariosRepository.contarOperadoresAtivos(request.user.empresaId);
      if (ativos >= avaliacao.limiteOperadores) {
        return reply.status(403).send({
          error: `Seu plano atual permite no máximo ${avaliacao.limiteOperadores} operador(es) ativo(s). Faça upgrade para adicionar mais operadores.`,
          code: 'PLAN_UPGRADE_REQUIRED',
          planoAtual: assinatura?.plano,
          planoMinimo: assinatura?.plano === 'ESSENCIAL' ? 'PROFISSIONAL' : 'ENTERPRISE',
        });
      }
    }

    try {
      const novo = await UsuariosRepository.criarOperador(request.user.empresaId, {
        nome,
        username,
        senha,
      });
      return reply.status(201).send(novo);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message || 'Erro ao criar operador.' });
    }
  }
);

server.put(
  '/api/operadores/:id',
  { preHandler: [authenticate, requireSubscriptionFeature('OPERADORES')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Apenas o Dono pode gerenciar operadores.' });
    }
    const { id } = request.params as { id: string };
    const body = (request.body || {}) as { nome?: string; ativo?: boolean; novaSenha?: string };
    if (body.novaSenha !== undefined) {
      const erroSenha = mensagemErroSenhaForte(body.novaSenha);
      if (erroSenha) {
        return reply.status(400).send({ error: erroSenha });
      }
    }
    try {
      const atualizado = await UsuariosRepository.atualizarOperador(
        request.user.empresaId,
        id,
        body
      );
      return atualizado;
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.delete(
  '/api/operadores/:id',
  { preHandler: [authenticate, requireSubscriptionFeature('OPERADORES')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Apenas o Dono pode remover operadores.' });
    }
    const { id } = request.params as { id: string };
    try {
      await UsuariosRepository.softDeleteOperador(request.user.empresaId, id);
      await AuditoriaRepository.registrar({
        empresaId: request.user.empresaId,
        usuarioId: request.user.userId,
        acao: 'SOFT_DELETE_OPERADOR',
        tabelaAfetada: 'usuarios',
        registroId: id,
        detalhes: 'Operador inativado via Soft Delete com preservação do histórico de vendas.',
      });
      return {
        sucesso: true,
        operacao: 'SOFT_DELETE',
        mensagem: 'Operador removido da lista ativa. O histórico de vendas foi mantido.',
      };
    } catch (err: any) {
      return reply.status(400).send({ error: err.message || 'Erro ao remover operador.' });
    }
  }
);

// -------------------------------------------------------------
// PRODUTOS & ESTOQUE (100% PostgreSQL + RLS)
// -------------------------------------------------------------

server.get(
  '/api/produtos',
  { preHandler: [authenticate, requireSubscriptionFeature('PRODUTOS_ESTOQUE')] },
  async (request) => {
    const produtos = await ProdutosRepository.listar(request.user.empresaId);
    if (request.user.role === 'OPERADOR') {
      return produtos.map((p) => ({
        ...p,
        custoUnitario: 0,
        variacoes: p.variacoes?.map((v) => ({ ...v, custoEfetivo: 0 })),
      }));
    }
    return produtos;
  }
);

server.post(
  '/api/produtos',
  { preHandler: [authenticate, requireSubscriptionFeature('PRODUTOS_ESTOQUE')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Apenas o Dono pode cadastrar novos produtos.' });
    }
    try {
      const criado = await ProdutosRepository.criar(request.user.empresaId, request.body as any);
      return reply.status(201).send(criado);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message || 'Erro ao salvar produto.' });
    }
  }
);

server.put(
  '/api/produtos/:id',
  { preHandler: [authenticate, requireSubscriptionFeature('PRODUTOS_ESTOQUE')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply
        .status(403)
        .send({ error: 'Apenas o Dono pode alterar preço ou dados de produtos.' });
    }
    const { id } = request.params as { id: string };
    try {
      const atualizado = await ProdutosRepository.atualizar(
        request.user.empresaId,
        id,
        request.body as any
      );
      await AuditoriaRepository.registrar({
        empresaId: request.user.empresaId,
        usuarioId: request.user.userId,
        acao: 'ATUALIZAR_PRODUTO',
        tabelaAfetada: 'produtos',
        registroId: id,
        detalhes: 'Preço ou dados cadastrais do produto atualizados pelo gestor.',
      });
      return atualizado;
    } catch (err: any) {
      return reply.status(400).send({ error: err.message || 'Erro ao atualizar produto.' });
    }
  }
);

server.post(
  '/api/produtos/:id/repor',
  { preHandler: [authenticate, requireSubscriptionFeature('PRODUTOS_ESTOQUE')] },
  async (request, reply) => {
    const { id } = request.params as { id: string };
    const { quantidade, variacaoId, motivo } = (request.body || {}) as {
      quantidade: number;
      variacaoId?: string;
      motivo?: string;
    };
    try {
      const res = await ProdutosRepository.reporEstoque(
        request.user.empresaId,
        request.user.userId,
        id,
        Number(quantidade),
        variacaoId,
        motivo
      );
      return res;
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.delete(
  '/api/produtos/:id',
  { preHandler: [authenticate, requireSubscriptionFeature('PRODUTOS_ESTOQUE')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Apenas usuários DONO podem arquivar produtos.' });
    }
    const { id } = request.params as { id: string };
    await ProdutosRepository.softDelete(request.user.empresaId, id);
    await AuditoriaRepository.registrar({
      empresaId: request.user.empresaId,
      usuarioId: request.user.userId,
      acao: 'SOFT_DELETE_PRODUTO',
      tabelaAfetada: 'produtos',
      registroId: id,
      detalhes: 'Produto arquivado via Soft Delete com preservação do histórico.',
    });
    return {
      sucesso: true,
      operacao: 'SOFT_DELETE',
      mensagem: 'Produto inativado com sucesso (Soft Delete). Todo o histórico de vendas foi mantido.',
    };
  }
);

// -------------------------------------------------------------
// PDV NATIVO & VENDAS
// -------------------------------------------------------------

server.get(
  '/api/vendas',
  { preHandler: [authenticate, requireSubscriptionFeature('PDV')] },
  async (request) => {
    const vendas = await VendasRepository.listar(request.user.empresaId);
    if (request.user.role === 'OPERADOR') {
      const hoje = new Date().toISOString().substring(0, 10);
      return vendas.filter((v) => v.dataHoraVenda.startsWith(hoje));
    }
    return vendas;
  }
);

server.post(
  '/api/pdv/vender',
  { preHandler: [authenticate, requireSubscriptionFeature('PDV')] },
  async (request, reply) => {
    const empresaId = request.user.empresaId;
    const usuarioId = request.user.userId;
    const body = request.body as any;
    const { itens, formaPagamento, clienteId, clienteNome, clienteTelefone, valorDesconto = 0 } = body;

    if (!itens || itens.length === 0) {
      return reply.status(400).send({ error: 'A venda deve conter pelo menos um item.' });
    }
    if (!formaPagamento) {
      return reply.status(400).send({ error: 'Selecione uma forma de pagamento.' });
    }
    if (formaPagamento === 'A_PRAZO' && !clienteNome) {
      return reply.status(400).send({ error: 'Venda a prazo (fiado) exige identificação do cliente.' });
    }

    const [empresa, produtos] = await Promise.all([
      EmpresasRepository.obterPorId(empresaId),
      ProdutosRepository.listar(empresaId),
    ]);

    let totalBrutoDecimal = new Decimal(0);
    const itensProcessados: any[] = [];
    const alertasEstoqueInconsistente: string[] = [];

    for (const item of itens) {
      const prod = produtos.find((p) => p.id === item.produtoId);
      if (!prod) {
        return reply.status(400).send({ error: `Produto não encontrado: ${item.produtoId}` });
      }
      const qtd = Number(item.quantidade);
      if (qtd <= 0) {
        return reply.status(400).send({ error: `Quantidade inválida para ${prod.nome}` });
      }

      let precoUnitario = prod.precoVenda;
      let custoUnitarioMomento = prod.custoUnitario;

      if (item.variacaoId && prod.variacoes) {
        const varItem = prod.variacoes.find((v) => v.id === item.variacaoId);
        if (varItem) {
          if (varItem.precoEfetivo) precoUnitario = varItem.precoEfetivo;
          if (varItem.custoEfetivo) custoUnitarioMomento = varItem.custoEfetivo;
          if (varItem.estoqueAtual < qtd) {
            alertasEstoqueInconsistente.push(`${prod.nome} (${varItem.tamanho} - ${varItem.cor})`);
          }
        }
      } else if (prod.estoqueAtual < qtd) {
        alertasEstoqueInconsistente.push(prod.nome);
      }

      const { valorBrutoItem, valorLiquidoItem } = calcularTotalItemVenda(
        qtd,
        precoUnitario,
        item.desconto || 0
      );
      totalBrutoDecimal = totalBrutoDecimal.plus(valorBrutoItem);

      itensProcessados.push({
        produtoId: prod.id,
        variacaoId: item.variacaoId,
        produtoNome: prod.nome,
        tamanho: item.tamanho,
        cor: item.cor,
        quantidade: qtd,
        precoUnitario: roundCurrency(precoUnitario),
        custoUnitarioMomento: roundCurrency(custoUnitarioMomento),
        valorDesconto: roundCurrency(item.desconto || 0),
        valorTotal: valorLiquidoItem,
      });
    }

    const descontoTotalDecimal = new Decimal(valorDesconto || 0);
    validarValorReceita(descontoTotalDecimal);
    const limiteDescontoDono = new Decimal(empresa?.limiteDescontoOperador ?? 10);
    const pctDesconto = totalBrutoDecimal.gt(0)
      ? descontoTotalDecimal.dividedBy(totalBrutoDecimal).times(100)
      : new Decimal(0);

    if (request.user.role === 'OPERADOR' && pctDesconto.gt(limiteDescontoDono)) {
      return reply.status(403).send({
        error: `Desconto de ${pctDesconto.toFixed(1)}% ultrapassa o limite permitido para operadores (${limiteDescontoDono.toNumber()}%).`,
      });
    }

    const totalBruto = roundCurrency(totalBrutoDecimal);
    const descontoTotal = roundCurrency(descontoTotalDecimal);
    const totalLiquido = roundCurrency(Decimal.max(0, totalBrutoDecimal.minus(descontoTotalDecimal)));

    const vendaSalva = await VendasRepository.criar(empresaId, usuarioId, {
      clienteId: clienteId || undefined,
      clienteNome: clienteNome || undefined,
      clienteTelefone: clienteTelefone || undefined,
      origem: 'PDV_NATIVO',
      status: 'CONFIRMADA',
      valorBruto: totalBruto,
      valorDesconto: descontoTotal,
      valorLiquido: totalLiquido,
      formaPagamento,
      itens: itensProcessados,
    });

    return reply.status(201).send({
      sucesso: true,
      venda: vendaSalva,
      alertasEstoqueInconsistente:
        alertasEstoqueInconsistente.length > 0
          ? `Venda confirmada, porém os seguintes itens ficaram com estoque inconsistente/negativo: ${alertasEstoqueInconsistente.join(', ')}`
          : null,
    });
  }
);

server.post(
  '/api/pdv/cancelar',
  { preHandler: [authenticate, requireSubscriptionFeature('PDV')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Apenas o Dono pode cancelar vendas confirmadas.' });
    }
    const { vendaId, motivo } = (request.body || {}) as { vendaId?: string; motivo?: string };
    if (!vendaId) return reply.status(400).send({ error: 'Informe o identificador da venda.' });
    try {
      await VendasRepository.cancelar(
        request.user.empresaId,
        request.user.userId,
        vendaId,
        motivo || 'Cancelada pelo proprietário'
      );
      return { sucesso: true, mensagem: 'Venda cancelada e estoque devolvido com sucesso.' };
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.post(
  '/api/pdv/sync-offline',
  { preHandler: [authenticate, requireSubscriptionFeature('PDV')] },
  async (request) => {
    const { vendasOffline } = (request.body || {}) as { vendasOffline?: any[] };
    let sincronizadas = 0;
    for (const item of vendasOffline || []) {
      try {
        await VendasRepository.criar(request.user.empresaId, request.user.userId, {
          origem: 'PDV_NATIVO',
          status: 'CONFIRMADA',
          valorBruto: item.venda.valorBruto,
          valorDesconto: item.venda.valorDesconto || 0,
          valorLiquido: item.venda.valorLiquido,
          formaPagamento: item.venda.formaPagamento,
          itens: item.venda.itens || [],
        });
        sincronizadas++;
      } catch {
        // Ignora item duplicado ou inválido individualmente
      }
    }
    return { sucesso: true, sincronizadas };
  }
);

// -------------------------------------------------------------
// DESPESAS, COMPRAS, CLIENTES, CAIXA, DEVOLUÇÕES, FIADO, NF-E
// -------------------------------------------------------------

server.get(
  '/api/despesas',
  { preHandler: [authenticate, requireSubscriptionFeature('CAIXA_DESPESAS')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    return DespesasRepository.listar(request.user.empresaId);
  }
);

server.post(
  '/api/despesas',
  { preHandler: [authenticate, requireSubscriptionFeature('CAIXA_DESPESAS')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    try {
      const criada = await DespesasRepository.criar(request.user.empresaId, request.body as any);
      return reply.status(201).send(criada);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.put(
  '/api/despesas/:id',
  { preHandler: [authenticate, requireSubscriptionFeature('CAIXA_DESPESAS')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    const { id } = request.params as { id: string };
    try {
      const atualizada = await DespesasRepository.atualizar(
        request.user.empresaId,
        id,
        request.body as any
      );
      return atualizada;
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.delete(
  '/api/despesas/:id',
  { preHandler: [authenticate, requireSubscriptionFeature('CAIXA_DESPESAS')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    const { id } = request.params as { id: string };
    await DespesasRepository.softDelete(request.user.empresaId, id);
    await AuditoriaRepository.registrar({
      empresaId: request.user.empresaId,
      usuarioId: request.user.userId,
      acao: 'SOFT_DELETE_DESPESA',
      tabelaAfetada: 'despesas',
      registroId: id,
    });
    return {
      sucesso: true,
      operacao: 'SOFT_DELETE',
      mensagem: 'Despesa arquivada com sucesso (Soft Delete).',
    };
  }
);

server.get(
  '/api/fornecedores',
  { preHandler: [authenticate, requireSubscriptionFeature('COMPRAS')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    return FornecedoresRepository.listar(request.user.empresaId);
  }
);

server.post(
  '/api/fornecedores',
  { preHandler: [authenticate, requireSubscriptionFeature('COMPRAS')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    try {
      const { id: _ignoreId, ...dadosFornecedor } = (request.body as any) || {};
      const salvo = await FornecedoresRepository.salvar(
        request.user.empresaId,
        dadosFornecedor
      );
      await AuditoriaRepository.registrar({
        empresaId: request.user.empresaId,
        usuarioId: request.user.userId,
        acao: 'CRIAR_FORNECEDOR',
        tabelaAfetada: 'fornecedores',
        registroId: salvo.id,
        detalhes: `Fornecedor: ${salvo.nome}`,
      });
      return reply.status(201).send(salvo);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.put(
  '/api/fornecedores/:id',
  { preHandler: [authenticate, requireSubscriptionFeature('COMPRAS')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    const { id } = request.params as { id: string };
    try {
      const salvo = await FornecedoresRepository.salvar(request.user.empresaId, {
        ...(request.body as any),
        id,
      });
      await AuditoriaRepository.registrar({
        empresaId: request.user.empresaId,
        usuarioId: request.user.userId,
        acao: 'ATUALIZAR_FORNECEDOR',
        tabelaAfetada: 'fornecedores',
        registroId: salvo.id,
      });
      return salvo;
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.delete(
  '/api/fornecedores/:id',
  { preHandler: [authenticate, requireSubscriptionFeature('COMPRAS')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    const { id } = request.params as { id: string };
    await FornecedoresRepository.softDelete(request.user.empresaId, id);
    await AuditoriaRepository.registrar({
      empresaId: request.user.empresaId,
      usuarioId: request.user.userId,
      acao: 'SOFT_DELETE_FORNECEDOR',
      tabelaAfetada: 'fornecedores',
      registroId: id,
    });
    return {
      sucesso: true,
      operacao: 'SOFT_DELETE',
      mensagem: 'Fornecedor arquivado com sucesso (Soft Delete).',
    };
  }
);

server.get(
  '/api/compras',
  { preHandler: [authenticate, requireSubscriptionFeature('COMPRAS')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    return ComprasRepository.listar(request.user.empresaId);
  }
);

server.post(
  '/api/compras',
  { preHandler: [authenticate, requireSubscriptionFeature('COMPRAS')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    try {
      const { id: _ignoreId, ...dadosCompra } = (request.body as any) || {};
      const salva = await ComprasRepository.salvar(
        request.user.empresaId,
        request.user.userId,
        dadosCompra
      );
      return reply.status(201).send(salva);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.put(
  '/api/compras/:id',
  { preHandler: [authenticate, requireSubscriptionFeature('COMPRAS')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    const { id } = request.params as { id: string };
    try {
      const salva = await ComprasRepository.salvar(request.user.empresaId, request.user.userId, {
        ...(request.body as any),
        id,
      });
      return salva;
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.delete(
  '/api/compras/:id',
  { preHandler: [authenticate, requireSubscriptionFeature('COMPRAS')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    const { id } = request.params as { id: string };
    await ComprasRepository.softDelete(request.user.empresaId, id);
    return { sucesso: true, operacao: 'SOFT_DELETE' };
  }
);

server.get(
  '/api/clientes',
  { preHandler: [authenticate, requireSubscriptionFeature('CLIENTES')] },
  async (request) => {
    return ClientesRepository.listar(request.user.empresaId);
  }
);

server.post(
  '/api/clientes',
  { preHandler: [authenticate, requireSubscriptionFeature('CLIENTES')] },
  async (request, reply) => {
    try {
      const { id: _ignoreId, ...dadosCliente } = (request.body as any) || {};
      const salvo = await ClientesRepository.salvar(
        request.user.empresaId,
        request.user.userId,
        dadosCliente
      );
      return reply.status(201).send(salvo);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.put(
  '/api/clientes/:id',
  { preHandler: [authenticate, requireSubscriptionFeature('CLIENTES')] },
  async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      const salvo = await ClientesRepository.salvar(request.user.empresaId, request.user.userId, {
        ...(request.body as any),
        id,
      });
      return salvo;
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.delete(
  '/api/clientes/:id',
  { preHandler: [authenticate, requireSubscriptionFeature('CLIENTES')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Apenas o Dono pode excluir/anonimizar clientes.' });
    }
    const { id } = request.params as { id: string };
    await ClientesRepository.softDeleteOuAnonimizar(request.user.empresaId, id);
    return { sucesso: true, operacao: 'SOFT_DELETE_LGPD' };
  }
);

server.get(
  '/api/caixa/fechamentos',
  { preHandler: [authenticate, requireSubscriptionFeature('CAIXA_DESPESAS')] },
  async (request) => {
    return CaixaRepository.listar(request.user.empresaId);
  }
);

server.post(
  '/api/caixa/fechamento',
  { preHandler: [authenticate, requireSubscriptionFeature('CAIXA_DESPESAS')] },
  async (request) => {
    const empresaId = request.user.empresaId;
    const { fundoTrocoInformado, dinheiroContado, observacoes } = (request.body || {}) as any;

    const [vendas, usuario] = await Promise.all([
      VendasRepository.listar(empresaId),
      UsuariosRepository.obterPorIdComHash(empresaId, request.user.userId),
    ]);

    const hoje = new Date().toISOString().substring(0, 10);
    let totalDinheiro = new Decimal(0);
    let totalPix = new Decimal(0);
    let totalDebito = new Decimal(0);
    let totalCredito = new Decimal(0);
    let totalPrazo = new Decimal(0);
    let totalDescontos = new Decimal(0);
    let totalCancelamentos = new Decimal(0);
    let numVendas = 0;

    for (const v of vendas) {
      if (v.dataHoraVenda.startsWith(hoje)) {
        if (v.status === 'CONFIRMADA') {
          numVendas++;
          totalDescontos = totalDescontos.plus(v.valorDesconto || 0);
          if (v.formaPagamento === 'DINHEIRO') totalDinheiro = totalDinheiro.plus(v.valorLiquido);
          if (v.formaPagamento === 'PIX') totalPix = totalPix.plus(v.valorLiquido);
          if (v.formaPagamento === 'DEBITO') totalDebito = totalDebito.plus(v.valorLiquido);
          if (v.formaPagamento === 'CREDITO') totalCredito = totalCredito.plus(v.valorLiquido);
          if (v.formaPagamento === 'A_PRAZO') totalPrazo = totalPrazo.plus(v.valorLiquido);
        } else if (v.status === 'CANCELADA') {
          totalCancelamentos = totalCancelamentos.plus(v.valorLiquido);
        }
      }
    }

    const fundoTroco = roundCurrency(Number(fundoTrocoInformado || 0));
    const contado = roundCurrency(Number(dinheiroContado || 0));
    const { dinheiroEsperado, diferencaQuebra } = calcularQuebraFechamentoCaixa(
      fundoTroco,
      totalDinheiro,
      contado,
      0
    );

    const fechamento = await CaixaRepository.criar(empresaId, {
      usuarioId: request.user.userId,
      usuarioNome: usuario?.nome || 'Usuário',
      dataFechamento: hoje,
      fundoTrocoInformado: fundoTroco,
      totalVendasDinheiro: roundCurrency(totalDinheiro),
      totalVendasPix: roundCurrency(totalPix),
      totalVendasDebito: roundCurrency(totalDebito),
      totalVendasCredito: roundCurrency(totalCredito),
      totalVendasPrazo: roundCurrency(totalPrazo),
      totalSaidasDinheiro: 0,
      totalCancelamentos: roundCurrency(totalCancelamentos),
      totalDescontos: roundCurrency(totalDescontos),
      numeroVendas: numVendas,
      dinheiroEsperado,
      dinheiroContado: contado,
      diferencaQuebra,
      observacoes,
      status: 'FECHADO',
    });

    return { sucesso: true, fechamento };
  }
);

server.get(
  '/api/relatorios/dados-emissao',
  { preHandler: [authenticate, requireSubscriptionFeature('DADOS_EMISSAO')] },
  async (request) => {
    const hoje = new Date().toISOString().substring(0, 10);
    const vendas = await VendasRepository.listar(request.user.empresaId);
    const vendasConfirmadas = vendas.filter((v) => {
      if (v.status !== 'CONFIRMADA') return false;
      if (request.user.role === 'OPERADOR') return v.dataHoraVenda.startsWith(hoje);
      return true;
    });

    return {
      avisoLegal: 'Relatório gerencial. Não é documento fiscal e não substitui a nota fiscal.',
      totalVendas: vendasConfirmadas.length,
      vendas: vendasConfirmadas,
    };
  }
);

server.post(
  '/api/vendas/:id/devolver',
  { preHandler: [authenticate, requireSubscriptionFeature('DEVOLUCOES')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Apenas o Dono pode registrar devoluções.' });
    }
    const { id } = request.params as { id: string };
    const { itensDevolvidos, motivo, formaEstorno } = (request.body || {}) as any;

    const vendas = await VendasRepository.listar(request.user.empresaId);
    const venda = vendas.find((v) => v.id === id);
    if (!venda) return reply.status(404).send({ error: 'Venda não encontrada.' });

    let totalEstornadoDecimal = new Decimal(0);
    const itensProcessados: any[] = [];

    for (const devItem of itensDevolvidos || []) {
      const itemOriginal = venda.itens?.find((i) => i.id === devItem.itemId);
      if (!itemOriginal) continue;
      const qtdDev = Number(devItem.quantidade);
      if (qtdDev <= 0 || qtdDev > itemOriginal.quantidade) {
        return reply
          .status(400)
          .send({ error: `Quantidade devolvida inválida para ${itemOriginal.produtoNome}` });
      }
      const { valorBrutoItem: valorEstornoItem } = calcularTotalItemVenda(
        qtdDev,
        itemOriginal.precoUnitario,
        0
      );
      totalEstornadoDecimal = totalEstornadoDecimal.plus(valorEstornoItem);
      itensProcessados.push({
        itemId: itemOriginal.id,
        produtoId: itemOriginal.produtoId,
        variacaoId: itemOriginal.variacaoId,
        produtoNome: itemOriginal.produtoNome,
        tamanho: itemOriginal.tamanho,
        cor: itemOriginal.cor,
        quantidadeDevolvida: qtdDev,
        precoUnitario: roundCurrency(itemOriginal.precoUnitario),
        custoUnitarioEstorno: roundCurrency(itemOriginal.custoUnitarioMomento),
        valorTotalDevolvido: valorEstornoItem,
      });
    }

    const devolucao = await DevolucoesRepository.criar(
      request.user.empresaId,
      request.user.userId,
      {
        vendaIdOriginal: id,
        motivo: motivo || 'Devolução no balcão',
        valorTotalEstornado: roundCurrency(totalEstornadoDecimal),
        formaEstorno: formaEstorno || 'DINHEIRO',
        itens: itensProcessados,
      }
    );

    return {
      sucesso: true,
      devolucao,
      mensagem: 'Devolução registrada, mercadoria retornada ao estoque e valor estornado.',
    };
  }
);

server.get(
  '/api/contas-receber',
  { preHandler: [authenticate, requireSubscriptionFeature('CONTAS_RECEBER')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Acesso restrito ao Dono.' });
    }
    return TitulosReceberRepository.listar(request.user.empresaId);
  }
);

server.post(
  '/api/contas-receber/:id/baixar',
  { preHandler: [authenticate, requireSubscriptionFeature('CONTAS_RECEBER')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Apenas o Dono pode registrar recebimento de fiado.' });
    }
    const { id } = request.params as { id: string };
    const { valorRecebido, formaPagamento } = (request.body || {}) as any;
    try {
      const titulo = await TitulosReceberRepository.baixar(
        request.user.empresaId,
        request.user.userId,
        id,
        roundCurrency(Number(valorRecebido)),
        formaPagamento || 'DINHEIRO'
      );
      return {
        sucesso: true,
        titulo,
        mensagem: 'Recebimento registrado com sucesso e adicionado ao fluxo de caixa.',
      };
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

async function lerMultipartComCampos(request: FastifyRequest): Promise<{
  buffer: Buffer;
  filename: string;
  fields: Record<string, string>;
} | null> {
  const fields: Record<string, string> = {};
  let buffer: Buffer | null = null;
  let filename = '';

  for await (const part of request.parts()) {
    if (part.type === 'file') {
      buffer = await part.toBuffer();
      filename = part.filename || 'arquivo';
    } else {
      fields[part.fieldname] = String(part.value ?? '');
    }
  }

  if (!buffer) return null;
  return { buffer, filename, fields };
}

server.get(
  '/api/nfe/historico',
  { preHandler: [authenticate, requireSubscriptionFeature('NFE_XML')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Acesso restrito ao Dono.' });
    }
    return NfeRepository.listar(request.user.empresaId);
  }
);

server.post(
  '/api/nfe/importar',
  { preHandler: [authenticate, requireSubscriptionFeature('NFE_XML')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Apenas o Dono pode importar XML de NF-e.' });
    }
    const upload = await lerMultipartComCampos(request);
    if (!upload) return reply.status(400).send({ error: 'Arquivo XML da NF-e não enviado.' });

    try {
      const dadosNfe = extrairDadosNfeXml(upload.buffer.toString('utf-8'));
      const cadastrarNovosProdutos = upload.fields.cadastrarNovosProdutos !== 'false';
      const lancarContasAPagar = upload.fields.lancarContasAPagar !== 'false';
      const margemRaw = Number(upload.fields.margemLucroPadrao);
      const margemLucroPadrao = Number.isFinite(margemRaw) && margemRaw >= 0 ? margemRaw : 50;

      const resultado = await NfeRepository.importarAtomicamente(
        request.user.empresaId,
        request.user.userId,
        dadosNfe,
        { cadastrarNovosProdutos, margemLucroPadrao, lancarContasAPagar }
      );

      await AuditoriaRepository.registrar({
        empresaId: request.user.empresaId,
        usuarioId: request.user.userId,
        acao: 'IMPORTAR_NFE_XML',
        tabelaAfetada: 'nfe_importadas',
        detalhes: `NF-e ${dadosNfe.numeroNfe} (${resultado.itensAtualizados} atualizados, ${resultado.itensCadastrados} novos, ${resultado.contasAPagarGeradas} parcelas)`,
      });

      return {
        sucesso: true,
        nfe: dadosNfe,
        itensAtualizadosNoCatalogo: resultado.itensAtualizados,
        itensCadastradosNoCatalogo: resultado.itensCadastrados,
        itensIgnorados: resultado.itensIgnorados,
        contasAPagarGeradas: resultado.contasAPagarGeradas,
        compraRegistrada: resultado.compraRegistrada,
        itensProcessados: resultado.itensProcessados,
      };
    } catch (err: any) {
      return reply.status(400).send({ error: err.message || 'Erro ao processar XML de NF-e.' });
    }
  }
);

server.post(
  '/api/importacao/inspecionar',
  { preHandler: [authenticate, requireSubscriptionFeature('IMPORTACAO_LOTE')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    const upload = await lerMultipartComCampos(request);
    if (!upload) return reply.status(400).send({ error: 'Arquivo não enviado.' });
    try {
      const tipoRaw = (upload.fields.tipo || 'VENDAS').toUpperCase();
      const tipo: TipoImportacaoPlanilha =
        tipoRaw === 'PRODUTOS' || tipoRaw === 'DESPESAS' ? tipoRaw : 'VENDAS';
      return inspecionarArquivo(upload.buffer, upload.filename, tipo);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.post(
  '/api/importacao/produtos',
  { preHandler: [authenticate, requireSubscriptionFeature('IMPORTACAO_LOTE')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    const upload = await lerMultipartComCampos(request);
    if (!upload) return reply.status(400).send({ error: 'Arquivo não enviado.' });

    try {
      const mapeamento: MapeamentoColunasProduto = upload.fields.mapeamento
        ? JSON.parse(upload.fields.mapeamento)
        : {};
      const atualizarExistentes = upload.fields.atualizarExistentes !== 'false';

      const resultado = processarProdutosComMapeamento(upload.buffer, upload.filename, mapeamento);
      const catalogoAtual = await ProdutosRepository.listar(request.user.empresaId);

      const porCodigo = new Map<string, (typeof catalogoAtual)[number]>();
      const porNome = new Map<string, (typeof catalogoAtual)[number]>();
      for (const p of catalogoAtual) {
        if (p.codigoBarras) porCodigo.set(p.codigoBarras.trim(), p);
        porNome.set(normalizarTextoComparacao(p.nome), p);
      }

      let cadastrados = 0;
      let atualizados = 0;
      const rejeitadas = [...resultado.linhasRejeitadas];

      for (const item of resultado.linhasValidas) {
        try {
          const existente =
            (item.codigoBarras ? porCodigo.get(item.codigoBarras.trim()) : undefined) ||
            porNome.get(normalizarTextoComparacao(item.nome));

          if (existente && atualizarExistentes) {
            const atualizado = await ProdutosRepository.atualizar(
              request.user.empresaId,
              existente.id,
              {
                nome: item.nome,
                categoria: item.categoria,
                codigoBarras: item.codigoBarras || existente.codigoBarras,
                unidade: item.unidade,
                custoUnitario: item.custoUnitario,
                precoVenda: item.precoVenda,
                estoqueAtual: item.estoqueAtual,
                estoqueMinimo: item.estoqueMinimo,
              }
            );
            if (atualizado) {
              porNome.set(normalizarTextoComparacao(atualizado.nome), atualizado);
              if (atualizado.codigoBarras) porCodigo.set(atualizado.codigoBarras, atualizado);
            }
            atualizados++;
          } else {
            const criado = await ProdutosRepository.criar(request.user.empresaId, {
              nome: item.nome,
              categoria: item.categoria,
              codigoBarras: item.codigoBarras,
              unidade: item.unidade,
              custoUnitario: item.custoUnitario,
              precoVenda: item.precoVenda,
              estoqueAtual: item.estoqueAtual,
              estoqueMinimo: item.estoqueMinimo,
              ativo: true,
              possuiVariacoes: false,
            });
            porNome.set(normalizarTextoComparacao(criado.nome), criado);
            if (criado.codigoBarras) porCodigo.set(criado.codigoBarras, criado);
            cadastrados++;
          }
        } catch (err: any) {
          rejeitadas.push({
            linhaOriginal: item.linhaOriginal,
            conteudoLinha: { nome: item.nome },
            motivo: err?.message || 'Erro ao gravar produto no banco de dados.',
          });
        }
      }

      await AuditoriaRepository.registrar({
        empresaId: request.user.empresaId,
        usuarioId: request.user.userId,
        acao: 'IMPORTAR_PLANILHA_PRODUTOS',
        tabelaAfetada: 'produtos',
        detalhes: `Planilha ${upload.filename}: ${cadastrados} novos, ${atualizados} atualizados, ${rejeitadas.length} rejeitados`,
      });

      return {
        sucesso: true,
        importadas: cadastrados + atualizados,
        cadastrados,
        atualizados,
        rejeitadas: rejeitadas.length,
        valorTotal: resultado.valorTotalEstoqueValido,
        linhasRejeitadas: rejeitadas,
      };
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.post(
  '/api/importacao/vendas',
  { preHandler: [authenticate, requireSubscriptionFeature('IMPORTACAO_LOTE')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    const upload = await lerMultipartComCampos(request);
    if (!upload) return reply.status(400).send({ error: 'Arquivo não enviado.' });
    try {
      const mapeamento: MapeamentoColunasVenda = upload.fields.mapeamento
        ? JSON.parse(upload.fields.mapeamento)
        : {};
      const baixarEstoque = upload.fields.baixarEstoque !== 'false';

      const resultado = processarVendasComMapeamento(upload.buffer, upload.filename, mapeamento);
      const catalogoAtual = await ProdutosRepository.listar(request.user.empresaId);

      const porCodigo = new Map<string, (typeof catalogoAtual)[number]>();
      const porNome = new Map<string, (typeof catalogoAtual)[number]>();
      for (const p of catalogoAtual) {
        if (p.codigoBarras) porCodigo.set(p.codigoBarras.trim(), p);
        porNome.set(normalizarTextoComparacao(p.nome), p);
      }

      let importadas = 0;
      let vinculadasCatalogo = 0;
      const rejeitadas = [...resultado.linhasRejeitadas];

      for (const v of resultado.linhasValidas) {
        try {
          const prodEncontrado =
            (v.codigoBarras ? porCodigo.get(v.codigoBarras.trim()) : undefined) ||
            porNome.get(normalizarTextoComparacao(v.identificadorItem));

          const itens = prodEncontrado
            ? [
                {
                  id: `imp-${Date.now()}-${v.linhaOriginal}`,
                  vendaId: '',
                  produtoId: prodEncontrado.id,
                  produtoNome: prodEncontrado.nome,
                  tamanho: v.tamanho,
                  cor: v.cor,
                  quantidade: v.quantidade,
                  precoUnitario: v.valorUnitario,
                  custoUnitarioMomento: prodEncontrado.custoUnitario,
                  valorDesconto: v.desconto,
                  valorTotal: v.valorTotal,
                },
              ]
            : [];

          if (prodEncontrado) vinculadasCatalogo++;

          await VendasRepository.criar(request.user.empresaId, request.user.userId, {
            origem: 'IMPORTACAO',
            status: 'CONFIRMADA',
            dataHoraVenda: v.dataHora,
            baixarEstoque,
            valorBruto: roundCurrency(new Decimal(v.valorTotal).plus(v.desconto)),
            valorDesconto: roundCurrency(v.desconto),
            valorLiquido: roundCurrency(v.valorTotal),
            formaPagamento: v.formaPagamento,
            itens,
          });
          importadas++;
        } catch (err: any) {
          rejeitadas.push({
            linhaOriginal: v.linhaOriginal,
            conteudoLinha: { produto: v.identificadorItem, data: v.dataHora },
            motivo: err?.message || 'Erro ao gravar venda no banco de dados.',
          });
        }
      }

      await AuditoriaRepository.registrar({
        empresaId: request.user.empresaId,
        usuarioId: request.user.userId,
        acao: 'IMPORTAR_PLANILHA_VENDAS',
        tabelaAfetada: 'vendas',
        detalhes: `Planilha ${upload.filename}: ${importadas} vendas importadas (${vinculadasCatalogo} com produto vinculado), ${rejeitadas.length} rejeitadas`,
      });

      return {
        sucesso: true,
        importadas,
        vinculadasCatalogo,
        rejeitadas: rejeitadas.length,
        valorTotal: resultado.totalFaturamentoValido,
        linhasRejeitadas: rejeitadas,
      };
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

server.post(
  '/api/importacao/despesas',
  { preHandler: [authenticate, requireSubscriptionFeature('IMPORTACAO_LOTE')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') return reply.status(403).send({ error: 'Acesso negado.' });
    const upload = await lerMultipartComCampos(request);
    if (!upload) return reply.status(400).send({ error: 'Arquivo não enviado.' });

    try {
      const mapeamento: MapeamentoColunasDespesa = upload.fields.mapeamento
        ? JSON.parse(upload.fields.mapeamento)
        : {};
      const resultado = processarDespesasComMapeamento(upload.buffer, upload.filename, mapeamento);

      let importadas = 0;
      const rejeitadas = [...resultado.linhasRejeitadas];

      for (const d of resultado.linhasValidas) {
        try {
          await DespesasRepository.criar(request.user.empresaId, {
            descricao: d.descricao,
            tipo: d.tipo,
            categoria: d.categoria,
            valor: d.valor,
            dataCompetencia: d.dataCompetencia,
            dataVencimento: d.dataVencimento,
            status: d.status,
            dataPagamento: d.dataPagamento,
          });
          importadas++;
        } catch (err: any) {
          rejeitadas.push({
            linhaOriginal: d.linhaOriginal,
            conteudoLinha: { descricao: d.descricao },
            motivo: err?.message || 'Erro ao gravar despesa no banco de dados.',
          });
        }
      }

      await AuditoriaRepository.registrar({
        empresaId: request.user.empresaId,
        usuarioId: request.user.userId,
        acao: 'IMPORTAR_PLANILHA_DESPESAS',
        tabelaAfetada: 'despesas',
        detalhes: `Planilha ${upload.filename}: ${importadas} despesas importadas, ${rejeitadas.length} rejeitadas`,
      });

      return {
        sucesso: true,
        importadas,
        rejeitadas: rejeitadas.length,
        valorTotal: resultado.totalDespesasValido,
        linhasRejeitadas: rejeitadas,
      };
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

// -------------------------------------------------------------
// INDICADORES, ALERTAS, DRE E PRECIFICAÇÃO (com bloqueio por plano)
// -------------------------------------------------------------

server.get(
  '/api/indicadores',
  { preHandler: [authenticate, requireSubscriptionFeature('DASHBOARD_ESSENCIAL')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Acesso restrito ao Dono.' });
    }
    const empresaId = request.user.empresaId;
    const [empresa, vendas, despesas, produtos, titulos] = await Promise.all([
      EmpresasRepository.obterPorId(empresaId),
      VendasRepository.listar(empresaId),
      DespesasRepository.listar(empresaId),
      ProdutosRepository.listar(empresaId),
      TitulosReceberRepository.listar(empresaId),
    ]);

    const hoje = new Date();
    const inicioMes = new Date(hoje.getUTCFullYear(), hoje.getUTCMonth(), 1).toISOString();
    const fimMes = new Date(hoje.getUTCFullYear(), hoje.getUTCMonth() + 1, 0, 23, 59, 59).toISOString();
    const contasReceberAbertasTotal = titulos
      .filter((t) => t.status !== 'PAGO_TOTAL')
      .reduce((acc, t) => new Decimal(acc).plus(t.saldoRestante).toNumber(), 0);

    return calcularIndicadores({
      vendas,
      despesas,
      produtos,
      saldoInicialCaixa: empresa?.saldoInicialCaixa ?? 0,
      diasFuncionamentoMes: empresa?.diasFuncionamentoMes ?? 26,
      retiradaMensalDono: empresa?.retiradaMensalDono,
      periodoInicio: inicioMes,
      periodoFim: fimMes,
      contasReceberAbertasTotal,
      depreciacaoMensal: empresa?.depreciacaoMensal,
      aliquotaImpostoLucro: empresa?.aliquotaImpostoLucro,
    });
  }
);

server.get(
  '/api/alertas',
  { preHandler: [authenticate, requireSubscriptionFeature('DASHBOARD_ESSENCIAL')] },
  async (request) => {
    const empresaId = request.user.empresaId;
    const [empresa, vendas, despesas, produtos] = await Promise.all([
      EmpresasRepository.obterPorId(empresaId),
      VendasRepository.listar(empresaId),
      DespesasRepository.listar(empresaId),
      ProdutosRepository.listar(empresaId),
    ]);

    const hoje = new Date();
    const inicioMes = new Date(hoje.getUTCFullYear(), hoje.getUTCMonth(), 1).toISOString();
    const fimMes = new Date(hoje.getUTCFullYear(), hoje.getUTCMonth() + 1, 0, 23, 59, 59).toISOString();
    const indicadores = calcularIndicadores({
      vendas,
      despesas,
      produtos,
      saldoInicialCaixa: empresa?.saldoInicialCaixa ?? 0,
      diasFuncionamentoMes: empresa?.diasFuncionamentoMes ?? 26,
      retiradaMensalDono: empresa?.retiradaMensalDono,
      periodoInicio: inicioMes,
      periodoFim: fimMes,
    });

    return avaliarAlertas({
      produtos,
      indicadoresAtuais: indicadores,
      limiteDescontoDonoPercentual: empresa?.limiteDescontoOperador ?? 10,
      diasDecorridosMes: hoje.getUTCDate(),
      totalDiasMes: 30,
    });
  }
);

server.get(
  '/api/dre',
  { preHandler: [authenticate, requireSubscriptionFeature('DRE_GERENCIAL')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Acesso restrito ao Dono.' });
    }
    const empresaId = request.user.empresaId;
    const [empresa, vendas, despesas] = await Promise.all([
      EmpresasRepository.obterPorId(empresaId),
      VendasRepository.listar(empresaId),
      DespesasRepository.listar(empresaId),
    ]);

    const hoje = new Date();
    const mesAtual = `${hoje.getUTCFullYear()}-${String(hoje.getUTCMonth() + 1).padStart(2, '0')}`;
    const mesAnteriorDate = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - 1, 1));
    const mesAnterior = `${mesAnteriorDate.getUTCFullYear()}-${String(mesAnteriorDate.getUTCMonth() + 1).padStart(2, '0')}`;

    return calcularDreGerencial({
      vendasAtual: vendas.filter((v) => v.dataHoraVenda.startsWith(mesAtual)),
      despesasAtual: despesas.filter((d) => d.dataCompetencia.startsWith(mesAtual)),
      vendasAnterior: vendas.filter((v) => v.dataHoraVenda.startsWith(mesAnterior)),
      despesasAnterior: despesas.filter((d) => d.dataCompetencia.startsWith(mesAnterior)),
      retiradaMensalDono: empresa?.retiradaMensalDono,
      depreciacaoMensal: empresa?.depreciacaoMensal,
      jurosMensais: empresa?.jurosMensais,
      aliquotaImpostoLucro: empresa?.aliquotaImpostoLucro,
    });
  }
);

server.post(
  '/api/precificacao/calcular',
  { preHandler: [authenticate, requireSubscriptionFeature('PRECIFICACAO')] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Acesso restrito ao Dono.' });
    }
    try {
      return calcularPrecificacao(request.body as ParametrosPrecificacao);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

// -------------------------------------------------------------
// SALVAGUARDA CONTRA EXCLUSÃO DESTRUTIVA (REGRA 1 — 3 ETAPAS)
// -------------------------------------------------------------

server.post(
  '/api/security/destructive-action/challenge',
  { preHandler: [authenticate] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Operações destrutivas exigem privilégio exclusivo de DONO.' });
    }
    const parsed = challengeRequestSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.issues[0].message });

    const { recurso, recursoId } = parsed.data;
    const desafio = criarDesafioExclusao(
      request.user.empresaId,
      request.user.userId,
      recurso,
      recursoId,
      `${recurso} (${recursoId})`,
      0
    );

    return {
      sucesso: true,
      mensagem: 'Desafio de salvaguarda destrutiva iniciado (Etapa 1/3). Recomendamos Soft Delete.',
      desafio,
    };
  }
);

server.post(
  '/api/security/destructive-action/verify',
  { preHandler: [authenticate] },
  async (request, reply) => {
    if (request.user.role !== 'DONO') {
      return reply.status(403).send({ error: 'Operações destrutivas exigem privilégio exclusivo de DONO.' });
    }
    const parsed = verifyRequestSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.issues[0].message });

    const usuario = await UsuariosRepository.obterPorIdComHash(
      request.user.empresaId,
      request.user.userId
    );
    if (!usuario) return reply.status(401).send({ error: 'Usuário não localizado.' });

    const executarSoftDelete = async () => {
      if (parsed.data.recurso === 'PRODUTO') {
        await ProdutosRepository.softDelete(request.user.empresaId, parsed.data.recursoId);
      } else if (parsed.data.recurso === 'DESPESA') {
        await DespesasRepository.softDelete(request.user.empresaId, parsed.data.recursoId);
      } else if (parsed.data.recurso === 'COMPRA') {
        await ComprasRepository.softDelete(request.user.empresaId, parsed.data.recursoId);
      } else if (parsed.data.recurso === 'CLIENTE') {
        await ClientesRepository.softDeleteOuAnonimizar(request.user.empresaId, parsed.data.recursoId);
      }
      await AuditoriaRepository.registrar({
        empresaId: request.user.empresaId,
        usuarioId: request.user.userId,
        acao: `SALVAGUARDA_${parsed.data.recurso}`,
        tabelaAfetada: parsed.data.recurso.toLowerCase(),
        registroId: parsed.data.recursoId,
        detalhes: parsed.data.justificativa || 'Arquivado via Soft Delete.',
      });
    };

    try {
      return await processarDesafioExclusao(
        parsed.data as DestructiveActionRequest,
        request.user.empresaId,
        request.user.userId,
        usuario.senhaHash,
        executarSoftDelete,
        executarSoftDelete
      );
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  }
);

// -------------------------------------------------------------
// ASSINATURAS, TRIAL 30 DIAS, CHECKOUT (MENSAL/ANUAL) E WEBHOOK STRIPE
// -------------------------------------------------------------

server.get('/api/assinatura', { preHandler: [authenticate] }, async (request, reply) => {
  if (request.user.role === 'OPERADOR') {
    return reply.status(403).send({ error: 'Apenas o Dono pode consultar a assinatura da empresa.' });
  }

  const empresaId = request.user.empresaId;
  const [assinatura, faturas] = await Promise.all([
    AssinaturasRepository.obterPorEmpresa(empresaId),
    AssinaturasRepository.listarFaturas(empresaId),
  ]);

  if (assinatura && assinatura.status === 'TRIAL' && assinatura.avaliacao?.statusEfetivo === 'TRIAL_EXPIRADO') {
    await AssinaturasRepository.marcarTrialExpirado(empresaId);
    assinatura.status = 'TRIAL_EXPIRADO';
  }

  return {
    assinatura,
    faturas,
    catalogoPlanos: CATALOGO_PLANOS_ALTHUS,
    gatewayConectado: isStripeConfigured(),
    billingLiveEnabled: isBillingLiveEnabled(),
  };
});

server.post('/api/assinatura/checkout', { preHandler: [authenticate] }, async (request, reply) => {
  if (request.user.role !== 'DONO') {
    return reply.status(403).send({ error: 'Apenas o Dono pode contratar ou alterar o plano.' });
  }

  const parsed = checkoutAssinaturaSchema.safeParse(request.body);
  if (!parsed.success) return reply.status(400).send({ error: parsed.error.issues[0].message });

  const { plano, periodicidade } = parsed.data;
  const empresaId = request.user.empresaId;
  const clientBaseUrl = (process.env.CLIENT_URL || 'https://app.althus.com.br').replace(/\/+$/, '');

  const [usuario, assinaturaAtual] = await Promise.all([
    UsuariosRepository.obterPorIdComHash(empresaId, request.user.userId),
    AssinaturasRepository.obterPorEmpresa(empresaId),
  ]);

  // Marco 1 (antes da ativação do Stripe Live): não simula ativação paga gratuita em produção
  if (!isBillingLiveEnabled()) {
    const valor = obterValorPlano(plano, periodicidade);
    return reply.status(200).send({
      sucesso: true,
      modo: 'MARCO_1_AGUARDANDO_STRIPE_LIVE',
      plano,
      periodicidade,
      valorCobranca: valor,
      mensagem: `Você está no período de teste grátis de 30 dias com todas as funcionalidades liberadas. O pagamento do Plano ${plano} (${periodicidade === 'ANUAL' ? `${formatBRL(valor)}/ano` : `${formatBRL(valor)}/mês`}) será habilitado antes do fim do seu teste.`,
    });
  }

  try {
    const sessao = await criarSessaoCheckoutStripe({
      empresaId,
      emailDono: usuario?.email || '',
      plano,
      periodicidade,
      stripeCustomerId: assinaturaAtual?.stripeCustomerId,
      trialEndIso: assinaturaAtual?.status === 'TRIAL' ? assinaturaAtual.trialFim : undefined,
      successUrl: `${clientBaseUrl}/?tab=assinatura&checkout=sucesso&plano=${plano}&ciclo=${periodicidade}`,
      cancelUrl: `${clientBaseUrl}/?tab=assinatura&checkout=cancelado`,
    });

    return reply.status(200).send({
      sucesso: true,
      modo: 'STRIPE_LIVE',
      checkoutUrl: sessao.checkoutUrl,
      sessionId: sessao.sessionId,
      plano,
      periodicidade,
      valorCobranca: sessao.valorCobranca,
    });
  } catch (err: any) {
    if (err instanceof GatewayAuthError) return reply.status(err.statusCode).send({ error: err.message });
    if (err instanceof GatewayRequestError) return reply.status(err.statusCode).send({ error: err.message });
    return reply.status(502).send({ error: 'Falha ao iniciar sessão de checkout no gateway.' });
  }
});

server.post('/api/assinatura/portal', { preHandler: [authenticate] }, async (request, reply) => {
  if (request.user.role !== 'DONO') {
    return reply.status(403).send({ error: 'Apenas o Dono pode acessar o portal de cobrança.' });
  }

  const empresaId = request.user.empresaId;
  const clientBaseUrl = (process.env.CLIENT_URL || 'https://app.althus.com.br').replace(/\/+$/, '');
  const assinaturaAtual = await AssinaturasRepository.obterPorEmpresa(empresaId);

  if (!isBillingLiveEnabled() || !assinaturaAtual?.stripeCustomerId) {
    return reply.status(400).send({
      error:
        'O Portal de Cobrança fica disponível após a ativação da assinatura no gateway de pagamentos.',
    });
  }

  try {
    const portal = await criarSessaoPortalStripe({
      stripeCustomerId: assinaturaAtual.stripeCustomerId,
      returnUrl: `${clientBaseUrl}/?tab=assinatura`,
    });
    return {
      sucesso: true,
      modo: 'STRIPE_LIVE',
      portalUrl: portal.portalUrl,
      sessionId: portal.sessionId,
    };
  } catch (err: any) {
    if (err instanceof GatewayAuthError) return reply.status(err.statusCode).send({ error: err.message });
    if (err instanceof GatewayRequestError) return reply.status(err.statusCode).send({ error: err.message });
    return reply.status(502).send({ error: 'Falha ao abrir o portal de cobrança.' });
  }
});

// Webhook Assinado do Stripe (Escopo isolado com rawBody preservado + idempotência no banco)
await server.register(async (webhookScope) => {
  webhookScope.addContentTypeParser(
    'application/json',
    { parseAs: 'string' },
    (req, body, done) => {
      try {
        (req as any).rawBody = body;
        const json = body ? JSON.parse(body as string) : {};
        done(null, json);
      } catch (err: any) {
        done(err, undefined);
      }
    }
  );

  webhookScope.post('/api/webhooks/billing', async (request, reply) => {
    const rawBody = String((request as any).rawBody || '');
    const signatureHeader = request.headers['stripe-signature'] as string | undefined;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    const verificacao = verificarAssinaturaWebhookStripe(rawBody, signatureHeader, webhookSecret);
    if (!verificacao.valido) {
      return reply.status(401).send({ error: verificacao.motivo || 'Assinatura de webhook inválida.' });
    }

    const evento = request.body as any;
    const stripeEventId = String(evento?.id || '');
    const tipoEvento = String(evento?.type || '');
    const obj = evento?.data?.object || {};

    let empresaId = String(
      obj?.metadata?.empresa_id ||
        obj?.subscription_details?.metadata?.empresa_id ||
        obj?.client_reference_id ||
        ''
    );

    if (!empresaId) {
      const resolved = await AssinaturasRepository.resolverEmpresaPorStripe(
        obj?.customer ? String(obj.customer) : undefined,
        obj?.subscription
          ? String(obj.subscription)
          : tipoEvento.startsWith('customer.subscription.') && obj?.id
            ? String(obj.id)
            : undefined
      );
      if (resolved) empresaId = resolved;
    }

    if (!empresaId) {
      return reply.status(200).send({ received: true, ignored: true, motivo: 'empresa_id ausente.' });
    }

    // Idempotência via tabela webhook_eventos_processados
    const ehNovo = await AssinaturasRepository.registrarEventoWebhookIdempotente(
      stripeEventId,
      tipoEvento,
      empresaId
    );
    if (!ehNovo) {
      return reply.status(200).send({ received: true, duplicate: true });
    }

    const priceId = obj?.items?.data?.[0]?.price?.id ? String(obj.items.data[0].price.id) : undefined;
    const resolvidoPorPrice = resolverPlanoPorPriceId(priceId);

    const planoMetadata = String(
      obj?.metadata?.plano || obj?.subscription_details?.metadata?.plano || ''
    ).toUpperCase();
    const planoValido: PlanoAssinatura =
      resolvidoPorPrice?.plano ||
      (planoMetadata === 'ESSENCIAL' || planoMetadata === 'ENTERPRISE' ? planoMetadata : 'PROFISSIONAL');

    const perMetadata = String(
      obj?.metadata?.periodicidade || obj?.subscription_details?.metadata?.periodicidade || ''
    ).toUpperCase();
    const periodicidadeValida: PeriodicidadePlano =
      resolvidoPorPrice?.periodicidade ||
      (perMetadata === 'ANUAL' || obj?.items?.data?.[0]?.price?.recurring?.interval === 'year'
        ? 'ANUAL'
        : 'MENSAL');

    let statusAssinatura: StatusAssinatura = 'ATIVA';
    let faturaStatus: 'PAGA' | 'PENDENTE' | 'VENCIDA' | 'CANCELADA' | null = null;
    let valorCobranca: number | undefined;
    let gracePeriodFim: string | null | undefined;

    try {
      if (tipoEvento === 'customer.subscription.trial_will_end') {
        const empresa = await EmpresasRepository.obterPorId(empresaId);
        const emailCliente = obj?.customer_email ? String(obj.customer_email) : '';
        if (empresa && emailCliente) {
          await EmailService.enviarAvisoFimTrial({
            email: emailCliente,
            nome: 'Gestor',
            nomeFantasia: empresa.nomeFantasia,
            diasRestantes: 3,
            trialFimIso: obj?.trial_end
              ? new Date(Number(obj.trial_end) * 1000).toISOString()
              : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
          });
        }
        return reply.status(200).send({ received: true, evento: tipoEvento });
      }

      if (tipoEvento === 'invoice.paid') {
        statusAssinatura = 'ATIVA';
        faturaStatus = 'PAGA';
        gracePeriodFim = null;
        valorCobranca = converterCentavosGateway(obj?.amount_paid ?? 0);
      } else if (tipoEvento === 'invoice.payment_failed') {
        statusAssinatura = 'ATRASADA';
        faturaStatus = 'VENCIDA';
        gracePeriodFim = new Date(
          Date.now() + CARENCIA_INADIMPLENCIA_DIAS * 24 * 60 * 60 * 1000
        ).toISOString();
        valorCobranca = converterCentavosGateway(obj?.amount_due ?? obj?.amount_paid ?? 0);
        const empresa = await EmpresasRepository.obterPorId(empresaId);
        if (empresa && obj?.customer_email) {
          await EmailService.enviarAlertaFalhaPagamento({
            email: String(obj.customer_email),
            nomeFantasia: empresa.nomeFantasia,
          });
        }
      } else if (tipoEvento === 'customer.subscription.deleted') {
        statusAssinatura = 'CANCELADA';
      } else if (
        tipoEvento === 'customer.subscription.created' ||
        tipoEvento === 'customer.subscription.updated'
      ) {
        const st = String(obj?.status || '');
        if (st === 'trialing') statusAssinatura = 'TRIAL';
        else if (st === 'active') {
          statusAssinatura = 'ATIVA';
          gracePeriodFim = null;
        } else if (st === 'past_due') {
          statusAssinatura = 'ATRASADA';
          gracePeriodFim = new Date(
            Date.now() + CARENCIA_INADIMPLENCIA_DIAS * 24 * 60 * 60 * 1000
          ).toISOString();
        } else if (st === 'unpaid' || st === 'paused') statusAssinatura = 'SUSPENSA';
        else if (st === 'canceled') statusAssinatura = 'CANCELADA';

        const unitAmount = obj?.items?.data?.[0]?.price?.unit_amount;
        if (unitAmount !== undefined && unitAmount !== null) {
          valorCobranca = converterCentavosGateway(unitAmount);
        }
      } else if (tipoEvento === 'checkout.session.completed') {
        statusAssinatura = obj?.payment_status === 'no_payment_required' ? 'TRIAL' : 'ATIVA';
        if (obj?.amount_total !== undefined && obj?.amount_total !== null && obj.amount_total > 0) {
          valorCobranca = converterCentavosGateway(obj.amount_total);
        }
      } else {
        return reply.status(200).send({ received: true, ignored: true });
      }
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }

    const agora = new Date();
    const competencia = `${agora.getUTCFullYear()}-${String(agora.getUTCMonth() + 1).padStart(2, '0')}`;
    const proximoVencimento = obj?.current_period_end
      ? new Date(Number(obj.current_period_end) * 1000).toISOString().substring(0, 10)
      : new Date(Date.now() + (periodicidadeValida === 'ANUAL' ? 365 : 30) * 24 * 60 * 60 * 1000)
          .toISOString()
          .substring(0, 10);

    const metodoPagamento = obj?.payment_method_types?.includes('pix') ? 'PIX' : 'CARTAO';
    const valorBase = valorCobranca ?? obterValorPlano(planoValido, periodicidadeValida);
    const valorMensalNormalizado = calcularMrrMensalizado(valorBase, periodicidadeValida);

    const faturaPayload = faturaStatus
      ? {
          empresaId,
          competencia,
          valor: valorBase,
          vencimento: obj?.due_date
            ? new Date(Number(obj.due_date) * 1000).toISOString().substring(0, 10)
            : agora.toISOString().substring(0, 10),
          status: faturaStatus,
          dataPagamento: faturaStatus === 'PAGA' ? agora.toISOString() : undefined,
          metodoPagamento,
          stripeInvoiceId: obj?.id ? String(obj.id) : undefined,
          faturaUrl: obj?.hosted_invoice_url ? String(obj.hosted_invoice_url) : undefined,
        }
      : undefined;

    await AssinaturasRepository.sincronizarEventoWebhook(
      {
        empresaId,
        plano: planoValido,
        periodicidade: periodicidadeValida,
        status: statusAssinatura,
        valorMensal: valorMensalNormalizado,
        valorCobranca: valorBase,
        metodoPagamento,
        proximoVencimento,
        trialFim: obj?.trial_end ? new Date(Number(obj.trial_end) * 1000).toISOString() : undefined,
        gracePeriodFim,
        cancelAtPeriodEnd:
          obj?.cancel_at_period_end !== undefined ? Boolean(obj.cancel_at_period_end) : undefined,
        stripeCustomerId: obj?.customer ? String(obj.customer) : undefined,
        stripeSubscriptionId: obj?.subscription
          ? String(obj.subscription)
          : tipoEvento.startsWith('customer.subscription.') && obj?.id
            ? String(obj.id)
            : undefined,
        stripePriceId: priceId,
      },
      faturaPayload
    );

    return reply.status(200).send({ received: true, evento: tipoEvento, statusAssinatura });
  });
});

// -------------------------------------------------------------
// FOUNDER SAAS METRICS (100% Agregado Real do PostgreSQL)
// -------------------------------------------------------------

server.get('/api/founder/metricas', { preHandler: [authenticate] }, async (request, reply) => {
  if (request.user.role !== 'FOUNDER') {
    return reply.status(403).send({ error: 'Acesso restrito ao perfil FOUNDER.' });
  }

  const query = request.query as { investimentoMarketing?: string };
  const investimentoMkt =
    query?.investimentoMarketing !== undefined && query.investimentoMarketing !== ''
      ? Number(query.investimentoMarketing)
      : null;

  const resumo = await AssinaturasRepository.listarResumoFounder();
  const cancelamentos = resumo.assinaturas.filter((a) => a.status === 'CANCELADA').length;
  const ativas = resumo.assinaturas.filter((a) => a.status === 'ATIVA').length;

  const { calcularMetricasFounderSaaS } = await import('@althus/shared');
  const metricas = calcularMetricasFounderSaaS({
    empresas: resumo.assinaturas,
    cancelamentosNoPeriodo: cancelamentos,
    investimentoMarketingPeriodo: Number.isFinite(investimentoMkt as number) ? investimentoMkt : null,
    novosClientesNoPeriodo: Math.max(1, ativas),
    dauCount: resumo.dauCount,
    mauCount: resumo.mauCount,
  });

  return {
    ...metricas,
    resumoTrials: {
      emTrialAtivo: resumo.totalEmpresasTrial,
      trialExpirado: resumo.totalEmpresasTrialExpirado,
      pagantesAtivos: ativas,
    },
  };
});

// Endpoint protegido para execução do cron diário de trials (além do intervalo interno)
server.post('/api/internal/cron/trials', async (request, reply) => {
  const cronSecret = process.env.CRON_SECRET;
  const provided = request.headers['x-cron-secret'];
  if (!cronSecret || provided !== cronSecret) {
    return reply.status(401).send({ error: 'Não autorizado.' });
  }
  const resultado = await executarCicloDiarioTrials();
  return { sucesso: true, ...resultado };
});

// Endpoint de Diagnóstico de Conexão com o Supabase (Pooler & DB)
server.get('/api/health/supabase', async (_request, reply) => {
  const status = await testSupabaseConnection();
  if (!status.ok) {
    server.log.error({ event: 'supabase_health_failed', reason: status.message });
  }
  return reply.status(status.ok ? 200 : 503).send({
    ...status,
    billingLiveEnabled: isBillingLiveEnabled(),
    emailProviderConfigured: isEmailProviderConfigured(),
  });
});

// Agendador diário interno (executa a cada 12 horas para expirar trials vencidos e enviar lembretes)
if (isDatabaseConfigured()) {
  const DOZE_HORAS_MS = 12 * 60 * 60 * 1000;
  setInterval(() => {
    executarCicloDiarioTrials().catch((err) => {
      server.log.warn({ event: 'trial_scheduler_error', message: err.message });
    });
  }, DOZE_HORAS_MS).unref();
}

const PORT = Number(process.env.PORT) || 3333;
const HOST = process.env.API_HOST || '0.0.0.0';

try {
  await server.listen({ port: PORT, host: HOST });
  server.log.info(
    {
      event: 'server_start',
      port: PORT,
      billingLiveEnabled: isBillingLiveEnabled(),
      emailConfigured: isEmailProviderConfigured(),
    },
    `ALTHUS SERVER iniciado na porta ${PORT}`
  );
} catch (err) {
  server.log.error(err);
  process.exit(1);
}
