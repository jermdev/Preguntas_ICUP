import { createClient } from '@supabase/supabase-js';
import { parsearCategoria } from '../shared/categorias.ts';

export type LimitPermitido = 10 | 15 | 20;

export interface PreguntaRegistro {
  id: number;
  Fecha_Respuesta: string;
  Tema_pregunta: string;
  Frecuecia_pregunta: string;
  pregunta: string;
}

export interface FiltrosPreguntas {
  page?: number;
  limit?: number;
  tema?: string;
}

export interface SupabaseServerConfig {
  supabaseUrl: string;
  serviceRoleKey: string;
}

export interface PaginacionMeta {
  paginaActual: number;
  porPagina: LimitPermitido;
  totalRegistros: number;
  totalPaginas: number;
  tieneSiguiente: boolean;
  tieneAnterior: boolean;
}

export interface RespuestaPreguntas {
  data: PreguntaRegistro[];
  paginacion: PaginacionMeta;
}

const LIMITES_PERMITIDOS: readonly LimitPermitido[] = [10, 15, 20];
const LIMITE_POR_DEFECTO: LimitPermitido = 10;

function normalizarPagina(page?: number): number {
  if (typeof page !== 'number' || !Number.isFinite(page) || page < 1) {
    return 1;
  }
  return Math.floor(page);
}

function normalizarLimite(limit?: number): LimitPermitido {
  if (typeof limit === 'number' && LIMITES_PERMITIDOS.includes(limit as LimitPermitido)) {
    return limit as LimitPermitido;
  }
  return LIMITE_POR_DEFECTO;
}

const COLUMNAS_PREGUNTA =
  'id, Fecha_Respuesta, Tema_pregunta, Frecuecia_pregunta, pregunta';

// PostgREST limita cada respuesta (1000 por defecto). Para "Otros" hay que
// recorrer la tabla por lotes hasta agotarla; si no, las preguntas más
// antiguas de esa categoría nunca se muestran.
const TAMANO_LOTE = 1000;
const MAX_REGISTROS_OTROS = 100_000;

function perteneceACategoriaOtros(temaPregunta: string): boolean {
  return parsearCategoria(temaPregunta).esOtros;
}

/**
 * Consulta paginada de la tabla "Preguntas" en Supabase usando service_role.
 * No depende de ningún runtime específico (agnóstica de Netlify/Vercel/Node).
 */
export async function obtenerPreguntas(
  filtros: FiltrosPreguntas,
  config: SupabaseServerConfig,
): Promise<RespuestaPreguntas> {
  const { supabaseUrl, serviceRoleKey } = config;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Configuración de Supabase incompleta en el servidor.');
  }

  const paginaActual = normalizarPagina(filtros.page);
  const porPagina = normalizarLimite(filtros.limit);

  const desde = (paginaActual - 1) * porPagina;
  const hasta = desde + porPagina - 1;

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
    },
  });

  const temaLimpio = filtros.tema?.replace(/\+/g, ' ').replace(/\s+/g, ' ').trim();

  if (temaLimpio && temaLimpio.toLowerCase() === 'otros') {
    const filas: PreguntaRegistro[] = [];
    let desdeFila = 0;

    while (filas.length < MAX_REGISTROS_OTROS) {
      const { data, error } = await supabase
        .from('Preguntas')
        .select(COLUMNAS_PREGUNTA)
        .order('id', { ascending: false })
        .range(desdeFila, desdeFila + TAMANO_LOTE - 1);

      if (error) {
        throw new Error('Error al consultar la base de datos.');
      }

      const lote = (data ?? []) as PreguntaRegistro[];
      if (lote.length === 0) {
        break;
      }

      filas.push(...lote);
      desdeFila += lote.length;
    }

    const filtradas = filas.filter((item) =>
      perteneceACategoriaOtros(item.Tema_pregunta ?? ''),
    );

    const totalRegistros = filtradas.length;
    const totalPaginas = totalRegistros === 0 ? 0 : Math.ceil(totalRegistros / porPagina);

    return {
      data: filtradas.slice(desde, hasta + 1),
      paginacion: {
        paginaActual,
        porPagina,
        totalRegistros,
        totalPaginas,
        tieneSiguiente: paginaActual < totalPaginas,
        tieneAnterior: paginaActual > 1,
      },
    };
  }

  let query = supabase
    .from('Preguntas')
    .select('id, Fecha_Respuesta, Tema_pregunta, Frecuecia_pregunta, pregunta', {
      count: 'exact',
    })
    .order('id', { ascending: false });

  if (temaLimpio) {
    const patronTema = temaLimpio.replace(/\s+/g, '%');
    const patronSinAcentos = temaLimpio
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '%');
    if (patronSinAcentos !== patronTema) {
      query = query.or(
        `Tema_pregunta.ilike.%${patronTema}%,Tema_pregunta.ilike.%${patronSinAcentos}%`,
      );
    } else {
      query = query.ilike('Tema_pregunta', `%${patronTema}%`);
    }
  }

  const { data, count, error } = await query.range(desde, hasta);

  if (error) {
    throw new Error('Error al consultar la base de datos.');
  }

  const totalRegistros = count ?? 0;
  const totalPaginas = totalRegistros === 0 ? 0 : Math.ceil(totalRegistros / porPagina);

  return {
    data: (data ?? []) as PreguntaRegistro[],
    paginacion: {
      paginaActual,
      porPagina,
      totalRegistros,
      totalPaginas,
      tieneSiguiente: paginaActual < totalPaginas,
      tieneAnterior: paginaActual > 1,
    },
  };
}
