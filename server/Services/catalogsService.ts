import type { ProxyResult, SupabaseProxyConfig } from '../types.ts';
import { MENSAJES_ERROR_USUARIO } from '../../shared/mensajesError.ts';
import {
  createErrorResult,
  createProxyClient,
  mapSupabaseError,
  validateProxyConfig,
} from './proxyClient.ts';

export interface CatalogItem {
  id: number;
  name: string;
  [key: string]: unknown;
}

async function listarCatalogo(
  config: SupabaseProxyConfig,
  accessToken: string,
  tableName: 'categories' | 'frequencies',
): Promise<ProxyResult<CatalogItem[]>> {
  const configError = validateProxyConfig(config);
  if (configError) {
    return { ok: false, status: configError.status, error: configError };
  }

  try {
    const supabase = createProxyClient(config, accessToken);
    const { data, error, status } = await supabase
      .from(tableName)
      .select('*')
      .order('id', { ascending: true });

    if (error) {
      return mapSupabaseError(error, status);
    }

    return { ok: true, status: 200, data: (Array.isArray(data) ? data : []) as CatalogItem[] };
  } catch (error) {
    console.error(`Error interno al consultar catálogo ${tableName}:`, error);
    return createErrorResult(500, 'INTERNAL_ERROR', MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
  }
}

export function listarCategorias(
  config: SupabaseProxyConfig,
  accessToken: string,
): Promise<ProxyResult<CatalogItem[]>> {
  return listarCatalogo(config, accessToken, 'categories');
}

export function listarFrecuencias(
  config: SupabaseProxyConfig,
  accessToken: string,
): Promise<ProxyResult<CatalogItem[]>> {
  return listarCatalogo(config, accessToken, 'frequencies');
}
