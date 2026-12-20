// ============================================================
// shared/categorias.ts
// Regla ÚNICA de clasificación de "Tema_pregunta".
//
// La comparten el servidor (Supabase) y el frontend para que
// ambos consideren exactamente las mismas preguntas como "Otros".
//
// Regla:
// - Una categoría predefinida (Pasaje Bíblico, Deberes como
//   Cristiano, La realidad mundial) se usa tal cual.
  // - Cualquier texto libre (incluido "Otros", "Otro", "Otra"...)
  //   NUNCA se guarda como categoría: la pregunta pasa a ser de
//   tipo "Otros" y el texto libre se conserva aparte en
//   `customCategory` solo para mostrarlo en el modal.
// ============================================================

export type CategoriaPregunta =
  | 'Pasaje Bíblico'
  | 'Deberes como Cristiano'
  | 'La realidad mundial'
  | 'Otros';

export const CATEGORIAS_PREDEFINIDAS = [
  'Pasaje Bíblico',
  'Deberes como Cristiano',
  'La realidad mundial',
] as const;

export type CategoriaPredefinida = (typeof CATEGORIAS_PREDEFINIDAS)[number];

export interface CategoriaParseada {
  /** Categoría principal. Si hay texto libre/específico, siempre es "Otros". */
  type: CategoriaPregunta;
  /** Categorías a las que pertenece la pregunta (se usan para filtros/badges). */
  types: CategoriaPregunta[];
  /** Texto libre de "Otros". No es una categoría: solo se muestra en el modal. */
  customCategory?: string;
  /** `true` si la pregunta pertenece al grupo "Otros". */
  esOtros: boolean;
}

/** Normaliza una clave: sin tildes, sin espacios extra y en minúsculas. */
export function normalizarClaveCategoria(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const CLAVES_PREDEFINIDAS = new Map<string, CategoriaPredefinida>(
  CATEGORIAS_PREDEFINIDAS.map((label) => [normalizarClaveCategoria(label), label]),
);

// Variantes de la opción genérica "Otros": no son categorías específicas.
const CLAVES_OTROS = new Set(['otros', 'otro', 'otra', 'otras']);

/**
 * Clasifica el valor crudo de `Tema_pregunta`.
 *
 * Ejemplos:
 * - "Pasaje Bíblico"                          → type "Pasaje Bíblico"
 * - "Otros"                                   → type "Otros" (sin categoría específica)
 * - "Muchas"                                  → type "Otros", customCategory "Muchas"
 * - "Deberes como Cristiano, Sexualidad"      → type "Otros",
 *                                               types ["Deberes como Cristiano", "Otros"],
 *                                               customCategory "Sexualidad"
 */
export function parsearCategoria(raw: string | null | undefined): CategoriaParseada {
  const parts = String(raw ?? '')
    .split(',')
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const predefinidas: CategoriaPredefinida[] = [];
  const customParts: string[] = [];
  let esOtros = false;

  for (const part of parts) {
    const clave = normalizarClaveCategoria(part);
    const predefinida = CLAVES_PREDEFINIDAS.get(clave);

    if (predefinida) {
      if (!predefinidas.includes(predefinida)) {
        predefinidas.push(predefinida);
      }
      continue;
    }

    esOtros = true;
    if (!CLAVES_OTROS.has(clave)) {
      customParts.push(part);
    }
  }

  // Sin categoría informada también se considera "Otros".
  if (parts.length === 0) {
    esOtros = true;
  }

  const types: CategoriaPregunta[] = [...predefinidas];
  if (esOtros) {
    types.push('Otros');
  }

  if (types.length === 0) {
    types.push('Otros');
  }

  return {
    // Si hay texto libre, la categoría principal es "Otros": el texto
    // específico jamás se usa como categoría.
    type: esOtros ? 'Otros' : (predefinidas[0] ?? 'Otros'),
    types,
    customCategory: customParts.length > 0 ? customParts.join(', ') : undefined,
    esOtros,
  };
}
