import { esErrorTecnico, MENSAJES_ERROR_USUARIO } from '../../shared/mensajesError';
import { UserFacingError } from '../utils/userFacingError';

export type LimitPorPagina = 10 | 15 | 20;

export interface PreguntaItem {
  id: number;
  Fecha_Respuesta: string;
  Tema_pregunta: string;
  Frecuecia_pregunta: string;
  pregunta: string;
}

export interface PaginacionRespuesta {
  paginaActual: number;
  porPagina: LimitPorPagina;
  totalRegistros: number;
  totalPaginas: number;
  tieneSiguiente: boolean;
  tieneAnterior: boolean;
}

export interface RespuestaPaginada {
  data: PreguntaItem[];
  paginacion: PaginacionRespuesta;
}

interface ErrorRespuestaApi {
  error?: unknown;
  message?: unknown;
}

const ENDPOINT_PREGUNTAS = '/api/preguntas';
const REQUEST_TIMEOUT_MS = 15_000;

function extraerCodigoError(cuerpo: ErrorRespuestaApi | null): string {
  if (!cuerpo || typeof cuerpo.error !== 'object' || cuerpo.error === null) {
    return 'API_ERROR';
  }
  const code = (cuerpo.error as Record<string, unknown>).code;
  return typeof code === 'string' && code.trim() ? code.trim() : 'API_ERROR';
}

/**
 * Consulta paginada de preguntas a través del endpoint proxy `/api/preguntas`.
 * Los fallos de red o del servidor se convierten en mensajes genéricos y
 * seguros para el usuario, nunca en detalles técnicos.
 */
export async function fetchPreguntas(
  page = 1,
  limit: LimitPorPagina = 10,
  tema?: string,
): Promise<RespuestaPaginada> {
  const queryParts: string[] = [
    `page=${encodeURIComponent(String(Math.max(1, Math.floor(page))))}`,
    `limit=${encodeURIComponent(String(limit))}`,
  ];

  const temaLimpio = tema?.trim().replace(/\s+/g, ' ');
  if (temaLimpio) {
    queryParts.push(`tema=${encodeURIComponent(temaLimpio)}`);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${ENDPOINT_PREGUNTAS}?${queryParts.join('&')}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new UserFacingError(MENSAJES_ERROR_USUARIO.TIEMPO_AGOTADO, 0, 'TIMEOUT');
    }
    throw new UserFacingError(MENSAJES_ERROR_USUARIO.RED, 0, 'NETWORK_ERROR');
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    let cuerpoError: ErrorRespuestaApi | null = null;
    try {
      cuerpoError = (await response.json()) as ErrorRespuestaApi;
    } catch {
      // La respuesta de error no vino en JSON; se usará el mensaje genérico.
    }

    const code = extraerCodigoError(cuerpoError);
    console.error('[Preguntas] Error al consultar el servidor:', {
      status: response.status,
      code,
    });

    if (esErrorTecnico(response.status, code)) {
      throw new UserFacingError(
        MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
        response.status,
        code,
      );
    }

    throw new UserFacingError(
      MENSAJES_ERROR_USUARIO.SOLICITUD_INVALIDA,
      response.status,
      code,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new UserFacingError(MENSAJES_ERROR_USUARIO.RESPUESTA_INESPERADA);
  }

  const parsed = payload as Record<string, unknown>;
  if (
    !payload ||
    typeof payload !== 'object' ||
    !Array.isArray(parsed.data) ||
    !parsed.paginacion ||
    typeof parsed.paginacion !== 'object'
  ) {
    throw new UserFacingError(MENSAJES_ERROR_USUARIO.RESPUESTA_INESPERADA);
  }

  return payload as RespuestaPaginada;
}
