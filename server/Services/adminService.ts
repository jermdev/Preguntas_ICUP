import type { ProxyResult, StaffRole, SupabaseProxyConfig, UserRole } from '../types.ts';
import { asCleanString } from './helpers.ts';
import {
  createErrorResult,
  createProxyClient,
  mapSupabaseError,
  validateProxyConfig,
} from './proxyClient.ts';

const VALID_ROLES: readonly UserRole[] = ['consultant', 'mentor', 'admin'];
const VALID_STAFF_ROLES: readonly StaffRole[] = ['mentor', 'admin'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface SetUserRoleResult {
  updated: true;
  user_id: number;
  role_name: UserRole;
}

export interface CreateStaffPayload {
  email: string;
  name: string;
  last_names?: string;
  role: StaffRole;
}

export interface CreateStaffResult {
  ok: true;
}

export async function cambiarRolUsuario(
  config: SupabaseProxyConfig,
  accessToken: string,
  targetUserId: number,
  roleName: string,
): Promise<ProxyResult<SetUserRoleResult>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return createErrorResult(
      400,
      'VALIDATION_ERROR',
      'El ID del usuario debe ser un entero positivo de public.users.',
    );
  }

  const normalizedRole = asCleanString(roleName).toLowerCase();
  if (!VALID_ROLES.includes(normalizedRole as UserRole)) {
    return createErrorResult(422, 'VALIDATION_ERROR', 'El rol especificado no es válido');
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const { error, status } = await supabase.rpc('admin_set_user_role', {
      p_target_user_id: targetUserId,
      p_role_name: normalizedRole,
    });

    if (error) {
      return mapSupabaseError(error, status);
    }

    return {
      ok: true,
      status: 200,
      data: {
        updated: true,
        user_id: targetUserId,
        role_name: normalizedRole as UserRole,
      },
    };
  } catch (error) {
    console.error('Error interno en cambiarRolUsuario:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', 'Error interno al cambiar el rol del usuario.');
  }
}

export async function invitarStaff(
  config: SupabaseProxyConfig,
  accessToken: string,
  payload: CreateStaffPayload,
): Promise<ProxyResult<CreateStaffResult>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  const email = asCleanString(payload.email).toLowerCase();
  const name = asCleanString(payload.name);
  const lastNames = asCleanString(payload.last_names);
  const role = asCleanString(payload.role).toLowerCase();

  if (!email || !EMAIL_REGEX.test(email)) {
    return createErrorResult(400, 'VALIDATION_ERROR', 'Correo inválido');
  }

  if (!name) {
    return createErrorResult(400, 'VALIDATION_ERROR', 'El nombre es obligatorio');
  }

  if (!VALID_STAFF_ROLES.includes(role as StaffRole)) {
    return createErrorResult(400, 'VALIDATION_ERROR', 'Rol inválido');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8_000);

  try {
    const baseUrl = config.supabaseUrl.replace(/\/+$/, '');
    const response = await fetch(`${baseUrl}/functions/v1/admin-create-staff`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        name,
        last_names: lastNames,
        role,
      }),
      signal: controller.signal,
    });

    let body: Record<string, unknown> | null = null;
    try {
      body = (await response.json()) as Record<string, unknown>;
    } catch {
      body = null;
    }

    if (!response.ok) {
      console.error('Error de Edge Function admin-create-staff:', {
        status: response.status,
        body,
      });

      if (response.status === 401 || response.status === 403) {
        return createErrorResult(403, 'FORBIDDEN', 'No tienes permiso para invitar al miembro del equipo.');
      }
      if (response.status === 404) {
        return createErrorResult(404, 'NOT_FOUND', 'El servicio de invitaciones no está disponible.');
      }
      if (response.status === 409) {
        return createErrorResult(409, 'DUPLICATE_RESOURCE', 'El usuario ya existe o ya fue invitado.');
      }
      if (response.status >= 500) {
        return createErrorResult(502, 'UPSTREAM_ERROR', 'Error en el servicio de invitaciones.');
      }

      return createErrorResult(400, 'STAFF_INVITE_FAILED', 'No se pudo invitar al miembro del equipo.');
    }

    return { ok: true, status: 200, data: { ok: true } };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      console.error('Timeout en invitarStaff tras 8s');
      return createErrorResult(
        504,
        'UPSTREAM_TIMEOUT',
        'El servicio de invitaciones tardó demasiado en responder.',
      );
    }
    console.error('Error interno en invitarStaff:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', 'Error interno al invitar al miembro del equipo.');
  } finally {
    clearTimeout(timeoutId);
  }
}
