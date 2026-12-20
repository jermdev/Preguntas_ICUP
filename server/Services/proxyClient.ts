import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ProxyError, ProxyResult, SupabaseProxyConfig } from '../types.ts';
import { asCleanString } from './helpers.ts';

interface SupabaseLikeError {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
}

const ERROR_MESSAGE_STATUS_MAP: Readonly<Record<string, number>> = {
  'No autenticado': 401,
  'No autorizado': 403,
  'Solo usuarios con rol mentor o admin pueden responder preguntas': 403,
  'No tienes permiso para editar esta respuesta': 403,
  'No tienes permiso para eliminar esta respuesta': 403,
  'La respuesta no existe': 404,
  'El usuario no existe': 404,
  'La pregunta especificada no existe': 404,
  'La categoría no existe': 404,
  'La frecuencia no existe': 404,
  'La pregunta padre no existe': 404,
  'Perfil no encontrado': 404,
  'La pregunta no puede estar vacía': 422,
  'La respuesta no puede estar vacía': 422,
  'El nombre no puede estar vacío': 422,
  'El rol especificado no es válido': 422,
  'No puedes quitar el rol al último administrador': 409,
};

/**
 * Crea un cliente de Supabase por petición usando la clave anon/publishable
 * y el JWT del usuario. Nunca usar service_role en rutas de usuario.
 */
export function createProxyClient(
  config: SupabaseProxyConfig,
  accessToken: string,
): SupabaseClient {
  return createClient(config.supabaseUrl, config.anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function validateProxyConfig(config: SupabaseProxyConfig): ProxyError | null {
  if (!config.supabaseUrl?.trim() || !config.anonKey?.trim()) {
    return {
      code: 'CONFIG_INCOMPLETE',
      message: 'Configuración de Supabase (API_BASE_URL / SUPABASE_ANON_KEY) incompleta en el servidor.',
      status: 500,
    };
  }
  return null;
}

export function createErrorResult<T>(
  status: number,
  code: string,
  message: string,
): ProxyResult<T> {
  return {
    ok: false,
    status,
    error: { code, message, status },
  };
}

export function mapSupabaseError<T>(
  error: SupabaseLikeError,
  httpStatus?: number,
): ProxyResult<T> {
  const code = asCleanString(error.code, 'SUPABASE_ERROR');
  const message = asCleanString(error.message, 'Error al comunicarse con Supabase');

  // 1. Coincidencia exacta por mensaje de negocio (P0001)
  if (Object.hasOwn(ERROR_MESSAGE_STATUS_MAP, message)) {
    return createErrorResult<T>(ERROR_MESSAGE_STATUS_MAP[message], code, message);
  }

  // 2. Errores de API key / JWT (sección 2.4)
  const lowerMessage = message.toLowerCase();
  if (
    lowerMessage.includes('no api key found') ||
    lowerMessage.includes('invalid api key') ||
    code.startsWith('PGRST3') ||
    lowerMessage.includes('jwt')
  ) {
    return createErrorResult<T>(401, code, message);
  }

  // 3. Permisos de PostgreSQL / PostgREST
  if (code === '42501') {
    const status = lowerMessage.includes('permission denied for function') && httpStatus === 401
      ? 401
      : 403;
    return createErrorResult<T>(status, code, message);
  }

  if (code === 'PGRST202') {
    return createErrorResult<T>(404, code, message);
  }

  if (code === '23503' || code === '23505') {
    return createErrorResult<T>(409, code, message);
  }

  if (code === '22P02' || code === '22003' || code === 'PGRST102' || code === 'P0001') {
    return createErrorResult<T>(400, code, message);
  }

  const fallbackStatus = typeof httpStatus === 'number' && httpStatus >= 400 ? httpStatus : 500;
  return createErrorResult<T>(fallbackStatus, code, message);
}

/**
 * Las funciones SQL RETURNS TABLE siempre devuelven un array.
 */
export function extractFirstRow<T>(data: unknown): T | null {
  if (Array.isArray(data)) {
    return (data[0] as T | undefined) ?? null;
  }
  if (data && typeof data === 'object') {
    return data as T;
  }
  return null;
}
