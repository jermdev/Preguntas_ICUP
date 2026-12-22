import { obtenerPreguntas } from '../Services/preguntasService.ts';
import { responderError, ValidacionPeticion } from './helpers.ts';


const supabaseUrl = process.env.API_BASE_URL?.trim() ?? '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';

function parsearNumeroOpcional(valor: string | null): number | undefined {
  if (valor === null || valor.trim() === '') {
    return undefined;
  }
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : undefined;
}

/**
 * Adaptador HTTP estándar basado exclusivamente en Web APIs (Request / Response).
 * Portable a Netlify Functions, Vercel Edge/Node, Cloudflare Workers, Bun o Deno.
 */
export async function manejarPeticionPreguntas(req: Request): Promise<Response> {
  const { esValida, headers } = ValidacionPeticion(req);

  if (!esValida) {
    return responderError(403, 'ORIGIN_NOT_ALLOWED', 'Origen no autorizado', headers);
  }

  if (req.method !== 'GET') {
    headers.set('Allow', 'GET, OPTIONS');
    return responderError(405, 'METHOD_NOT_ALLOWED', 'Método no permitido', headers);
  }

  try {
    const { searchParams } = new URL(req.url);
    const page = parsearNumeroOpcional(searchParams.get('page'));
    const limit = parsearNumeroOpcional(searchParams.get('limit'));
    const rawTema = searchParams.get('tema');
    const tema = rawTema
      ? rawTema.replace(/\+/g, ' ').replace(/\s+/g, ' ').trim() || undefined
      : undefined;

    const resultado = await obtenerPreguntas(
      { page, limit, tema },
      { supabaseUrl, serviceRoleKey },
    );

    return new Response(JSON.stringify(resultado), {
      status: 200,
      headers,
    });
  } catch (error) {
    console.error('Error en manejarPeticionPreguntas:', error);
    return responderError(
      500,
      'INTERNAL_ERROR',
      'Error interno al procesar la solicitud.',
      headers,
    );
  }
}

