export interface ResultadoRateLimit {
  permitido: boolean;
  limite: number;
  restante: number;
  reinicioEnSegundos: number;
}

const ventanasPorClave = new Map<string, number[]>();
const UMBRAL_LIMPIEZA = 500;

function limpiarVentanasExpiradas(inicioVentana: number): void {
  if (ventanasPorClave.size <= UMBRAL_LIMPIEZA) {
    return;
  }
  for (const [clave, marcas] of ventanasPorClave) {
    const ultimaMarca = marcas[marcas.length - 1];
    if (ultimaMarca === undefined || ultimaMarca <= inicioVentana) {
      ventanasPorClave.delete(clave);
    }
  }
}

/**
 * Limitador de tasa en memoria con ventana deslizante por clave (por ejemplo, IP).
 * Cuenta cada llamada permitida dentro de la ventana y rechaza las que exceden el límite.
 */
export function consumirLimite(
  clave: string,
  limite: number,
  ventanaMs: number,
  ahora: number = Date.now(),
): ResultadoRateLimit {
  const inicioVentana = ahora - ventanaMs;
  const marcasPrevias = ventanasPorClave.get(clave) ?? [];
  const marcasActivas = marcasPrevias.filter((marca) => marca > inicioVentana);

  if (marcasActivas.length >= limite) {
    ventanasPorClave.set(clave, marcasActivas);
    const reinicioMs = marcasActivas[0] + ventanaMs - ahora;
    return {
      permitido: false,
      limite,
      restante: 0,
      reinicioEnSegundos: Math.max(1, Math.ceil(reinicioMs / 1000)),
    };
  }

  marcasActivas.push(ahora);
  ventanasPorClave.set(clave, marcasActivas);
  limpiarVentanasExpiradas(inicioVentana);

  const reinicioMs = marcasActivas[0] + ventanaMs - ahora;
  return {
    permitido: true,
    limite,
    restante: limite - marcasActivas.length,
    reinicioEnSegundos: Math.max(1, Math.ceil(reinicioMs / 1000)),
  };
}

export function obtenerIpCliente(req: Request): string {
  const headers = req.headers;

  const ipDirecta =
    headers.get('x-nf-client-connection-ip')?.trim() ||
    headers.get('cf-connecting-ip')?.trim() ||
    headers.get('x-real-ip')?.trim();
  if (ipDirecta) {
    return ipDirecta;
  }

  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const primera = forwarded.split(',')[0]?.trim();
    if (primera) {
      return primera;
    }
  }

  return 'desconocida';
}
