import { ValidacionPeticion, responderError } from '../../server/Handlers/helpers.ts';
import { resolveHandler } from '../../server/router.ts';
import { MENSAJES_ERROR_USUARIO } from '../../shared/mensajesError.ts';

function normalizarApiPathname(rawPathname: string): string {
  const prefix = '/.netlify/functions/api';
  if (rawPathname === prefix || rawPathname === `${prefix}/`) {
    return '/api';
  }
  if (rawPathname.startsWith(`${prefix}/`)) {
    return `/api/${rawPathname.slice(prefix.length + 1)}`;
  }
  return rawPathname;
}

export default async (req: Request): Promise<Response> => {
  const { headers } = ValidacionPeticion(req);

  try {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    const parsedUrl = new URL(req.url);
    const pathname = normalizarApiPathname(parsedUrl.pathname);
    const handler = resolveHandler(req.method, pathname);

    if (!handler) {
      return responderError(
        404,
        'NOT_FOUND',
        'No encontramos el recurso solicitado. Recarga la página e intenta nuevamente.',
        headers,
      );
    }

    return await handler(req);
  } catch (error) {
    console.error('Error en función Netlify /api:', error);
    return responderError(
      500,
      'INTERNAL_ERROR',
      MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
      headers,
    );
  }
};
