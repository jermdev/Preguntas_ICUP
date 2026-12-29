import { createClient } from '@supabase/supabase-js';
import type { SupabaseProxyConfig } from '../types.ts';
import { MENSAJES_ERROR_USUARIO } from '../../shared/mensajesError.ts';
import { asCleanString } from './helpers.ts';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  last_names: string;
  email_verified: boolean;
  provider: string;
  is_anonymous: boolean;
}

export interface AuthError {
  code:
    | 'CONFIG_INCOMPLETE'
    | 'INVALID_CREDENTIALS'
    | 'EMAIL_NOT_CONFIRMED'
    | 'INTERNAL_ERROR'
    | 'AUTH_SERVICE_UNAVAILABLE'
    | 'USUARIO_EXISTENTE'
    | 'INVALID_INVITATION'
    | 'WEAK_PASSWORD';
  message: string;
}

export interface AutenticacionResponse {
  ok: boolean;
  autenticado: boolean;
  session?: {
    access_token: string;
    expires_in: number;
    refresh_token?: string;
  };
  user?: AuthUser;
  error?: AuthError;
}

export interface patloadLogin {
  email: string;
  password: string;
}

export interface RegistroPayload {
  email: string;
  password: string;
  name: string;
  last_names: string;
  invite_code: string;
}

export interface RegistroResponse {
  ok: boolean;
  requiresEmailConfirmation: boolean;
  user?: AuthUser;
  session?: {
    access_token: string;
    expires_in: number;
    refresh_token?: string;
  };
  error?: AuthError;
}

export type RefrescarSesionResult =
  | { ok: true; access_token: string; expires_in: number; refresh_token: string }
  | { ok: false };

const STATELESS_AUTH_OPTIONS = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
} as const;

function createAnonClient(config: SupabaseProxyConfig) {
  return createClient(config.supabaseUrl, config.anonKey, STATELESS_AUTH_OPTIONS);
}

function esConfigValida(config: SupabaseProxyConfig): boolean {
  return Boolean(config.supabaseUrl?.trim() && config.anonKey?.trim());
}

function mapearErrorAuth(
  error: { code?: string | null; message?: string | null; status?: number | null },
  esRegistro = false,
): AuthError {
  const rawCode = asCleanString(error.code).toLowerCase();
  const rawMessage = asCleanString(error.message).toLowerCase();
  const rawStatus = typeof error.status === 'number' ? error.status : null;

  // Los detalles técnicos solo quedan en los logs del servidor.
  console.error('Error de autenticación en Supabase:', {
    code: error.code,
    status: rawStatus,
    message: error.message,
  });

  if (
    esRegistro &&
    (rawCode === 'unexpected_failure' ||
      rawStatus === 500 ||
      rawMessage.includes('database error saving new user') ||
      rawMessage.includes('código de invitación') ||
      rawMessage.includes('codigo de invitacion'))
  ) {
    return {
      code: 'INVALID_INVITATION',
      message: 'Código de invitación inválido o expirado',
    };
  }

  if (rawCode === 'email_not_confirmed' || rawMessage.includes('email not confirmed')) {
    return {
      code: 'EMAIL_NOT_CONFIRMED',
      message: 'Debes confirmar tu correo electrónico antes de iniciar sesión.',
    };
  }

  if (
    rawCode === 'user_already_exists' ||
    rawCode === 'user_exists' ||
    rawMessage.includes('already registered') ||
    rawMessage.includes('already been registered')
  ) {
    return {
      code: 'USUARIO_EXISTENTE',
      message: 'Este correo ya está registrado.',
    };
  }

  if (
    rawCode === 'weak_password' ||
    (rawMessage.includes('password') &&
      (rawMessage.includes('weak') ||
        rawMessage.includes('short') ||
        rawMessage.includes('least') ||
        rawMessage.includes('policy') ||
        rawMessage.includes('requirement')))
  ) {
    return {
      code: 'WEAK_PASSWORD',
      message: 'La contraseña no cumple con los requisitos mínimos de seguridad (al menos 8 caracteres).',
    };
  }

  if (
    rawCode === 'invalid_credentials' ||
    rawCode === 'invalid_grant' ||
    rawCode === 'user_not_found' ||
    rawMessage.includes('invalid login credentials') ||
    rawMessage.includes('invalid_grant')
  ) {
    return {
      code: 'INVALID_CREDENTIALS',
      message: 'Correo o contraseña incorrectos.',
    };
  }

  // Cualquier otro fallo (red, Supabase caído, configuración, etc.)
  // se presenta como un problema genérico de la aplicación.
  return {
    code: 'AUTH_SERVICE_UNAVAILABLE',
    message: MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
  };
}

function normalizarUsuario(user: any): AuthUser {
  return {
    id: asCleanString(user.id),
    email: asCleanString(user.email),
    name: asCleanString(user.user_metadata?.name),
    last_names: asCleanString(user.user_metadata?.last_names || user.user_metadata?.last_name),
    email_verified: Boolean(user.email_confirmed_at || user.email_verified),
    provider: asCleanString(user.app_metadata?.provider),
    is_anonymous: Boolean(user.is_anonymous),
  };
}

function errorServicioAutenticacion(): AuthError {
  return {
    code: 'AUTH_SERVICE_UNAVAILABLE',
    message: MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
  };
}

function normlalizarRespuesta(data: any): AutenticacionResponse {
  if (!data || typeof data !== 'object') {
    return {
      ok: false,
      autenticado: false,
      error: errorServicioAutenticacion(),
    };
  }

  const { session, user, error } = data;

  if (error) {
    return {
      ok: false,
      autenticado: false,
      error: mapearErrorAuth(error),
    };
  }

  if (!user || typeof user.id !== 'string') {
    return {
      ok: false,
      autenticado: false,
      error: errorServicioAutenticacion(),
    };
  }

  if (Array.isArray(user.identities) && user.identities.length === 0) {
    return {
      ok: false,
      autenticado: false,
      error: {
        code: 'USUARIO_EXISTENTE',
        message: 'Este correo ya está registrado.',
      },
    };
  }

  const accessToken = asCleanString(session?.access_token);
  const refreshToken = asCleanString(session?.refresh_token);

  if (!accessToken) {
    return {
      ok: false,
      autenticado: false,
      error: errorServicioAutenticacion(),
    };
  }

  return {
    ok: true,
    autenticado: true,
    session: {
      access_token: accessToken,
      expires_in: typeof session?.expires_in === 'number' ? session.expires_in : 0,
      refresh_token: refreshToken || undefined,
    },
    user: normalizarUsuario(user),
  };
}

export async function loginUsuario(
  config: SupabaseProxyConfig,
  payload: patloadLogin,
): Promise<AutenticacionResponse> {
  if (!esConfigValida(config)) {
    console.error('Configuración de auth incompleta: faltan API_BASE_URL o SUPABASE_ANON_KEY.');
    return {
      ok: false,
      autenticado: false,
      error: {
        code: 'CONFIG_INCOMPLETE',
        message: MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
      },
    };
  }

  try {
    const supabase = createAnonClient(config);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: payload.email.trim(),
      password: payload.password,
    });

    if (error) {
      return {
        ok: false,
        autenticado: false,
        error: mapearErrorAuth(error),
      };
    }

    return normlalizarRespuesta(data);
  } catch (error) {
    console.error('Error inesperado en loginUsuario:', error);
    return {
      ok: false,
      autenticado: false,
      error: errorServicioAutenticacion(),
    };
  }
}

export async function registrarUsuario(
  config: SupabaseProxyConfig,
  payload: RegistroPayload,
): Promise<RegistroResponse> {
  if (!esConfigValida(config)) {
    console.error('Configuración de auth incompleta: faltan API_BASE_URL o SUPABASE_ANON_KEY.');
    return {
      ok: false,
      requiresEmailConfirmation: false,
      error: {
        code: 'CONFIG_INCOMPLETE',
        message: MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
      },
    };
  }

  try {
    const supabase = createAnonClient(config);

    // No registrar contraseña ni código de invitación en logs.
    const { data, error } = await supabase.auth.signUp({
      email: payload.email.trim(),
      password: payload.password,
      options: {
        data: {
          name: payload.name.trim(),
          last_names: payload.last_names.trim(),
          invite_code: payload.invite_code.trim(),
        },
      },
    });

    if (error) {
      return {
        ok: false,
        requiresEmailConfirmation: false,
        error: mapearErrorAuth(error, true),
      };
    }

    const user = data?.user;
    const session = data?.session;

    if (!user || typeof user.id !== 'string') {
      return {
        ok: false,
        requiresEmailConfirmation: false,
        error: errorServicioAutenticacion(),
      };
    }

    // Supabase devuelve identities vacío cuando el correo ya existe con confirmación activa.
    if (Array.isArray(user.identities) && user.identities.length === 0) {
      return {
        ok: false,
        requiresEmailConfirmation: false,
        error: {
          code: 'USUARIO_EXISTENTE',
          message: 'Este correo ya está registrado.',
        },
      };
    }

    const accessToken = asCleanString(session?.access_token);
    const refreshToken = asCleanString(session?.refresh_token);

    if (!accessToken) {
      return {
        ok: true,
        requiresEmailConfirmation: true,
        user: normalizarUsuario(user),
      };
    }

    return {
      ok: true,
      requiresEmailConfirmation: false,
      user: normalizarUsuario(user),
      session: {
        access_token: accessToken,
        expires_in: typeof session?.expires_in === 'number' ? session.expires_in : 0,
        refresh_token: refreshToken || undefined,
      },
    };
  } catch (error) {
    console.error('Error inesperado en registrarUsuario:', error);
    return {
      ok: false,
      requiresEmailConfirmation: false,
      error: errorServicioAutenticacion(),
    };
  }
}

export async function refrescarSesion(
  config: SupabaseProxyConfig,
  refreshToken: string,
): Promise<RefrescarSesionResult> {
  if (!esConfigValida(config)) {
    console.error('Configuración de auth incompleta: faltan API_BASE_URL o SUPABASE_ANON_KEY.');
    return { ok: false };
  }

  const cleanToken = refreshToken.trim();
  if (!cleanToken) {
    return { ok: false };
  }

  try {
    const supabase = createAnonClient(config);
    const { data, error } = await supabase.auth.refreshSession({
      refresh_token: cleanToken,
    });

    if (error || !data?.session) {
      if (error) {
        console.error('Error al refrescar sesión en Supabase:', {
          code: error.code,
          message: error.message,
        });
      }
      return { ok: false };
    }

    const accessToken = asCleanString(data.session.access_token);
    const nextRefreshToken = asCleanString(data.session.refresh_token);
    const expiresIn = typeof data.session.expires_in === 'number' ? data.session.expires_in : 0;

    if (!accessToken || !nextRefreshToken) {
      return { ok: false };
    }

    return {
      ok: true,
      access_token: accessToken,
      expires_in: expiresIn,
      refresh_token: nextRefreshToken,
    };
  } catch (error) {
    console.error('Error inesperado en refrescarSesion:', error);
    return { ok: false };
  }
}

export async function revocarSesionMejorEsfuerzo(
  config: SupabaseProxyConfig,
  accessToken: string,
): Promise<void> {
  if (!esConfigValida(config) || !accessToken.trim()) {
    return;
  }

  try {
    const supabase = createClient(config.supabaseUrl, config.anonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
      ...STATELESS_AUTH_OPTIONS,
    });
    await supabase.auth.signOut({ scope: 'local' });
  } catch (error) {
    console.error('Error best-effort al revocar sesión:', error);
  }
}
