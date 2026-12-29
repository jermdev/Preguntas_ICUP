import {
  cambiarRolUsuario,
  crearInvitacion,
  invitarStaff,
  listarInvitaciones,
  revocarInvitacion,
} from '../Services/adminService.ts';
import type { StaffRole } from '../types.ts';
import {
  parsearIdPositivo,
  parsearJsonBody,
  responderError,
  responderResultadoProxy,
  validarPeticionAutenticada,
} from './helpers.ts';

/**
 * PUT /api/users/:id/role -> RPC admin_set_user_role
 */
export async function manejarCambiarRolUsuario(
  req: Request,
  rawUserId?: string,
): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['PUT']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const targetUserId = parsearIdPositivo(rawUserId);
  if (targetUserId === null) {
    return responderError(
      400,
      'VALIDATION_ERROR',
      'Ingresa un ID de usuario válido (número entero positivo).',
      headers,
    );
  }

  const bodyResult = await parsearJsonBody(req, headers);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const rawRole = bodyResult.body.role_name ?? bodyResult.body.role;
  if (typeof rawRole !== 'string' || !rawRole.trim()) {
    return responderError(422, 'VALIDATION_ERROR', 'Selecciona un rol válido.', headers);
  }

  const resultado = await cambiarRolUsuario(config, accessToken, targetUserId, rawRole);
  return responderResultadoProxy(resultado, headers);
}

/**
 * POST /api/admin/staff -> Edge Function admin-create-staff
 */
export async function manejarInvitarStaff(req: Request): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['POST']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const bodyResult = await parsearJsonBody(req, headers);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const { email, name, last_names, role } = bodyResult.body;
  if (typeof email !== 'string' || !email.trim()) {
    return responderError(400, 'VALIDATION_ERROR', 'Ingresa un correo electrónico válido.', headers);
  }
  if (typeof name !== 'string' || !name.trim()) {
    return responderError(
      400,
      'VALIDATION_ERROR',
      'Escribe el nombre del miembro del equipo.',
      headers,
    );
  }
  if (typeof role !== 'string') {
    return responderError(400, 'VALIDATION_ERROR', 'Selecciona un rol válido.', headers);
  }
  if (last_names !== undefined && last_names !== null && typeof last_names !== 'string') {
    return responderError(400, 'VALIDATION_ERROR', 'Los apellidos deben ser texto.', headers);
  }

  const resultado = await invitarStaff(config, accessToken, {
    email,
    name,
    last_names: typeof last_names === 'string' ? last_names : '',
    role: role as StaffRole,
  });

  return responderResultadoProxy(resultado, headers);
}

/**
 * POST /api/admin/invitations -> RPC admin_create_invitation_code
 */
export async function manejarCrearInvitacion(req: Request): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['POST']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const bodyResult = await parsearJsonBody(req, headers);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const { max_uses, expires_at } = bodyResult.body;
  const parsedMaxUses =
    typeof max_uses === 'number'
      ? max_uses
      : typeof max_uses === 'string' && /^\d+$/.test(max_uses.trim())
        ? Number(max_uses.trim())
        : NaN;

  if (!Number.isInteger(parsedMaxUses) || parsedMaxUses <= 0) {
    return responderError(
      422,
      'VALIDATION_ERROR',
      'El límite de usos debe ser un número entero mayor que 0.',
      headers,
    );
  }

  if (typeof expires_at !== 'string' || !expires_at.trim()) {
    return responderError(
      422,
      'VALIDATION_ERROR',
      'Ingresa una fecha de expiración válida.',
      headers,
    );
  }

  const parsedDate = new Date(expires_at.trim());
  if (Number.isNaN(parsedDate.getTime())) {
    return responderError(
      422,
      'VALIDATION_ERROR',
      'Ingresa una fecha de expiración válida.',
      headers,
    );
  }

  if (parsedDate.getTime() <= Date.now()) {
    return responderError(
      422,
      'VALIDATION_ERROR',
      'La fecha de expiración debe ser futura.',
      headers,
    );
  }

  const resultado = await crearInvitacion(config, accessToken, {
    max_uses: parsedMaxUses,
    expires_at: parsedDate.toISOString(),
  });

  return responderResultadoProxy(resultado, headers);
}

/**
 * GET /api/admin/invitations -> RPC admin_list_invitation_codes
 */
export async function manejarListarInvitaciones(req: Request): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['GET']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const resultado = await listarInvitaciones(config, accessToken);
  return responderResultadoProxy(resultado, headers);
}

/**
 * DELETE /api/admin/invitations/:id -> RPC admin_revoke_invitation_code
 */
export async function manejarRevocarInvitacion(
  req: Request,
  rawInvitationId?: string,
): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['DELETE']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const invitationId = parsearIdPositivo(rawInvitationId);
  if (invitationId === null) {
    return responderError(
      400,
      'VALIDATION_ERROR',
      'Ingresa un ID de invitación válido (número entero positivo).',
      headers,
    );
  }

  const resultado = await revocarInvitacion(config, accessToken, invitationId);
  return responderResultadoProxy(resultado, headers);
}
