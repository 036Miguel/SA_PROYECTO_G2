import { env } from '../config/env';

/**
 * Clases del grupo aliado dentro de YoUSAC.
 *
 * Todo lo que el estudiante genera sobre una clase (apuntes en Markdown,
 * marcas de tiempo, checkpoints, dudas del foro, valoraciones) se guarda por
 * un id numerico de clase en playback/analytics, SIN llave foranea al
 * catalogo. Para que eso funcione igual con clases externas, cada una recibe
 * un id sintetico DETERMINISTA fuera del rango de los ids locales:
 *
 *     idSintetico = EXTERNAL_BASE + idEnElAliado
 *
 * Asi no hace falta ninguna tabla ni migracion, y el mismo id vuelve a
 * resolver siempre a la misma clase del aliado.
 */
export const EXTERNAL_BASE = 1_000_000_000;
const MAX_ID_ALIADO = 999_999_999;

export function esClaseExterna(claseId: string | number): boolean {
  const n = Number(claseId);
  return Number.isInteger(n) && n > EXTERNAL_BASE && n - EXTERNAL_BASE <= MAX_ID_ALIADO;
}

export function idSintetico(idAliado: string | number): string {
  return String(EXTERNAL_BASE + Number(idAliado));
}

export function idEnAliado(claseId: string | number): string {
  return String(Number(claseId) - EXTERNAL_BASE);
}

export interface RespuestaFederacion<T> {
  status: number;
  body: T;
}

/**
 * Llama al federation-service (interno). Nunca lanza por un fallo del aliado:
 * devuelve el status para que cada ruta decida (404, degradacion, etc.). Solo
 * lanza si el propio federation-service es inalcanzable.
 */
export async function federationGet<T = any>(path: string): Promise<RespuestaFederacion<T>> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), env.federation.serviceTimeoutMs);
  try {
    const res = await fetch(`${env.federation.serviceUrl}${path}`, { signal: ctrl.signal });
    const body = (await res.json().catch(() => ({}))) as T;
    return { status: res.status, body };
  } finally {
    clearTimeout(timer);
  }
}

/** Origen mostrado en la UI para una clase local. */
export function origenLocal() {
  return { tipo: 'LOCAL' as const, etiqueta: env.federation.originLabel, nombre: env.federation.originName };
}

export function origenExterno(origen: { etiqueta?: string; nombre?: string } | undefined) {
  return {
    tipo: 'EXTERNA' as const,
    etiqueta: origen?.etiqueta ?? 'Grabación Externa',
    nombre: origen?.nombre ?? 'Grupo aliado',
  };
}

/** Detalle del aliado -> misma forma que GET /api/catalog/clases/:id para clases locales. */
export function detalleExternoComoLocal(d: any) {
  const claseId = idSintetico(d.claseIdExterno);
  return {
    found: true,
    resumen: {
      claseId,
      codigoCurso: d.codigoCurso,
      nombreCurso: d.nombreCurso,
      titulo: d.titulo,
      unidad: d.unidad,
      tema: d.tema,
      youtubeVideoId: d.youtubeVideoId,
      duracionSegundos: d.duracionSegundos,
      tags: d.tags ?? [],
      seccionId: '0',
    },
    fechaImpartida: d.fechaImpartida,
    silaboUrl: '',
    semestre: d.semestre,
    escuela: d.escuela,
    catedraticoIdRef: '0',
    origen: origenExterno(d.origen),
  };
}

export function capitulosExternosComoLocal(claseId: string, d: any) {
  return (d.marcadores ?? []).map((m: any, i: number) => ({
    capituloId: String(i + 1),
    claseId,
    titulo: m.titulo,
    tiempoInicioSegundos: m.tiempoInicioSegundos,
    orden: m.orden,
  }));
}

export function materialesExternosComoLocal(claseId: string, d: any) {
  return (d.materiales ?? []).map((m: any, i: number) => ({
    adjuntoId: `ext-${i + 1}`,
    claseId,
    nombreOriginal: m.nombreOriginal,
    extension: m.extension,
    mimeType: m.mimeType,
    tamanoBytes: m.tamanoBytes,
    version: 1,
    subidoPor: '0',
    fechaSubida: '',
    contadorDescargas: 0,
    // El archivo vive en el almacenamiento del aliado: se descarga directo.
    urlExterna: m.url,
  }));
}
