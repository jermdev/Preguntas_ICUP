// ============================================================
// src/api/api.errors.ts
// Clases de error específicas para el módulo de API.
// Sus mensajes son seguros para mostrar al usuario: los detalles
// técnicos se conservan fuera del mensaje visible.
// ============================================================

import { MENSAJES_ERROR_USUARIO } from '../../shared/mensajesError';

/** Error base para todos los errores del módulo API */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** La respuesta HTTP no fue exitosa (status >= 400) */
export class HttpError extends ApiError {
  constructor(
    statusCode: number,
    _statusText?: string,
  ) {
    super(
      statusCode >= 500
        ? MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION
        : MENSAJES_ERROR_USUARIO.SOLICITUD_INVALIDA,
      statusCode,
    );
    this.name = 'HttpError';
  }
}

/** No se recibieron datos o la respuesta estaba vacía */
export class EmptyResponseError extends ApiError {
  constructor() {
    super(MENSAJES_ERROR_USUARIO.RESPUESTA_INESPERADA);
    this.name = 'EmptyResponseError';
  }
}

/** Los datos recibidos no coinciden con la estructura esperada */
export class InvalidDataError extends ApiError {
  public readonly detail: string;

  constructor(detail: string) {
    super(MENSAJES_ERROR_USUARIO.RESPUESTA_INESPERADA);
    this.name = 'InvalidDataError';
    this.detail = detail;
  }
}

/** La petición superó el tiempo de espera permitido */
export class TimeoutError extends ApiError {
  constructor() {
    super(MENSAJES_ERROR_USUARIO.TIEMPO_AGOTADO);
    this.name = 'TimeoutError';
  }
}

/** No hay conexión a internet o la URL no es accesible */
export class NetworkError extends ApiError {
  public readonly originalError?: unknown;

  constructor(cause?: unknown) {
    super(MENSAJES_ERROR_USUARIO.RED);
    this.name = 'NetworkError';
    this.originalError = cause;
  }
}
