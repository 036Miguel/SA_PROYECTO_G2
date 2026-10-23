/**
 * Traduce las respuestas del grupo aliado (contrato docs/federacion-api.md)
 * al formato interno de YoUSAC. Funciones puras: no hacen red, asi se
 * prueban sin servidor.
 *
 * Se tolera lo que el aliado no registra (p. ej. materiales sin mimeType o
 * tamanoBytes) y se descartan las clases cuyo video no es de YouTube, porque
 * el reproductor de YoUSAC solo sabe reproducir YouTube.
 */

export interface ClaseExternaResumen {
  claseIdExterno: string;
  titulo: string;
  codigoCurso: string;
  nombreCurso: string;
  unidad: string;
  tema: string;
  youtubeVideoId: string;
  duracionSegundos: number;
  tags: string[];
}

export interface MarcadorExterno {
  titulo: string;
  tiempoInicioSegundos: number;
  orden: number;
}

export interface MaterialExterno {
  nombreOriginal: string;
  extension: string;
  mimeType: string;
  tamanoBytes: number;
  url: string;
}

export interface ClaseExternaDetalle extends ClaseExternaResumen {
  fechaImpartida: string;
  semestre: string;
  escuela: string;
  marcadores: MarcadorExterno[];
  materiales: MaterialExterno[];
}

const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v));
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
};

/** ".pdf" a partir del nombre de archivo; vacio si no tiene extension. */
export function extensionDe(nombre: string): string {
  const i = nombre.lastIndexOf('.');
  return i > 0 && i < nombre.length - 1 ? nombre.slice(i).toLowerCase() : '';
}

/** Devuelve null si la clase no se puede reproducir (sin id, sin video o no YouTube). */
export function mapResumen(raw: any): ClaseExternaResumen | null {
  if (!raw || raw.id == null) return null;
  const video = raw.video ?? {};
  if (str(video.proveedor).toLowerCase() !== 'youtube' || !str(video.id)) return null;
  return {
    claseIdExterno: str(raw.id),
    titulo: str(raw.titulo),
    codigoCurso: str(raw.curso?.codigo),
    nombreCurso: str(raw.curso?.nombre),
    unidad: str(raw.unidad),
    tema: str(raw.tema),
    youtubeVideoId: str(video.id),
    duracionSegundos: num(raw.duracionSegundos),
    tags: Array.isArray(raw.tags) ? raw.tags.map(str).filter(Boolean) : [],
  };
}

export function mapDetalle(raw: any): ClaseExternaDetalle | null {
  const base = mapResumen(raw);
  if (!base) return null;
  const marcadores: MarcadorExterno[] = (Array.isArray(raw.marcadores) ? raw.marcadores : [])
    .map((m: any, i: number) => ({
      titulo: str(m?.titulo),
      tiempoInicioSegundos: num(m?.segundo),
      orden: m?.orden != null ? num(m.orden) : i + 1,
    }))
    .filter((m: MarcadorExterno) => m.titulo)
    .sort((a: MarcadorExterno, b: MarcadorExterno) => a.tiempoInicioSegundos - b.tiempoInicioSegundos);

  const materiales: MaterialExterno[] = (Array.isArray(raw.materiales) ? raw.materiales : [])
    .map((m: any) => ({
      nombreOriginal: str(m?.nombre),
      extension: extensionDe(str(m?.nombre)),
      mimeType: str(m?.mimeType),
      tamanoBytes: num(m?.tamanoBytes),
      url: str(m?.url),
    }))
    // Solo enlaces http(s): nunca se reenvia un esquema raro al navegador.
    .filter((m: MaterialExterno) => m.nombreOriginal && /^https?:\/\//i.test(m.url));

  return {
    ...base,
    fechaImpartida: str(raw.fechaImpartida),
    semestre: str(raw.semestre),
    escuela: str(raw.escuela),
    marcadores,
    materiales,
  };
}
