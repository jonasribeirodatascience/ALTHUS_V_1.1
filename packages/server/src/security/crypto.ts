/**
 * ALTHUS by DATALIS — Módulo de Criptografia e Segurança (ADR-002 / LGPD)
 * Implementa encriptação de CPF/CNPJ (AES-256-GCM) e Índice Cego (HMAC-SHA256)
 */

import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const TAG_LENGTH = 16;

// Recupera a chave de 32 bytes (256 bits) ou gera fallback para dev
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY
  ? Buffer.from(process.env.ENCRYPTION_KEY, 'hex')
  : crypto.createHash('sha256').update(process.env.JWT_SECRET || 'althus-dev-secret-key-32b').digest();

const BLIND_INDEX_PEPPER = process.env.BLIND_INDEX_PEPPER || 'althus-pepper-secret-key-salt';

/**
 * Criptografa dado sensível (CPF/CNPJ) com AES-256-GCM
 */
export function encryptSensitive(plainText: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  
  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const tag = cipher.getAuthTag();
  
  // Retorna formato: iv:tag:encrypted (todos em hex)
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
}

/**
 * Descriptografa dado sensível com AES-256-GCM
 */
export function decryptSensitive(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Payload criptográfico em formato inválido.');
  }

  const iv = Buffer.from(parts[0], 'hex');
  const tag = Buffer.from(parts[1], 'hex');
  const encryptedText = parts[2];

  const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  decipher.setAuthTag(tag);

  let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

/**
 * Gera o Índice Cego (Blind Index) do documento usando HMAC-SHA256 (ADR-002)
 * Permite busca e verificação de duplicidade por tenant sem salvar em texto claro.
 */
export function generateBlindIndex(doc: string): string {
  const cleanDoc = doc.replace(/\D/g, '');
  return crypto.createHmac('sha256', BLIND_INDEX_PEPPER).update(cleanDoc).digest('hex');
}

/**
 * Validação fail-fast de segredos criptográficos obrigatórios em produção (Regra 3).
 */
export function assertProductionSecurityEnv(): void {
  if (process.env.NODE_ENV !== 'production') return;

  const missing: string[] = [];
  const jwt = (process.env.JWT_SECRET || '').trim();
  const enc = (process.env.ENCRYPTION_KEY || '').trim();
  const pepper = (process.env.BLIND_INDEX_PEPPER || '').trim();

  if (jwt.length < 32 || jwt.includes('super-secret-jwt-key')) {
    missing.push('JWT_SECRET (mínimo 32 caracteres aleatórios)');
  }
  if (!/^[0-9a-fA-F]{64}$/.test(enc) || enc.startsWith('0123456789abcdef')) {
    missing.push('ENCRYPTION_KEY (64 caracteres hex = 32 bytes AES-256)');
  }
  if (pepper.length < 32 || pepper.includes('pepper-secret-key')) {
    missing.push('BLIND_INDEX_PEPPER (mínimo 32 caracteres aleatórios)');
  }

  if (missing.length > 0) {
    throw new Error(
      `Falha de segurança na inicialização (produção): configure variáveis criptográficas seguras: ${missing.join(', ')}`
    );
  }
}

/**
 * Hash SHA-256 determinístico para tokens de verificação de e-mail, reset de senha e IPs
 */
export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/**
 * Gera token aleatório criptograficamente seguro em hexadecimal
 */
export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Hash seguro de senha com bcrypt
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

/**
 * Validação de senha com bcrypt
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
