import type { ProxyResult, SupabaseProxyConfig } from '../types.ts';
import { MENSAJES_ERROR_USUARIO } from '../../shared/mensajesError.ts';

export interface ValidacionPeticionResult {
  esValida: boolean;
  headers: Headers;
}

function crearHeadersBase(allowedOrigin: string): Headers {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  });

  if (allowedOrigin) {
    headers.set('Access-Control-Allow-Origin', allowedOrigin);
    headers.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization, apikey');
  }

  return headers;
}

function esOrigenAutorizado(req: Request, allowedOrigin: string): boolean {
  const origin = req.headers.get('origin') ?? '';
  const referer = req.headers.get('referer') ?? '';
  const secFetchSite = req.headers.get('sec-fetch-site') ?? '';

  if (secFetchSite === 'same-origin') {
    return true;
  }

  if (!allowedOrigin) {
    return false;
  }

  return origin === allowedOrigin || referer.startsWith(allowedOrigin);
}

export function ValidacionPeticion(req: Request): ValidacionPeticionResult {
  const allowedOrigin = process.env.ALLOWED_ORIGIN?.trim() ?? '';

  const headers = crearHeadersBase(allowedOrigin);

  if (req.method === 'OPTIONS') {
    return {
      esValida: true,
      headers,
    };
  }

  return {
    esValida: esOrigenAutorizado(req, allowedOrigin),
    headers,
  };
}

export const REFRESH_COOKIE_NAME = 'icup_refresh_token';
const REFRESH_COOKIE_MAX_AGE_SECONDS = 2_592_000; // 30 días

export function obtenerAuthConfig(): SupabaseProxyConfig {
  const supabaseUrl = process.env.API_BASE_URL?.trim() ?? '';
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim() ?? '';

  if (!supabaseUrl || !anonKey) {
    return { supabaseUrl: '', anonKey: '' };
  }

  return { supabaseUrl, anonKey };
}

export function leerCookie(req: Request, nombre: string): string | null {
  const cookieHeader = req.headers.get('cookie');
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) {
      continue;
    }
    const key = part.slice(0, eqIndex).trim();
    if (key === nombre) {
      const rawValue = part.slice(eqIndex + 1).trim();
      if (!rawValue) {
        return null;
      }
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }

  return null;
}

export function construirCookieRefresh(token: string, req: Request): string {
  const isHttps = new URL(req.url).protocol === 'https:';
  const parts = [
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api',
    `Max-Age=${REFRESH_COOKIE_MAX_AGE_SECONDS}`,
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function construirCookieBorrado(req: Request): string {
  const isHttps = new URL(req.url).protocol === 'https:';
  const parts = [
    `${REFRESH_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function obtenerProxyConfig(): SupabaseProxyConfig {
  const supabaseUrl = process.env.API_BASE_URL?.trim() ?? '';
  const anonKey =
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    '';

  return { supabaseUrl, anonKey };
}

export function extraerBearerToken(req: Request): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader) {
    return null;
  }
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const token = match?.[1]?.trim() ?? '';
  return token.length > 0 ? token : null;
}

export function responderError(
  status: number,
  code: string,
  message: string,
  headers: Headers,
): Response {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers,
  });
}

export function responderResultadoProxy<T>(
  resultado: ProxyResult<T>,
  headers: Headers,
): Response {
  if (!resultado.ok) {
    return responderError(
      resultado.error.status,
      resultado.error.code,
      resultado.error.message,
      headers,
    );
  }
  return new Response(JSON.stringify(resultado.data), {
    status: resultado.status,
    headers,
  });
}

export interface ContextoAutenticado {
  headers: Headers;
  accessToken: string;
  config: SupabaseProxyConfig;
}

export function validarPeticionAutenticada(
  req: Request,
  metodosPermitidos: readonly string[],
): { ok: true; ctx: ContextoAutenticado } | { ok: false; response: Response } {
  const { esValida, headers } = ValidacionPeticion(req);

  if (req.method === 'OPTIONS') {
    headers.set('Allow', [...metodosPermitidos, 'OPTIONS'].join(', '));
    return { ok: false, response: new Response(null, { status: 204, headers }) };
  }

  if (!esValida) {
    return {
      ok: false,
      response: responderError(
        403,
        'ORIGIN_NOT_ALLOWED',
        'No pudimos validar el origen de la solicitud. Recarga la página e intenta nuevamente.',
        headers,
      ),
    };
  }

  if (!metodosPermitidos.includes(req.method)) {
    headers.set('Allow', [...metodosPermitidos, 'OPTIONS'].join(', '));
    return {
      ok: false,
      response: responderError(
        405,
        'METHOD_NOT_ALLOWED',
        'No pudimos procesar la solicitud. Recarga la página e intenta nuevamente.',
        headers,
      ),
    };
  }

  const accessToken = extraerBearerToken(req);
  if (!accessToken) {
    return {
      ok: false,
      response: responderError(
        401,
        'MISSING_TOKEN',
        MENSAJES_ERROR_USUARIO.SESION_EXPIRADA,
        headers,
      ),
    };
  }

  return {
    ok: true,
    ctx: {
      headers,
      accessToken,
      config: obtenerProxyConfig(),
    },
  };
}

export async function parsearJsonBody(
  req: Request,
  headers: Headers,
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; response: Response }> {
  try {
    const parsed: unknown = await req.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        response: responderError(
          400,
          'INVALID_JSON',
          'No pudimos leer los datos enviados. Recarga la página e intenta nuevamente.',
          headers,
        ),
      };
    }
    return { ok: true, body: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: responderError(
        400,
        'INVALID_JSON',
        'No pudimos leer los datos enviados. Recarga la página e intenta nuevamente.',
        headers,
      ),
    };
  }
}

export function parsearIdPositivo(rawId: string | undefined): number | null {
  if (!rawId || !/^\d+$/.test(rawId)) {
    return null;
  }
  const num = Number(rawId);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}
