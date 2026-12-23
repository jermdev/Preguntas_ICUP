import type { ProxyResult, SupabaseProxyConfig } from '../types.ts';
import { MENSAJES_ERROR_USUARIO } from '../../shared/mensajesError.ts';
import { asCleanString } from './helpers.ts';
import {
  createErrorResult,
  createProxyClient,
  extractFirstRow,
  mapSupabaseError,
  validateProxyConfig,
} from './proxyClient.ts';

export interface AnswerItem {
  answer_id: number;
  question_id: number;
  mentor_id: number;
  mentor_name: string;
  answer: string;
  answer_date: string;
}

export interface AnswerMutationResult {
  answer_id: number;
  question_id: number;
  user_id: number;
  answer: string;
  answer_date: string;
}

export interface DeleteAnswerResult {
  deleted: true;
}

export async function obtenerRespuestasPorPregunta(
  config: SupabaseProxyConfig,
  accessToken: string,
  questionId: number,
): Promise<ProxyResult<AnswerItem[]>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  if (!Number.isInteger(questionId) || questionId <= 0) {
    return createErrorResult(
      400,
      'VALIDATION_ERROR',
      'No pudimos identificar la pregunta seleccionada. Recarga la página e intenta nuevamente.',
    );
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const { data, error, status } = await supabase.rpc('get_answers_by_question', {
      p_question_id: questionId,
    });

    if (error) {
      return mapSupabaseError(error, status);
    }

    return { ok: true, status: 200, data: (Array.isArray(data) ? data : []) as AnswerItem[] };
  } catch (error) {
    console.error('Error interno en obtenerRespuestasPorPregunta:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  }
}

export async function crearRespuesta(
  config: SupabaseProxyConfig,
  accessToken: string,
  questionId: number,
  answerText: string,
): Promise<ProxyResult<AnswerMutationResult>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  if (!Number.isInteger(questionId) || questionId <= 0) {
    return createErrorResult(
      400,
      'VALIDATION_ERROR',
      'No pudimos identificar la pregunta seleccionada. Recarga la página e intenta nuevamente.',
    );
  }

  const answer = asCleanString(answerText);
  if (!answer) {
    return createErrorResult(422, 'VALIDATION_ERROR', 'Escribe tu respuesta antes de publicarla.');
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const { data, error, status } = await supabase.rpc('create_answer', {
      p_question_id: questionId,
      p_answer: answer,
    });

    if (error) {
      return mapSupabaseError(error, status);
    }

    const row = extractFirstRow<AnswerMutationResult>(data);
    if (!row) {
      return createErrorResult(
        500,
        'EMPTY_RESPONSE',
        MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
      );
    }

    return { ok: true, status: 201, data: row };
  } catch (error) {
    console.error('Error interno en crearRespuesta:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  }
}

export async function actualizarRespuesta(
  config: SupabaseProxyConfig,
  accessToken: string,
  answerId: number,
  answerText: string,
): Promise<ProxyResult<AnswerMutationResult>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  if (!Number.isInteger(answerId) || answerId <= 0) {
    return createErrorResult(
      400,
      'VALIDATION_ERROR',
      'No pudimos identificar la respuesta seleccionada. Recarga la página e intenta nuevamente.',
    );
  }

  const answer = asCleanString(answerText);
  if (!answer) {
    return createErrorResult(
      422,
      'VALIDATION_ERROR',
      'La respuesta no puede quedar vacía. Escribe el contenido antes de guardar.',
    );
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const { data, error, status } = await supabase.rpc('update_answer', {
      p_answer_id: answerId,
      p_answer: answer,
    });

    if (error) {
      return mapSupabaseError(error, status);
    }

    const row = extractFirstRow<AnswerMutationResult>(data);
    if (!row) {
      return createErrorResult(
        500,
        'EMPTY_RESPONSE',
        MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
      );
    }

    return { ok: true, status: 200, data: row };
  } catch (error) {
    console.error('Error interno en actualizarRespuesta:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  }
}

export async function eliminarRespuesta(
  config: SupabaseProxyConfig,
  accessToken: string,
  answerId: number,
): Promise<ProxyResult<DeleteAnswerResult>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  if (!Number.isInteger(answerId) || answerId <= 0) {
    return createErrorResult(
      400,
      'VALIDATION_ERROR',
      'No pudimos identificar la respuesta seleccionada. Recarga la página e intenta nuevamente.',
    );
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const { error, status } = await supabase.rpc('delete_answer', {
      p_answer_id: answerId,
    });

    if (error) {
      return mapSupabaseError(error, status);
    }

    return { ok: true, status: 200, data: { deleted: true } };
  } catch (error) {
    console.error('Error interno en eliminarRespuesta:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  }
}
