// ============================================================
// src/utils/userFacingError.ts
// Utilidades para mostrar únicamente mensajes seguros al usuario.
// ============================================================

import { MENSAJES_ERROR_USUARIO } from '../../shared/mensajesError';
import { ProxyApiError } from '../types/proxy.types';

/**
 * Error cuyo mensaje ya fue redactado para el usuario final.
 * Evita que errores técnicos desconocidos lleguen a la interfaz.
 */
export class UserFacingError extends Error {
  public readonly status?: number;
  public readonly code?: string;

  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.name = 'UserFacingError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Devuelve un mensaje seguro para la interfaz.
 * Solo confía en errores que ya pasaron por la capa de saneamiento;
 * cualquier otro error desconocido recibe el mensaje de respaldo.
 */
export function getUserFacingError(
  error: unknown,
  fallback: string = MENSAJES_ERROR_USUARIO.DESCONOCIDO,
): string {
  if (error instanceof ProxyApiError || error instanceof UserFacingError) {
    return error.message;
  }
  return fallback;
}
