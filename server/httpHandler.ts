import { obtenerPreguntas } from './preguntasService.ts';

function crearHeadersBase(allowedOrigin: string): Headers {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  });

  if (allowedOrigin) {
    headers.set('Access-Control-Allow-Origin', allowedOrigin);
    headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type, Accept');
  }

  return headers;
}

function esOrigenAutorizado(req: Request, allowedOrigin: string): boolean {
  const origin = req.headers.get('origin') ?? '';
  const referer = req.headers.get('referer') ?? '';
  const secFetchSite = req.headers.get('sec-fetch-site') ?? '';

  if (secFetchSite === 'same-origin') {
    return true;
  }

  if (!allowedOrigin) {
    return false;
  }

  return origin === allowedOrigin || referer.startsWith(allowedOrigin);
}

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
  const allowedOrigin = process.env.ALLOWED_ORIGIN?.trim() ?? '';
  console.log(allowedOrigin);
  
  const headers = crearHeadersBase(allowedOrigin);

  if (req.method !== 'GET' && req.method !== 'OPTIONS') {
    headers.set('Allow', 'GET, OPTIONS');
    return new Response(JSON.stringify({ error: 'Método no permitido' }), {
      status: 405,
      headers,
    });
  }

  if (!esOrigenAutorizado(req, allowedOrigin)) {
    return new Response(JSON.stringify({ error: 'Acceso denegado' }), {
      status: 403,
      headers,
    });
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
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

    const supabaseUrl = process.env.API_BASE_URL?.trim() ?? '';
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
    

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
