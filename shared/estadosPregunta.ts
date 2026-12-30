// ============================================================
// shared/estadosPregunta.ts
// Regla ÚNICA para interpretar el estado de una pregunta.
//
// La comparten el servidor (proxy Supabase) y el frontend para que
// el filtro de "Pendientes" / "Respondidas" se comporte igual en
// ambos lados y tolere variantes de idioma o mayúsculas.
// ============================================================

export type EstadoPregunta = 'answered' | 'pending' | 'unknown';

export interface PreguntaConEstado {
  status?: unknown;
  answers_count?: unknown;
}

function normalizarTextoEstado(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const ESTADOS_RESPONDIDA = new Set([
  'answered',
  'respondida',
  'respondido',
  'contestada',
  'contestado',
  'resuelta',
  'resuelto',
]);

const ESTADOS_PENDIENTE = new Set([
  'pending',
  'pendiente',
  'unanswered',
  'sin responder',
  'sin respuesta',
  'no respondida',
  'no respondido',
]);

export function normalizarEstadoPregunta(status: unknown): EstadoPregunta {
  if (typeof status === 'boolean') {
    return status ? 'answered' : 'pending';
  }

  const clave = normalizarTextoEstado(status);
  if (!clave) return 'unknown';
  if (ESTADOS_RESPONDIDA.has(clave)) return 'answered';
  if (ESTADOS_PENDIENTE.has(clave)) return 'pending';
  return 'unknown';
}

export function esPreguntaRespondida(item: PreguntaConEstado): boolean {
  const answersCount = Number(item.answers_count);
  if (Number.isFinite(answersCount) && answersCount > 0) {
    return true;
  }
  return normalizarEstadoPregunta(item.status) === 'answered';
}

export function coincideFiltroEstado(
  item: PreguntaConEstado,
  filtroEstado: string | null | undefined,
): boolean {
  const filtro = normalizarTextoEstado(filtroEstado);
  if (!filtro) return true;

  const estadoFiltro = normalizarEstadoPregunta(filtro);
  if (estadoFiltro === 'answered') {
    return esPreguntaRespondida(item);
  }
  if (estadoFiltro === 'pending') {
    return !esPreguntaRespondida(item);
  }

  return normalizarTextoEstado(item.status) === filtro;
}
