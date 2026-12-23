// ============================================================
// shared/mensajesError.ts
// Catálogo único de mensajes seguros para el usuario.
//
// Regla de la heurística de recuperación de errores:
// - Los errores de validación deben explicar qué corregir.
// - Los errores de infraestructura (Supabase, proxy, red, 5xx)
//   NUNCA exponen detalles técnicos; usan mensajes genéricos
//   que orientan a reintentar.
// ============================================================

export const MENSAJES_ERROR_USUARIO = {
  RED: 'No pudimos conectarnos con el servidor. Revisa tu conexión a internet e intenta nuevamente.',
  TIEMPO_AGOTADO: 'La solicitud tardó demasiado en responder. Intenta nuevamente en unos momentos.',
  PROBLEMA_APLICACION: 'Ocurrió un problema en la aplicación. Intenta nuevamente en unos minutos.',
  SESION_EXPIRADA: 'Tu sesión expiró. Inicia sesión nuevamente.',
  SIN_PERMISOS: 'No tienes permisos para realizar esta acción.',
  NO_ENCONTRADO: 'No encontramos la información solicitada. Recarga la página e intenta nuevamente.',
  VALIDACION: 'Revisa los datos ingresados e intenta nuevamente.',
  DATOS_INVALIDOS: 'Los datos enviados no son válidos. Revisa los campos e intenta nuevamente.',
  SOLICITUD_INVALIDA: 'No pudimos procesar la solicitud. Recarga la página e intenta nuevamente.',
  RESPUESTA_INESPERADA: 'No pudimos obtener una respuesta válida. Intenta nuevamente en unos momentos.',
  DESCONOCIDO: 'No pudimos completar la solicitud. Intenta nuevamente en unos momentos.',
} as const;

/**
 * Códigos que identifican fallos internos de la aplicación.
 * Nunca deben mostrar su mensaje original al usuario.
 */
export const CODIGOS_ERROR_TECNICO: ReadonlySet<string> = new Set([
  'INTERNAL_ERROR',
  'CONFIG_INCOMPLETE',
  'SUPABASE_ERROR',
  'EMPTY_RESPONSE',
  'UPSTREAM_ERROR',
  'UPSTREAM_TIMEOUT',
  'STAFF_INVITE_FAILED',
  'AUTH_SERVICE_UNAVAILABLE',
]);

/**
 * Indica si el error corresponde a una falla de infraestructura/servidor
 * que debe presentarse con un mensaje genérico.
 */
export function esErrorTecnico(status?: number, code?: string): boolean {
  if (typeof status === 'number' && status >= 500) {
    return true;
  }
  if (typeof code === 'string' && CODIGOS_ERROR_TECNICO.has(code)) {
    return true;
  }
  return false;
}
