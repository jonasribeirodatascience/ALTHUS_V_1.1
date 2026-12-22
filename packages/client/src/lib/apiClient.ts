/**
 * ALTHUS by DATALIS — Cliente HTTP Centralizado (@althus/client)
 *
 * Conformidade Estrita:
 * - Utiliza Cookie HttpOnly/Secure/SameSite via credentials: 'include' (sem token em localStorage)
 * - Valida protocolo HTTPS obrigatório fora de localhost
 * - Trata explicitamente 401 (sessão expirada), 402 (trial expirado/paywall) e 403 (upgrade de plano)
 * - Nunca faz console.log de payloads financeiros em produção
 */

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    message: string,
    code?: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getApiBaseUrl(): string {
  const isBrowserProd =
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  const envUrl = ((import.meta as any).env?.VITE_API_URL as string | undefined)?.trim();
  if (envUrl) {
    const trimmed = envUrl.replace(/\/+$/, '').replace(/\/api$/i, '');
    const isLocalTarget =
      trimmed.startsWith('http://localhost') || trimmed.startsWith('http://127.0.0.1');

    // Se o app está rodando em domínio público (produção), ignora qualquer VITE_API_URL apontando para localhost
    if (isBrowserProd && isLocalTarget) {
      return 'https://api.althus.site';
    }

    if (!isLocalTarget && !trimmed.startsWith('https://')) {
      throw new Error('Configuração insegura: a comunicação com a API exige protocolo HTTPS.');
    }
    return trimmed;
  }

  if (isBrowserProd) {
    const host = window.location.hostname.toLowerCase();
    if (
      host === 'app.althus.site' ||
      host === 'althus.site' ||
      host === 'www.althus.site' ||
      host.endsWith('.vercel.app')
    ) {
      return 'https://api.althus.site';
    }
  }

  return '';
}

export async function apiRequest<T = any>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    formData?: FormData;
  } = {}
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const headers: Record<string, string> = {};
  let payload: BodyInit | undefined;

  if (options.formData) {
    payload = options.formData;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(options.body);
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    credentials: 'include',
    headers,
    body: payload,
  });

  const data = (await response.json().catch(() => ({}))) as any;

  if (!response.ok) {
    const message =
      data?.error ||
      (response.status === 401
        ? 'Sessão expirada. Faça login novamente.'
        : response.status === 402
          ? 'Período de teste encerrado ou assinatura inativa.'
          : response.status === 403
            ? 'Você não tem permissão ou seu plano atual não inclui esta funcionalidade.'
            : `Erro na requisição (HTTP ${response.status}).`);

    throw new ApiError(response.status, message, data?.code, data);
  }

  return data as T;
}

