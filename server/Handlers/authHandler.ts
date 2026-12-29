import {
  loginUsuario,
  refrescarSesion,
  registrarUsuario,
  revocarSesionMejorEsfuerzo,
} from '../Services/authService.ts';
import { MENSAJES_ERROR_USUARIO } from '../../shared/mensajesError.ts';
import { consumirLimite, obtenerIpCliente } from '../Services/rateLimiter.ts';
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

const LOGIN_RATE_LIMIT_MAX = 15;
const LOGIN_RATE_LIMIT_WINDOW_MS = 60_000;
const REGISTER_RATE_LIMIT_MAX = 10;
const REGISTER_RATE_LIMIT_WINDOW_MS = 60_000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

function tieneConfigAuth(config: { supabaseUrl: string; anonKey: string }): boolean {
  return Boolean(config.supabaseUrl && config.anonKey);
}

export async function manejarPeticionLogin(req: Request): Promise<Response> {
  const { esValida, headers } = ValidacionPeticion(req);

  if (!esValida) {
    return responderError(
      403,
      'ORIGIN_NOT_ALLOWED',
      'No pudimos validar el origen de la solicitud. Recarga la página e intenta nuevamente.',
      headers,
    );
  }

  if (req.method !== 'POST') {
    headers.set('Allow', 'POST, OPTIONS');
    return responderError(
      405,
      'METHOD_NOT_ALLOWED',
      'No pudimos procesar la solicitud. Recarga la página e intenta nuevamente.',
      headers,
    );
  }

  const rateLimit = consumirLimite(
    `login:${obtenerIpCliente(req)}`,
    LOGIN_RATE_LIMIT_MAX,
    LOGIN_RATE_LIMIT_WINDOW_MS,
  );
  headers.set('RateLimit-Limit', String(rateLimit.limite));
  headers.set('RateLimit-Remaining', String(rateLimit.restante));
  headers.set('RateLimit-Reset', String(rateLimit.reinicioEnSegundos));

  if (!rateLimit.permitido) {
    headers.set('Retry-After', String(rateLimit.reinicioEnSegundos));
    return responderError(
      429,
      'RATE_LIMITED',
      'Demasiados intentos de inicio de sesión. Espera un momento antes de intentarlo nuevamente.',
      headers,
    );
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
        'Ingresa tu correo electrónico y tu contraseña para continuar.',
        headers,
      );
    }

    const config = obtenerAuthConfig();
    if (!tieneConfigAuth(config)) {
      console.error('Faltan API_BASE_URL o SUPABASE_ANON_KEY para /api/login.');
      return responderError(
        500,
        'CONFIG_INCOMPLETE',
        MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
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
          MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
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
      if (code === 'USUARIO_EXISTENTE') {
        return responderError(
          409,
          'USUARIO_EXISTENTE',
          'Este correo ya está registrado.',
          headers,
        );
      }
      if (code === 'INVALID_CREDENTIALS') {
        return responderError(
          401,
          'INVALID_CREDENTIALS',
          'Correo o contraseña incorrectos.',
          headers,
        );
      }
      return responderError(
        503,
        'AUTH_SERVICE_UNAVAILABLE',
        MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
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
      MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
      headers,
    );
  }
}

export async function manejarRegistro(req: Request): Promise<Response> {
  const { esValida, headers } = ValidacionPeticion(req);

  if (!esValida) {
    return responderError(
      403,
      'ORIGIN_NOT_ALLOWED',
      'No pudimos validar el origen de la solicitud. Recarga la página e intenta nuevamente.',
      headers,
    );
  }

  if (req.method !== 'POST') {
    headers.set('Allow', 'POST, OPTIONS');
    return responderError(
      405,
      'METHOD_NOT_ALLOWED',
      'No pudimos procesar la solicitud. Recarga la página e intenta nuevamente.',
      headers,
    );
  }

  const rateLimit = consumirLimite(
    `register:${obtenerIpCliente(req)}`,
    REGISTER_RATE_LIMIT_MAX,
    REGISTER_RATE_LIMIT_WINDOW_MS,
  );
  headers.set('RateLimit-Limit', String(rateLimit.limite));
  headers.set('RateLimit-Remaining', String(rateLimit.restante));
  headers.set('RateLimit-Reset', String(rateLimit.reinicioEnSegundos));

  if (!rateLimit.permitido) {
    headers.set('Retry-After', String(rateLimit.reinicioEnSegundos));
    return responderError(
      429,
      'RATE_LIMITED',
      'Demasiados intentos de registro. Espera un momento antes de intentarlo nuevamente.',
      headers,
    );
  }

  try {
    const parsed = await parsearJsonBody(req, headers);
    if (!parsed.ok) {
      return parsed.response;
    }

    const inviteCode =
      typeof parsed.body.invite_code === 'string' ? parsed.body.invite_code.trim() : '';
    const email = typeof parsed.body.email === 'string' ? parsed.body.email.trim() : '';
    const password = typeof parsed.body.password === 'string' ? parsed.body.password : '';
    const name = typeof parsed.body.name === 'string' ? parsed.body.name.trim() : '';
    const lastNames =
      typeof parsed.body.last_names === 'string' ? parsed.body.last_names.trim() : '';

    if (!inviteCode) {
      return responderError(
        400,
        'VALIDATION_ERROR',
        'Ingresa tu código de invitación para continuar.',
        headers,
      );
    }

    if (!name) {
      return responderError(
        400,
        'VALIDATION_ERROR',
        'Ingresa tu nombre para continuar.',
        headers,
      );
    }

    if (!email || !EMAIL_REGEX.test(email)) {
      return responderError(
        400,
        'VALIDATION_ERROR',
        'Ingresa un correo electrónico válido (por ejemplo, nombre@dominio.com).',
        headers,
      );
    }

    if (!password || password.length < MIN_PASSWORD_LENGTH) {
      return responderError(
        400,
        'VALIDATION_ERROR',
        `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
        headers,
      );
    }

    const config = obtenerAuthConfig();
    if (!tieneConfigAuth(config)) {
      console.error('Faltan API_BASE_URL o SUPABASE_ANON_KEY para /api/register.');
      return responderError(
        500,
        'CONFIG_INCOMPLETE',
        MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
        headers,
      );
    }

    const respuesta = await registrarUsuario(config, {
      email,
      password,
      name,
      last_names: lastNames,
      invite_code: inviteCode,
    });

    if (!respuesta.ok) {
      const code = respuesta.error?.code;
      if (code === 'CONFIG_INCOMPLETE') {
        return responderError(
          500,
          'CONFIG_INCOMPLETE',
          MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
          headers,
        );
      }
      if (code === 'INVALID_INVITATION') {
        return responderError(
          400,
          'INVALID_INVITATION',
          'Código de invitación inválido o expirado',
          headers,
        );
      }
      if (code === 'USUARIO_EXISTENTE') {
        return responderError(
          409,
          'USUARIO_EXISTENTE',
          'Este correo ya está registrado.',
          headers,
        );
      }
      if (code === 'WEAK_PASSWORD') {
        return responderError(
          400,
          'WEAK_PASSWORD',
          respuesta.error?.message ||
            `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
          headers,
        );
      }
      return responderError(
        503,
        'AUTH_SERVICE_UNAVAILABLE',
        MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
        headers,
      );
    }

    const publicBody = {
      ok: true,
      requiresEmailConfirmation: respuesta.requiresEmailConfirmation,
      user: respuesta.user,
    };

    return new Response(JSON.stringify(publicBody), {
      status: 201,
      headers,
    });
  } catch (error) {
    console.error('Error interno en manejarRegistro:', error);
    return responderError(
      500,
      'INTERNAL_ERROR',
      MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
      headers,
    );
  }
}

export async function manejarRefrescarSesion(req: Request): Promise<Response> {
  const { esValida, headers } = ValidacionPeticion(req);

  if (!esValida) {
    return responderError(
      403,
      'ORIGIN_NOT_ALLOWED',
      'No pudimos validar el origen de la solicitud. Recarga la página e intenta nuevamente.',
      headers,
    );
  }

  if (req.method !== 'POST') {
    headers.set('Allow', 'POST, OPTIONS');
    return responderError(
      405,
      'METHOD_NOT_ALLOWED',
      'No pudimos procesar la solicitud. Recarga la página e intenta nuevamente.',
      headers,
    );
  }

  try {
    const refreshToken = leerCookie(req, REFRESH_COOKIE_NAME);
    if (!refreshToken) {
      return responderError(
        401,
        'MISSING_REFRESH_TOKEN',
        MENSAJES_ERROR_USUARIO.SESION_EXPIRADA,
        headers,
      );
    }

    const config = obtenerAuthConfig();
    if (!tieneConfigAuth(config)) {
      console.error('Faltan API_BASE_URL o SUPABASE_ANON_KEY para /api/refresh.');
      return responderError(
        500,
        'CONFIG_INCOMPLETE',
        MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
        headers,
      );
    }

    const resultado = await refrescarSesion(config, refreshToken);
    if (!resultado.ok) {
      headers.append('Set-Cookie', construirCookieBorrado(req));
      return responderError(
        401,
        'REFRESH_FAILED',
        MENSAJES_ERROR_USUARIO.SESION_EXPIRADA,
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
      MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
      headers,
    );
  }
}

export async function manejarCerrarSesion(req: Request): Promise<Response> {
  const { esValida, headers } = ValidacionPeticion(req);

  if (!esValida) {
    return responderError(
      403,
      'ORIGIN_NOT_ALLOWED',
      'No pudimos validar el origen de la solicitud. Recarga la página e intenta nuevamente.',
      headers,
    );
  }

  if (req.method !== 'POST') {
    headers.set('Allow', 'POST, OPTIONS');
    return responderError(
      405,
      'METHOD_NOT_ALLOWED',
      'No pudimos procesar la solicitud. Recarga la página e intenta nuevamente.',
      headers,
    );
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
