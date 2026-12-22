import { createClient } from '@supabase/supabase-js';
import type { SupabaseProxyConfig } from '../types.ts';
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
  code: 'CONFIG_INCOMPLETE' | 'INVALID_CREDENTIALS' | 'EMAIL_NOT_CONFIRMED' | 'INTERNAL_ERROR' | 'USUARIO_EXISTENTE';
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

interface patloadRegistro {
  email: string;
  password: string;
  name: string;
  last_name: string;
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

function mapearErrorAuth(error: { code?: string | null; message?: string | null }): AuthError {
  const rawCode = asCleanString(error.code).toLowerCase();
  const rawMessage = asCleanString(error.message).toLowerCase();

  console.error('Error de autenticación en Supabase:', {
    code: error.code,
    message: error.message,
  });

  if (rawCode === 'email_not_confirmed' || rawMessage.includes('email not confirmed')) {
    return {
      code: 'EMAIL_NOT_CONFIRMED',
      message: 'Debes confirmar tu correo electrónico antes de iniciar sesión.',
    };
  }

  return {
    code: 'INVALID_CREDENTIALS',
    message: 'Correo o contraseña incorrectos.',
  };
}

function normlalizarRespuesta(data: any): AutenticacionResponse {
  if (!data || typeof data !== 'object') {
    return {
      ok: false,
      autenticado: false,
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Correo o contraseña incorrectos.',
      },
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
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Correo o contraseña incorrectos.',
      },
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
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Correo o contraseña incorrectos.',
      },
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
    user: {
      id: asCleanString(user.id),
      email: asCleanString(user.email),
      name: asCleanString(user.user_metadata?.name),
      last_names: asCleanString(user.user_metadata?.last_names || user.user_metadata?.last_name),
      email_verified: Boolean(user.email_confirmed_at || user.email_verified),
      provider: asCleanString(user.app_metadata?.provider),
      is_anonymous: Boolean(user.is_anonymous),
    },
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
        message: 'Configuración de autenticación incompleta en el servidor.',
      },
    };
  }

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
}

export async function registrarUsuario(
  config: SupabaseProxyConfig,
  payload: patloadRegistro,
): Promise<AutenticacionResponse> {
  if (!esConfigValida(config)) {
    console.error('Configuración de auth incompleta: faltan API_BASE_URL o SUPABASE_ANON_KEY.');
    return {
      ok: false,
      autenticado: false,
      error: {
        code: 'CONFIG_INCOMPLETE',
        message: 'Configuración de autenticación incompleta en el servidor.',
      },
    };
  }

  const supabase = createAnonClient(config);

  const { data, error } = await supabase.auth.signUp({
    email: payload.email.trim(),
    password: payload.password,
    options: {
      data: {
        name: payload.name,
        last_names: payload.last_name,
      },
    },
  });

  if (error) {
    return {
      ok: false,
      autenticado: false,
      error: mapearErrorAuth(error),
    };
  }

  return normlalizarRespuesta(data);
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
