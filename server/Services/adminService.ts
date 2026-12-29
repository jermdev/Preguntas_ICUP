import type { ProxyResult, StaffRole, SupabaseProxyConfig, UserRole } from '../types.ts';
import { MENSAJES_ERROR_USUARIO } from '../../shared/mensajesError.ts';
import { asCleanString } from './helpers.ts';
import {
  createErrorResult,
  createProxyClient,
  extractFirstRow,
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

export interface InvitationItem {
  invitation_id: number;
  max_uses: number;
  uses_count: number;
  expires_at: string;
  created_by: number | null;
  is_active: boolean;
}

export interface CreateInvitationPayload {
  max_uses: number;
  expires_at: string;
}

export interface CreatedInvitation {
  invitation_id: number;
  code: string;
  max_uses: number;
  expires_at: string;
}

export interface RevokeInvitationResult {
  revoked: true;
  invitation_id: number;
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
      'Ingresa un ID de usuario válido (número entero positivo).',
    );
  }

  const normalizedRole = asCleanString(roleName).toLowerCase();
  if (!VALID_ROLES.includes(normalizedRole as UserRole)) {
    return createErrorResult(422, 'VALIDATION_ERROR', 'Selecciona un rol válido.');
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
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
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
    return createErrorResult(400, 'VALIDATION_ERROR', 'Ingresa un correo electrónico válido.');
  }

  if (!name) {
    return createErrorResult(
      400,
      'VALIDATION_ERROR',
      'Escribe el nombre del miembro del equipo.',
    );
  }

  if (!VALID_STAFF_ROLES.includes(role as StaffRole)) {
    return createErrorResult(400, 'VALIDATION_ERROR', 'Selecciona un rol válido.');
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
        return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
      }
      if (response.status === 409) {
        return createErrorResult(409, 'DUPLICATE_RESOURCE', 'El usuario ya existe o ya fue invitado.');
      }
      if (response.status >= 500) {
        return createErrorResult(502, 'UPSTREAM_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
      }

      return createErrorResult(
        400,
        'STAFF_INVITE_FAILED',
        'No pudimos enviar la invitación. Revisa los datos e intenta nuevamente.',
      );
    }

    return { ok: true, status: 200, data: { ok: true } };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      console.error('Timeout en invitarStaff tras 8s');
      return createErrorResult(
        504,
        'UPSTREAM_TIMEOUT',
        MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
      );
    }
    console.error('Error interno en invitarStaff:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function crearInvitacion(
  config: SupabaseProxyConfig,
  accessToken: string,
  payload: CreateInvitationPayload,
): Promise<ProxyResult<CreatedInvitation>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  if (!Number.isInteger(payload.max_uses) || payload.max_uses <= 0) {
    return createErrorResult(
      422,
      'VALIDATION_ERROR',
      'El límite de usos debe ser un número entero mayor que 0.',
    );
  }

  const parsedDate = new Date(payload.expires_at);
  if (Number.isNaN(parsedDate.getTime())) {
    return createErrorResult(
      422,
      'VALIDATION_ERROR',
      'Ingresa una fecha de expiración válida.',
    );
  }
  if (parsedDate.getTime() <= Date.now()) {
    return createErrorResult(
      422,
      'VALIDATION_ERROR',
      'La fecha de expiración debe ser futura.',
    );
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const { data, error, status } = await supabase.rpc('admin_create_invitation_code', {
      p_max_uses: payload.max_uses,
      p_expires_at: parsedDate.toISOString(),
    });

    if (error) {
      return mapSupabaseError(error, status);
    }

    const row = extractFirstRow<CreatedInvitation>(data);
    if (!row || typeof row.code !== 'string') {
      console.error('Respuesta inesperada al crear invitación en Supabase.');
      return createErrorResult(
        500,
        'EMPTY_RESPONSE',
        MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
      );
    }

    return {
      ok: true,
      status: 201,
      data: {
        invitation_id: Number(row.invitation_id),
        code: row.code,
        max_uses: Number(row.max_uses),
        expires_at: String(row.expires_at),
      },
    };
  } catch (error) {
    console.error('Error interno en crearInvitacion:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  }
}

export async function listarInvitaciones(
  config: SupabaseProxyConfig,
  accessToken: string,
): Promise<ProxyResult<InvitationItem[]>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const { data, error, status } = await supabase.rpc('admin_list_invitation_codes');

    if (error) {
      return mapSupabaseError(error, status);
    }

    const rows = Array.isArray(data) ? data : [];
    const items: InvitationItem[] = rows.map((row) => ({
      invitation_id: Number(row.invitation_id),
      max_uses: Number(row.max_uses),
      uses_count: Number(row.uses_count),
      expires_at: String(row.expires_at),
      created_by: row.created_by === null || row.created_by === undefined ? null : Number(row.created_by),
      is_active: Boolean(row.is_active),
    }));

    return {
      ok: true,
      status: 200,
      data: items,
    };
  } catch (error) {
    console.error('Error interno en listarInvitaciones:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  }
}

export async function revocarInvitacion(
  config: SupabaseProxyConfig,
  accessToken: string,
  invitationId: number,
): Promise<ProxyResult<RevokeInvitationResult>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  if (!Number.isInteger(invitationId) || invitationId <= 0) {
    return createErrorResult(
      400,
      'VALIDATION_ERROR',
      'Ingresa un ID de invitación válido (número entero positivo).',
    );
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const { error, status } = await supabase.rpc('admin_revoke_invitation_code', {
      p_invitation_id: invitationId,
    });

    if (error) {
      return mapSupabaseError(error, status);
    }

    return {
      ok: true,
      status: 200,
      data: {
        revoked: true,
        invitation_id: invitationId,
      },
    };
  } catch (error) {
    console.error('Error interno en revocarInvitacion:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  }
}
