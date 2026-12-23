import type { ProxyResult, SupabaseProxyConfig, UserRole } from '../types.ts';
import { MENSAJES_ERROR_USUARIO } from '../../shared/mensajesError.ts';
import { asCleanString } from './helpers.ts';
import {
  createErrorResult,
  createProxyClient,
  extractFirstRow,
  mapSupabaseError,
  validateProxyConfig,
} from './proxyClient.ts';

export interface UserProfile {
  user_id: number;
  name: string;
  last_names: string;
  email: string;
  role_name: UserRole;
  family_group_id: number | null;
  family_group_name: string | null;
}

export interface UpdateProfilePayload {
  name: string;
  last_names: string;
}

export interface UpdatedUserProfile {
  user_id: number;
  name: string;
  last_names: string;
  email: string;
  role_name: UserRole;
}

function normalizarPerfil(raw: Record<string, unknown>): UserProfile {
  return {
    user_id: Number(raw.user_id),
    name: asCleanString(raw.name),
    last_names: asCleanString(raw.last_names),
    email: asCleanString(raw.email),
    role_name: asCleanString(raw.role_name) as UserRole,
    family_group_id: typeof raw.family_group_id === 'number' ? raw.family_group_id : null,
    family_group_name: typeof raw.family_group_name === 'string'
      ? asCleanString(raw.family_group_name)
      : null,
  };
}

function normalizarPerfilActualizado(raw: Record<string, unknown>): UpdatedUserProfile {
  return {
    user_id: Number(raw.user_id),
    name: asCleanString(raw.name),
    last_names: asCleanString(raw.last_names),
    email: asCleanString(raw.email),
    role_name: asCleanString(raw.role_name) as UserRole,
  };
}

export async function obtenerMiPerfil(
  config: SupabaseProxyConfig,
  accessToken: string,
): Promise<ProxyResult<UserProfile>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const { data, error, status } = await supabase.rpc('get_my_profile');

    if (error) {
      return mapSupabaseError(error, status);
    }

    const row = extractFirstRow<Record<string, unknown>>(data);
    if (!row) {
      return createErrorResult(404, 'PROFILE_NOT_FOUND', MENSAJES_ERROR_USUARIO.NO_ENCONTRADO);
    }

    return { ok: true, status: 200, data: normalizarPerfil(row) };
  } catch (error) {
    console.error('Error interno en obtenerMiPerfil:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  }
}

export async function actualizarMiPerfil(
  config: SupabaseProxyConfig,
  accessToken: string,
  payload: UpdateProfilePayload,
): Promise<ProxyResult<UpdatedUserProfile>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  const name = asCleanString(payload.name);
  const lastNames = asCleanString(payload.last_names);

  if (!name) {
    return createErrorResult(
      422,
      'VALIDATION_ERROR',
      'Escribe tu nombre antes de guardar los cambios.',
    );
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const { data, error, status } = await supabase.rpc('update_my_profile', {
      p_name: name,
      p_last_names: lastNames,
    });

    if (error) {
      return mapSupabaseError(error, status);
    }

    const row = extractFirstRow<Record<string, unknown>>(data);
    if (!row) {
      return createErrorResult(404, 'PROFILE_NOT_FOUND', MENSAJES_ERROR_USUARIO.NO_ENCONTRADO);
    }

    return { ok: true, status: 200, data: normalizarPerfilActualizado(row) };
  } catch (error) {
    console.error('Error interno en actualizarMiPerfil:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  }
}
