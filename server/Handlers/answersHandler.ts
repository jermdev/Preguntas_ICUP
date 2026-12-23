import {
  actualizarRespuesta,
  crearRespuesta,
  eliminarRespuesta,
  obtenerRespuestasPorPregunta,
} from '../Services/answersService.ts';
import {
  parsearIdPositivo,
  parsearJsonBody,
  responderError,
  responderResultadoProxy,
  validarPeticionAutenticada,
} from './helpers.ts';

/**
 * GET /api/questions/:id/answers -> RPC get_answers_by_question
 */
export async function manejarListarRespuestas(
  req: Request,
  rawQuestionId?: string,
): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['GET']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const questionId = parsearIdPositivo(rawQuestionId);
  if (questionId === null) {
    return responderError(
      400,
      'VALIDATION_ERROR',
      'No pudimos identificar la pregunta seleccionada. Recarga la página e intenta nuevamente.',
      headers,
    );
  }

  const resultado = await obtenerRespuestasPorPregunta(config, accessToken, questionId);
  return responderResultadoProxy(resultado, headers);
}

/**
 * POST /api/questions/:id/answers -> RPC create_answer
 */
export async function manejarCrearRespuesta(
  req: Request,
  rawQuestionId?: string,
): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['POST']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const questionId = parsearIdPositivo(rawQuestionId);
  if (questionId === null) {
    return responderError(
      400,
      'VALIDATION_ERROR',
      'No pudimos identificar la pregunta seleccionada. Recarga la página e intenta nuevamente.',
      headers,
    );
  }

  const bodyResult = await parsearJsonBody(req, headers);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const { answer } = bodyResult.body;
  if (typeof answer !== 'string' || !answer.trim()) {
    return responderError(422, 'VALIDATION_ERROR', 'Escribe tu respuesta antes de publicarla.', headers);
  }

  const resultado = await crearRespuesta(config, accessToken, questionId, answer);
  return responderResultadoProxy(resultado, headers);
}

/**
 * PATCH /api/answers/:id -> RPC update_answer
 */
export async function manejarActualizarRespuesta(
  req: Request,
  rawAnswerId?: string,
): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['PATCH']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const answerId = parsearIdPositivo(rawAnswerId);
  if (answerId === null) {
    return responderError(
      400,
      'VALIDATION_ERROR',
      'No pudimos identificar la respuesta seleccionada. Recarga la página e intenta nuevamente.',
      headers,
    );
  }

  const bodyResult = await parsearJsonBody(req, headers);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const { answer } = bodyResult.body;
  if (typeof answer !== 'string' || !answer.trim()) {
    return responderError(
      422,
      'VALIDATION_ERROR',
      'La respuesta no puede quedar vacía. Escribe el contenido antes de guardar.',
      headers,
    );
  }

  const resultado = await actualizarRespuesta(config, accessToken, answerId, answer);
  return responderResultadoProxy(resultado, headers);
}

/**
 * DELETE /api/answers/:id -> RPC delete_answer
 */
export async function manejarEliminarRespuesta(
  req: Request,
  rawAnswerId?: string,
): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['DELETE']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const answerId = parsearIdPositivo(rawAnswerId);
  if (answerId === null) {
    return responderError(
      400,
      'VALIDATION_ERROR',
      'No pudimos identificar la respuesta seleccionada. Recarga la página e intenta nuevamente.',
      headers,
    );
  }

  const resultado = await eliminarRespuesta(config, accessToken, answerId);
  return responderResultadoProxy(resultado, headers);
}
