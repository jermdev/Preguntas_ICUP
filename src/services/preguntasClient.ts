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
  error?: string;
}

const ENDPOINT_PREGUNTAS = '/api/preguntas';

/**
 * Consulta paginada de preguntas a través del endpoint proxy `/api/preguntas`.
 */
export async function fetchPreguntas(
  page = 1,
  limit: LimitPorPagina = 10,
  tema?: string,
): Promise<RespuestaPaginada> {
  const params = new URLSearchParams({
    page: String(Math.max(1, Math.floor(page))),
    limit: String(limit),
  });

  const temaLimpio = tema?.trim();
  if (temaLimpio) {
    params.set('tema', temaLimpio);
  }

  const response = await fetch(`${ENDPOINT_PREGUNTAS}?${params.toString()}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    let mensajeError = `Error al obtener preguntas (HTTP ${response.status})`;

    try {
      const cuerpoError = (await response.json()) as ErrorRespuestaApi;
      if (typeof cuerpoError.error === 'string' && cuerpoError.error.trim().length > 0) {
        mensajeError = cuerpoError.error;
      }
    } catch {
      // Ignoramos errores al parsear respuestas no-JSON
    }

    throw new Error(mensajeError);
  }

  return (await response.json()) as RespuestaPaginada;
}
