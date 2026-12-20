import { obtenerPreguntas } from '../Services/preguntasService.ts';
import { ValidacionPeticion } from './helpers.ts';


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
  
  const {esValida, headers} = ValidacionPeticion(req);

  if (!esValida) {
    return new Response(JSON.stringify({ error: 'Origen no autorizado' }), {
      status: 403,
      headers,
    });
  }

  if (req.method !== 'GET') {
    headers.set('Allow', 'GET, OPTIONS');
    return new Response(JSON.stringify({ error: 'Método no permitido' }), {
      status: 405,
      headers,
    });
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
  } catch {
    return new Response(
      JSON.stringify({ error: 'Error interno al procesar la solicitud' }),
      {
        status: 500,
        headers,
      },
    );
  }
}

