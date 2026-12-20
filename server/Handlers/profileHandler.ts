import {
  actualizarMiPerfil,
  obtenerMiPerfil,
} from '../Services/profileProxyService.ts';
import {
  parsearJsonBody,
  responderError,
  responderResultadoProxy,
  validarPeticionAutenticada,
} from './helpers.ts';

/**
 * GET /api/profile -> RPC get_my_profile
 */
export async function manejarObtenerPerfil(req: Request): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['GET']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const resultado = await obtenerMiPerfil(config, accessToken);
  return responderResultadoProxy(resultado, headers);
}

/**
 * PATCH /api/profile -> RPC update_my_profile
 */
export async function manejarActualizarPerfil(req: Request): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['PATCH']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const bodyResult = await parsearJsonBody(req, headers);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const { name, last_names } = bodyResult.body;
  if (typeof name !== 'string' || !name.trim()) {
    return responderError(422, 'VALIDATION_ERROR', 'El nombre no puede estar vacío', headers);
  }

  const lastNamesValue =
    last_names === undefined || last_names === null
      ? ''
      : typeof last_names === 'string'
        ? last_names
        : null;

  if (lastNamesValue === null) {
    return responderError(400, 'VALIDATION_ERROR', 'last_names debe ser texto o null.', headers);
  }

  const resultado = await actualizarMiPerfil(config, accessToken, {
    name,
    last_names: lastNamesValue,
  });

  return responderResultadoProxy(resultado, headers);
}
