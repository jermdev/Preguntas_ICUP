import {
  loginUsuario,
  refrescarSesion,
  revocarSesionMejorEsfuerzo,
} from '../Services/authService.ts';
import {
  construirCookieBorrado,
  construirCookieRefresh,
  extraerBearerToken,
  leerCookie,
  obtenerAuthConfig,
  parsearJsonBody,
  REFRESH_COOKIE_NAME,
  responderError,
  ValidacionPeticion,
} from './helpers.ts';

function tieneConfigAuth(config: { supabaseUrl: string; anonKey: string }): boolean {
  return Boolean(config.supabaseUrl && config.anonKey);
}

export async function manejarPeticionLogin(req: Request): Promise<Response> {
  const { esValida, headers } = ValidacionPeticion(req);

  if (!esValida) {
    return responderError(403, 'ORIGIN_NOT_ALLOWED', 'Origen no autorizado', headers);
  }

  if (req.method !== 'POST') {
    headers.set('Allow', 'POST, OPTIONS');
    return responderError(405, 'METHOD_NOT_ALLOWED', 'Método no permitido', headers);
  }

  try {
    const parsed = await parsearJsonBody(req, headers);
    if (!parsed.ok) {
      return parsed.response;
    }

    const email = typeof parsed.body.email === 'string' ? parsed.body.email.trim() : '';
    const password = typeof parsed.body.password === 'string' ? parsed.body.password : '';

    if (!email || !password) {
      return responderError(
        400,
        'VALIDATION_ERROR',
        'Correo y contraseña son obligatorios.',
        headers,
      );
    }

    const config = obtenerAuthConfig();
    if (!tieneConfigAuth(config)) {
      console.error('Faltan API_BASE_URL o SUPABASE_ANON_KEY para /api/login.');
      return responderError(
        500,
        'CONFIG_INCOMPLETE',
        'Configuración de autenticación incompleta en el servidor.',
        headers,
      );
    }

    const respuesta = await loginUsuario(config, { email, password });

    if (!respuesta.ok) {
      const code = respuesta.error?.code;
      if (code === 'CONFIG_INCOMPLETE') {
        return responderError(
          500,
          'CONFIG_INCOMPLETE',
          'Configuración de autenticación incompleta en el servidor.',
          headers,
        );
      }
      if (code === 'EMAIL_NOT_CONFIRMED') {
        return responderError(
          403,
          'EMAIL_NOT_CONFIRMED',
          'Debes confirmar tu correo electrónico antes de iniciar sesión.',
          headers,
        );
      }
      return responderError(
        401,
        'INVALID_CREDENTIALS',
        'Correo o contraseña incorrectos.',
        headers,
      );
    }

    const refreshToken = respuesta.session?.refresh_token;
    if (refreshToken) {
      headers.append('Set-Cookie', construirCookieRefresh(refreshToken, req));
    }

    const publicBody = {
      ok: true,
      autenticado: true,
      session: {
        access_token: respuesta.session?.access_token ?? '',
        expires_in: respuesta.session?.expires_in ?? 0,
      },
      user: respuesta.user,
    };

    return new Response(JSON.stringify(publicBody), {
      status: 200,
      headers,
    });
  } catch (error) {
    console.error('Error interno en manejarPeticionLogin:', error);
    return responderError(
      500,
      'INTERNAL_ERROR',
      'Error interno al procesar la solicitud.',
      headers,
    );
  }
}

export async function manejarRefrescarSesion(req: Request): Promise<Response> {
  const { esValida, headers } = ValidacionPeticion(req);

  if (!esValida) {
    return responderError(403, 'ORIGIN_NOT_ALLOWED', 'Origen no autorizado', headers);
  }

  if (req.method !== 'POST') {
    headers.set('Allow', 'POST, OPTIONS');
    return responderError(405, 'METHOD_NOT_ALLOWED', 'Método no permitido', headers);
  }

  try {
    const refreshToken = leerCookie(req, REFRESH_COOKIE_NAME);
    if (!refreshToken) {
      return responderError(
        401,
        'MISSING_REFRESH_TOKEN',
        'No hay una sesión activa.',
        headers,
      );
    }

    const config = obtenerAuthConfig();
    if (!tieneConfigAuth(config)) {
      console.error('Faltan API_BASE_URL o SUPABASE_ANON_KEY para /api/refresh.');
      return responderError(
        500,
        'CONFIG_INCOMPLETE',
        'Configuración de autenticación incompleta en el servidor.',
        headers,
      );
    }

    const resultado = await refrescarSesion(config, refreshToken);
    if (!resultado.ok) {
      headers.append('Set-Cookie', construirCookieBorrado(req));
      return responderError(
        401,
        'REFRESH_FAILED',
        'Tu sesión expiró. Inicia sesión nuevamente.',
        headers,
      );
    }

    headers.append('Set-Cookie', construirCookieRefresh(resultado.refresh_token, req));

    return new Response(
      JSON.stringify({
        access_token: resultado.access_token,
        expires_in: resultado.expires_in,
      }),
      {
        status: 200,
        headers,
      },
    );
  } catch (error) {
    console.error('Error interno en manejarRefrescarSesion:', error);
    return responderError(
      500,
      'INTERNAL_ERROR',
      'Error interno al procesar la solicitud.',
      headers,
    );
  }
}

export async function manejarCerrarSesion(req: Request): Promise<Response> {
  const { esValida, headers } = ValidacionPeticion(req);

  if (!esValida) {
    return responderError(403, 'ORIGIN_NOT_ALLOWED', 'Origen no autorizado', headers);
  }

  if (req.method !== 'POST') {
    headers.set('Allow', 'POST, OPTIONS');
    return responderError(405, 'METHOD_NOT_ALLOWED', 'Método no permitido', headers);
  }

  headers.append('Set-Cookie', construirCookieBorrado(req));

  const accessToken = extraerBearerToken(req);
  if (accessToken) {
    const config = obtenerAuthConfig();
    await revocarSesionMejorEsfuerzo(config, accessToken);
  }

  return new Response(null, {
    status: 204,
    headers,
  });
}
