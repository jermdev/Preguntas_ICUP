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

export interface QuestionItem {
  question_id: number;
  question: string;
  question_date: string;
  status: string;
  is_anonymous: boolean;
  author_display_name: string;
  category_id: number;
  category_name: string;
  frequency_id: number;
  frequency_name: string;
  parent_question_id: number | null;
  answers_count: number;
}

export interface MyQuestionItem {
  question_id: number;
  question: string;
  question_date: string;
  status: string;
  is_anonymous: boolean;
  category_id: number;
  category_name: string;
  frequency_id: number;
  frequency_name: string;
  parent_question_id: number | null;
  answers_count: number;
}

export interface GetQuestionsFilters {
  status?: string | null;
  categoryId?: number | null;
  frequencyId?: number | null;
}

function esPreguntaRespondida(item: { status?: string; answers_count?: number }): boolean {
  const status = typeof item.status === 'string' ? item.status.trim().toLowerCase() : '';
  return status === 'answered' || Number(item.answers_count) > 0;
}

function filtrarPreguntas<
  T extends {
    status: string;
    category_id: number | string;
    frequency_id: number | string;
    answers_count: number;
  },
>(items: T[], filters: GetQuestionsFilters): T[] {
  const normalizedStatus =
    typeof filters.status === 'string' ? filters.status.trim().toLowerCase() : '';
  const hasCategoryFilter =
    typeof filters.categoryId === 'number' &&
    Number.isInteger(filters.categoryId) &&
    filters.categoryId > 0;
  const hasFrequencyFilter =
    typeof filters.frequencyId === 'number' &&
    Number.isInteger(filters.frequencyId) &&
    filters.frequencyId > 0;

  if (!normalizedStatus && !hasCategoryFilter && !hasFrequencyFilter) {
    return items;
  }

  return items.filter((item) => {
    if (normalizedStatus) {
      if (normalizedStatus === 'answered' && !esPreguntaRespondida(item)) {
        return false;
      }
      if (normalizedStatus === 'pending' && esPreguntaRespondida(item)) {
        return false;
      }
      if (
        normalizedStatus !== 'answered' &&
        normalizedStatus !== 'pending' &&
        (typeof item.status === 'string' ? item.status.trim().toLowerCase() : '') !==
          normalizedStatus
      ) {
        return false;
      }
    }
    console.log(item.status);
    
    if (hasCategoryFilter && Number(item.category_id) !== filters.categoryId) {
      return false;
    }

    if (hasFrequencyFilter && Number(item.frequency_id) !== filters.frequencyId) {
      return false;
    }

    return true;
  });
}

export interface CreateQuestionPayload {
  category_id: number;
  frequency_id: number;
  question: string;
  is_anonymous?: boolean;
  parent_question_id?: number | null;
}

export interface CreatedQuestion {
  question_id: number;
  category_id: number;
  frequency_id: number;
  parent_question_id: number | null;
  question: string;
  question_date: string;
  status: string;
  is_anonymous: boolean;
}

export async function listarPreguntasRpc(
  config: SupabaseProxyConfig,
  accessToken: string,
  filters: GetQuestionsFilters = {},
): Promise<ProxyResult<QuestionItem[]>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const params: Record<string, unknown> = {};

    if (typeof filters.status === 'string' && filters.status.trim() !== '') {
      params.p_status = filters.status.trim();
    }
    if (typeof filters.categoryId === 'number' && Number.isInteger(filters.categoryId)) {
      params.p_category_id = filters.categoryId;
    }

    const { data, error, status } = await supabase.rpc('get_questions', params);

    if (error) {
      return mapSupabaseError(error, status);
    }

    const rows = (Array.isArray(data) ? data : []) as QuestionItem[];
    return { ok: true, status: 200, data: filtrarPreguntas(rows, filters) };
  } catch (error) {
    console.error('Error interno en listarPreguntasRpc:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  }
}

export async function listarMisPreguntasRpc(
  config: SupabaseProxyConfig,
  accessToken: string,
  filters: GetQuestionsFilters = {},
): Promise<ProxyResult<MyQuestionItem[]>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const params: Record<string, unknown> = {};

    if (typeof filters.status === 'string' && filters.status.trim() !== '') {
      params.p_status = filters.status.trim();
    }
    if (typeof filters.categoryId === 'number' && Number.isInteger(filters.categoryId)) {
      params.p_category_id = filters.categoryId;
    }

    const { data, error, status } = await supabase.rpc('get_my_questions', params);

    if (error) {
      return mapSupabaseError(error, status);
    }

    const rows = (Array.isArray(data) ? data : []) as MyQuestionItem[];
    return { ok: true, status: 200, data: filtrarPreguntas(rows, filters) };
  } catch (error) {
    console.error('Error interno en listarMisPreguntasRpc:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  }
}

export async function crearPregunta(
  config: SupabaseProxyConfig,
  accessToken: string,
  payload: CreateQuestionPayload,
): Promise<ProxyResult<CreatedQuestion>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  const question = asCleanString(payload.question);
  if (!question) {
    return createErrorResult(422, 'VALIDATION_ERROR', 'Escribe tu pregunta antes de enviarla.');
  }

  if (!Number.isInteger(payload.category_id) || payload.category_id <= 0) {
    return createErrorResult(400, 'VALIDATION_ERROR', 'Selecciona una categoría válida.');
  }

  if (!Number.isInteger(payload.frequency_id) || payload.frequency_id <= 0) {
    return createErrorResult(400, 'VALIDATION_ERROR', 'Selecciona una frecuencia válida.');
  }

  if (
    payload.parent_question_id !== undefined &&
    payload.parent_question_id !== null &&
    (!Number.isInteger(payload.parent_question_id) || payload.parent_question_id <= 0)
  ) {
    return createErrorResult(
      400,
      'VALIDATION_ERROR',
      'La pregunta relacionada seleccionada no es válida.',
    );
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const params: Record<string, unknown> = {
      p_category_id: payload.category_id,
      p_frequency_id: payload.frequency_id,
      p_question: question,
      p_is_anonymous: Boolean(payload.is_anonymous),
    };

    if (payload.parent_question_id !== undefined) {
      params.p_parent_question_id = payload.parent_question_id;
    }

    const { data, error, status } = await supabase.rpc('create_question', params);

    if (error) {
      return mapSupabaseError(error, status);
    }

    const row = extractFirstRow<CreatedQuestion>(data);
    if (!row) {
      return createErrorResult(
        500,
        'EMPTY_RESPONSE',
        MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION,
      );
    }

    return { ok: true, status: 201, data: row };
  } catch (error) {
    console.error('Error interno en crearPregunta:', error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  }
}
