// ============================================================
// src/hooks/useQuestions.ts
// Hook que gestiona la carga asíncrona y paginada de preguntas
// desde `/api/preguntas` mediante `fetchPreguntas`.
// ============================================================

import { useCallback, useEffect, useState } from 'react';
import type { NormalizedQuestion } from '../api';
import {
  fetchPreguntas,
  type LimitPorPagina,
  type PaginacionRespuesta,
  type PreguntaItem,
} from '../services/preguntasClient';
import type { QuestionFrequency } from '../types/question.types';
import { normalizarClaveCategoria, parsearCategoria } from '../../shared/categorias';

export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

export interface UseQuestionsOptions {
  page?: number;
  limit?: LimitPorPagina;
  tema?: string;
}

export interface UseQuestionsReturn {
  questions: NormalizedQuestion[];
  paginacion: PaginacionRespuesta | null;
  loadingState: LoadingState;
  isRefreshing: boolean;
  error: Error | null;
  newCount: number;
  lastUpdated: Date | null;
  refetch: () => Promise<void>;
}

const NORMALIZED_FREQUENCY_MAP = new Map<string, QuestionFrequency>([
  ['primera vez que tengo esta duda', 'Primera vez que tengo esta duda'],
  ['primera vez', 'Primera vez que tengo esta duda'],
  ['pocas veces', 'Pocas veces'],
  ['a menudo', 'A menudo'],
  ['con frecuencia', 'Con frecuencia'],
]);

function mapPreguntaToNormalized(item: PreguntaItem): NormalizedQuestion {
  const { type, types, customCategory } = parsearCategoria(item.Tema_pregunta);

  const frequency: QuestionFrequency =
    NORMALIZED_FREQUENCY_MAP.get(normalizarClaveCategoria(item.Frecuecia_pregunta)) ??
    'Pocas veces';

  return {
    id: String(item.id),
    fecha: item.Fecha_Respuesta,
    question: item.pregunta.trim(),
    type,
    types,
    customCategory,
    frequency,
  };
}

export const useQuestions = (
  options: UseQuestionsOptions = {},
): UseQuestionsReturn => {
  const page = options.page ?? 1;
  const limit = options.limit ?? 10;
  const tema = options.tema;

  const [questions, setQuestions] = useState<NormalizedQuestion[]>([]);
  const [paginacion, setPaginacion] = useState<PaginacionRespuesta | null>(null);
  const [loadingState, setLoadingState] = useState<LoadingState>('idle');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);
  const [newCount, setNewCount] = useState<number>(0);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const load = useCallback(
    async (isManualRefresh = false): Promise<void> => {
      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setLoadingState('loading');
      }
      setError(null);

      try {
        const response = await fetchPreguntas(page, limit, tema);
        const incoming = response.data
          .map(mapPreguntaToNormalized)
          .filter((q) => q.question.length > 0);

        setPaginacion(response.paginacion);

        setQuestions((prevQuestions) => {
          if (!isManualRefresh || prevQuestions.length === 0) {
            setNewCount(0);
            return incoming;
          }

          const existingMap = new Map<string, NormalizedQuestion>(
            prevQuestions.map((q) => [q.id, q]),
          );

          let hasChanges = false;
          let detectedNew = 0;

          const merged: NormalizedQuestion[] = incoming.map((item) => {
            const existing = existingMap.get(item.id);

            if (existing) {
              if (
                existing.question === item.question &&
                existing.type === item.type &&
                existing.customCategory === item.customCategory &&
                existing.frequency === item.frequency &&
                existing.fecha === item.fecha
              ) {
                return existing;
              }
              hasChanges = true;
              return item;
            }

            hasChanges = true;
            detectedNew++;
            return item;
          });

          if (!hasChanges && merged.length === prevQuestions.length) {
            return prevQuestions;
          }

          setNewCount(detectedNew);
          return merged;
        });

        setLastUpdated(new Date());
        setLoadingState('success');
      } catch (err) {
        const normalizedError = err instanceof Error ? err : new Error(String(err));
        setError(normalizedError);
        if (!isManualRefresh) {
          setLoadingState('error');
        }
      } finally {
        setIsRefreshing(false);
      }
    },
    [page, limit, tema],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const refetch = useCallback(async () => {
    await load(true);
  }, [load]);

  return {
    questions,
    paginacion,
    loadingState,
    isRefreshing,
    error,
    newCount,
    lastUpdated,
    refetch,
  };
};
