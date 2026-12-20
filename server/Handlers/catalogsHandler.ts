import { listarCategorias, listarFrecuencias } from '../Services/catalogsService.ts';
import { responderResultadoProxy, validarPeticionAutenticada } from './helpers.ts';

/**
 * GET /api/categories -> REST categories
 */
export async function manejarListarCategorias(req: Request): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['GET']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const resultado = await listarCategorias(config, accessToken);
  return responderResultadoProxy(resultado, headers);
}

/**
 * GET /api/frequencies -> REST frequencies
 */
export async function manejarListarFrecuencias(req: Request): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['GET']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const resultado = await listarFrecuencias(config, accessToken);
  return responderResultadoProxy(resultado, headers);
}
