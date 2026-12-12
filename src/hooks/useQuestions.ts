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
import type { QuestionFrequency, QuestionType } from '../types/question.types';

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

const VALID_TYPES = new Set<QuestionType>([
  'Pasaje Bíblico',
  'Deberes como Cristiano',
  'La realidad mundial',
  'Otros',
]);

const VALID_FREQUENCIES = new Set<QuestionFrequency>([
  'Primera vez que tengo esta duda',
  'Pocas veces',
  'A menudo',
  'Con frecuencia',
]);

function mapPreguntaToNormalized(item: PreguntaItem): NormalizedQuestion {
  const rawType = item.Tema_pregunta.trim();
  const type: QuestionType = VALID_TYPES.has(rawType as QuestionType)
    ? (rawType as QuestionType)
    : 'Otros';

  const frequency: QuestionFrequency = VALID_FREQUENCIES.has(
    item.Frecuecia_pregunta as QuestionFrequency,
  )
    ? (item.Frecuecia_pregunta as QuestionFrequency)
    : 'Pocas veces';

  return {
    id: String(item.id),
    fecha: item.Fecha_Respuesta,
    question: item.pregunta.trim(),
    type,
    rawType: rawType || undefined,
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
          if (prevQuestions.length === 0) {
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
                existing.rawType === item.rawType &&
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
