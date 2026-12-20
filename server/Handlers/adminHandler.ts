import { cambiarRolUsuario, invitarStaff } from '../Services/adminService.ts';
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
      'El ID del usuario debe ser un entero positivo de public.users.',
      headers,
    );
  }

  const bodyResult = await parsearJsonBody(req, headers);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const rawRole = bodyResult.body.role_name ?? bodyResult.body.role;
  if (typeof rawRole !== 'string' || !rawRole.trim()) {
    return responderError(422, 'VALIDATION_ERROR', 'El rol especificado no es válido', headers);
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
  if (typeof email !== 'string') {
    return responderError(400, 'VALIDATION_ERROR', 'Correo inválido', headers);
  }
  if (typeof name !== 'string' || !name.trim()) {
    return responderError(400, 'VALIDATION_ERROR', 'El nombre es obligatorio', headers);
  }
  if (typeof role !== 'string') {
    return responderError(400, 'VALIDATION_ERROR', 'Rol inválido', headers);
  }
  if (last_names !== undefined && last_names !== null && typeof last_names !== 'string') {
    return responderError(400, 'VALIDATION_ERROR', 'last_names debe ser texto.', headers);
  }

  const resultado = await invitarStaff(config, accessToken, {
    email,
    name,
    last_names: typeof last_names === 'string' ? last_names : '',
    role: role as StaffRole,
  });

  return responderResultadoProxy(resultado, headers);
}
