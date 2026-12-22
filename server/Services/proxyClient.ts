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
    console.error('Error de autenticación en Supabase:', { code, message, httpStatus });
    return createErrorResult<T>(401, 'UNAUTHORIZED', 'No autenticado o sesión inválida.');
  }

  // 3. Permisos de PostgreSQL / PostgREST
  if (code === '42501') {
    console.error('Error de permisos en Supabase:', { code, message, httpStatus });
    const status = lowerMessage.includes('permission denied for function') && httpStatus === 401
      ? 401
      : 403;
    return createErrorResult<T>(
      status,
      status === 401 ? 'UNAUTHORIZED' : 'FORBIDDEN',
      status === 401 ? 'No autenticado.' : 'No tienes permiso para realizar esta acción.',
    );
  }

  if (code === 'PGRST202') {
    console.error('Recurso RPC no encontrado en Supabase:', { code, message, httpStatus });
    return createErrorResult<T>(404, 'NOT_FOUND', 'El recurso solicitado no existe.');
  }

  if (code === '23503') {
    console.error('Violación de llave foránea en Supabase:', { code, details: error.details, httpStatus });
    return createErrorResult<T>(409, 'RELATED_RESOURCE_MISSING', 'El recurso relacionado no existe.');
  }

  if (code === '23505') {
    console.error('Violación de unicidad en Supabase:', { code, details: error.details, httpStatus });
    return createErrorResult<T>(409, 'DUPLICATE_RESOURCE', 'El recurso ya existe.');
  }

  if (code === '22P02' || code === '22003' || code === 'PGRST102') {
    console.error('Error de entrada en Supabase:', { code, message, httpStatus });
    return createErrorResult<T>(400, 'INVALID_INPUT', 'Los datos enviados no son válidos.');
  }

  if (code === 'P0001') {
    console.error('Error P0001 no mapeado en Supabase:', { code, message, httpStatus });
    return createErrorResult<T>(400, 'BUSINESS_RULE_ERROR', 'No se pudo completar la operación.');
  }

  console.error('Error no mapeado de Supabase:', { code, message, details: error.details, hint: error.hint, httpStatus });
  const fallbackStatus = typeof httpStatus === 'number' && httpStatus >= 400 ? httpStatus : 500;
  return createErrorResult<T>(fallbackStatus, 'SUPABASE_ERROR', 'No se pudo completar la solicitud.');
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
