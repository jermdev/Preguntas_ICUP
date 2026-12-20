import {
  crearPregunta,
  listarMisPreguntasRpc,
  listarPreguntasRpc,
} from '../Services/questionsService.ts';
import {
  parsearJsonBody,
  responderError,
  responderResultadoProxy,
  validarPeticionAutenticada,
} from './helpers.ts';

function parsearEnteroOpcional(raw: string | null): { ok: true; value: number | null } | { ok: false } {
  if (raw === null || raw.trim() === '') {
    return { ok: true, value: null };
  }
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0) {
    return { ok: false };
  }
  return { ok: true, value: num };
}

/**
 * GET /api/questions?status=&categoryId= -> RPC get_questions
 */
export async function manejarListarPreguntas(req: Request): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['GET']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const { searchParams } = new URL(req.url);
  const statusParam = searchParams.get('status');
  const categoryIdParsed = parsearEnteroOpcional(searchParams.get('categoryId'));

  if (!categoryIdParsed.ok) {
    return responderError(
      400,
      'VALIDATION_ERROR',
      'categoryId debe ser un entero positivo.',
      headers,
    );
  }

  const resultado = await listarPreguntasRpc(config, accessToken, {
    status: statusParam,
    categoryId: categoryIdParsed.value,
  });

  return responderResultadoProxy(resultado, headers);
}

/**
 * GET /api/questions/mine?status=&categoryId= -> RPC get_my_questions
 */
export async function manejarListarMisPreguntas(req: Request): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['GET']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const { searchParams } = new URL(req.url);
  const statusParam = searchParams.get('status');
  const categoryIdParsed = parsearEnteroOpcional(searchParams.get('categoryId'));

  if (!categoryIdParsed.ok) {
    return responderError(
      400,
      'VALIDATION_ERROR',
      'categoryId debe ser un entero positivo.',
      headers,
    );
  }

  const resultado = await listarMisPreguntasRpc(config, accessToken, {
    status: statusParam,
    categoryId: categoryIdParsed.value,
  });

  return responderResultadoProxy(resultado, headers);
}

/**
 * POST /api/questions -> RPC create_question
 */
export async function manejarCrearPregunta(req: Request): Promise<Response> {
  const validacion = validarPeticionAutenticada(req, ['POST']);
  if (!validacion.ok) {
    return validacion.response;
  }

  const { headers, accessToken, config } = validacion.ctx;
  const bodyResult = await parsearJsonBody(req, headers);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const {
    category_id,
    frequency_id,
    question,
    is_anonymous,
    parent_question_id,
  } = bodyResult.body;

  if (typeof category_id !== 'number' || !Number.isInteger(category_id) || category_id <= 0) {
    return responderError(400, 'VALIDATION_ERROR', 'category_id debe ser un entero positivo.', headers);
  }

  if (typeof frequency_id !== 'number' || !Number.isInteger(frequency_id) || frequency_id <= 0) {
    return responderError(400, 'VALIDATION_ERROR', 'frequency_id debe ser un entero positivo.', headers);
  }

  if (typeof question !== 'string' || !question.trim()) {
    return responderError(422, 'VALIDATION_ERROR', 'La pregunta no puede estar vacía', headers);
  }

  if (is_anonymous !== undefined && typeof is_anonymous !== 'boolean') {
    return responderError(400, 'VALIDATION_ERROR', 'is_anonymous debe ser booleano.', headers);
  }

  if (
    parent_question_id !== undefined &&
    parent_question_id !== null &&
    (typeof parent_question_id !== 'number' || !Number.isInteger(parent_question_id) || parent_question_id <= 0)
  ) {
    return responderError(
      400,
      'VALIDATION_ERROR',
      'parent_question_id debe ser un entero positivo o null.',
      headers,
    );
  }

  const resultado = await crearPregunta(config, accessToken, {
    category_id,
    frequency_id,
    question,
    is_anonymous,
    parent_question_id,
  });

  return responderResultadoProxy(resultado, headers);
}
