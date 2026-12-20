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
    });

    let body: Record<string, unknown> | null = null;
    try {
      body = (await response.json()) as Record<string, unknown>;
    } catch {
      body = null;
    }

    if (!response.ok) {
      // Edge Function devuelve { error: "..." } o el gateway { code: 401, message: "Invalid JWT" }
      const errorMessage =
        typeof body?.error === 'string'
          ? body.error
          : typeof body?.message === 'string'
            ? body.message
            : 'Error al invitar al miembro del equipo';
      const errorCode = body?.code !== undefined ? String(body.code) : 'EDGE_FUNCTION_ERROR';
      return createErrorResult(response.status, errorCode, errorMessage);
    }

    return { ok: true, status: 200, data: { ok: true } };
  } catch (error) {
    console.error('Error interno en invitarStaff:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', 'Error interno al invitar al miembro del equipo.');
  }
}
