import type { AcademixError, EstadoReservaAcademix } from '../api/academixApi';

/**
 * Textos y reglas de presentacion de las pantallas de Academix. Todo el
 * lenguaje que ve el estudiante vive aqui para no filtrar jerga tecnica
 * (ids, codigos HTTP, nombres de servicios) y poder probarlo sin React.
 */

export interface Etiqueta {
  texto: string;
  clase: string;
}

const ESTADO_RESERVA: Record<EstadoReservaAcademix, Etiqueta> = {
  pendiente: { texto: 'En proceso', clase: 'bg-amber-100 text-amber-700' },
  confirmada: { texto: 'Confirmada', clase: 'bg-emerald-100 text-emerald-700' },
  rechazada: { texto: 'No confirmada', clase: 'bg-slate-200 text-slate-700' },
  asistida: { texto: 'Asistencia registrada', clase: 'bg-brand-100 text-brand-700' },
};

export function etiquetaEstadoReserva(estado: EstadoReservaAcademix): Etiqueta {
  return ESTADO_RESERVA[estado] ?? ESTADO_RESERVA.pendiente;
}

const MOTIVO_GENERICO = 'El taller no pudo confirmar tu reserva.';

/** Convierte el motivo de rechazo en una frase para el estudiante. */
export function motivoRechazoHumano(motivo: string | undefined | null): string {
  const m = (motivo ?? '').trim();
  if (!m) return MOTIVO_GENERICO;
  const normal = m.toLowerCase();
  if (/(sin[_ ]?cupo|no[_ ]?cupo|cupos?[_ ]?(agotad|llen)|full|sold[_ ]?out|capacity)/.test(normal)) {
    return 'Ya no hay cupos disponibles.';
  }
  if (/(duplic|already)/.test(normal)) return 'Ya tenías una reserva para este taller.';
  // Codigos tipo MAYUS_CON_GUION, ids o trazas no sirven al estudiante.
  if (/^[A-Z0-9_.:-]+$/.test(m) || /[0-9a-f]{8}-[0-9a-f]{4}-/i.test(m) || /grpc|http|exception/i.test(m)) {
    return MOTIVO_GENERICO;
  }
  return m;
}

const ESTILO_CERT = {
  valido: { texto: 'Válido', clase: 'bg-emerald-100 text-emerald-700' },
  revocado: { texto: 'Revocado', clase: 'bg-red-100 text-red-700' },
  vencido: { texto: 'Vencido', clase: 'bg-amber-100 text-amber-700' },
} as const;

export function etiquetaEstadoCertificado(
  estado: string,
  fechaExpiracion?: string,
  ahora: Date = new Date()
): Etiqueta {
  if (estado === 'revocado') return ESTILO_CERT.revocado;
  if (fechaExpiracion) {
    const exp = new Date(fechaExpiracion);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() < ahora.getTime()) return ESTILO_CERT.vencido;
  }
  return ESTILO_CERT.valido;
}

export type TipoMensajeAcademix = 'carne' | 'degradado' | 'info' | 'error';

export interface MensajeAcademix {
  tipo: TipoMensajeAcademix;
  texto: string;
}

/** Mensaje accionable para un error de Academix, sin detalles tecnicos. */
export function mensajeAcademix(error: Pick<AcademixError, 'kind'>): MensajeAcademix {
  switch (error.kind) {
    case 'sin_carne':
      return { tipo: 'carne', texto: 'Registra tu carné para usar Academix' };
    case 'no_disponible':
      return { tipo: 'degradado', texto: 'Academix no está disponible en este momento. Intenta más tarde.' };
    case 'duplicada':
      return { tipo: 'info', texto: 'Ya tienes una reserva para este taller.' };
    case 'no_encontrada':
      return { tipo: 'error', texto: 'No encontramos lo que buscas. Puede que ya no esté disponible.' };
    case 'invalida':
      return { tipo: 'error', texto: 'No pudimos procesar tu solicitud. Intenta de nuevo.' };
    default:
      return { tipo: 'degradado', texto: 'Algo salió mal. Intenta de nuevo en unos minutos.' };
  }
}

export const TITULO_RESERVA_NEUTRO = 'Taller de Academix';

/** Titulo visible de una reserva; nunca el id del evento. */
export function tituloReserva(
  reserva: { eventoId: string },
  talleresConocidos: Record<string, string> = {}
): string {
  const titulo = talleresConocidos[reserva.eventoId];
  return typeof titulo === 'string' && titulo.trim() ? titulo.trim() : TITULO_RESERVA_NEUTRO;
}

export function textoCupos(disponibles: number): string {
  if (!(disponibles > 0)) return 'Sin cupos';
  return `${disponibles} ${disponibles === 1 ? 'cupo' : 'cupos'}`;
}

export function formatearFechaHora(iso: string | undefined): string {
  if (!iso) return '';
  const f = new Date(iso);
  return Number.isNaN(f.getTime()) ? '' : f.toLocaleString('es-GT', { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatearFecha(iso: string | undefined): string {
  if (!iso) return '';
  const f = new Date(iso);
  return Number.isNaN(f.getTime()) ? '' : f.toLocaleDateString('es-GT', { dateStyle: 'medium' });
}

interface EntornoCopia {
  nav?: Pick<Navigator, 'clipboard'>;
  doc?: Document;
}

/** Copia al portapapeles con respaldo; devuelve si logro copiar. Nunca registra el texto. */
export async function copiarTexto(
  texto: string,
  entorno: EntornoCopia = {
    nav: typeof navigator === 'undefined' ? undefined : navigator,
    doc: typeof document === 'undefined' ? undefined : document,
  }
): Promise<boolean> {
  try {
    if (entorno.nav?.clipboard?.writeText) {
      await entorno.nav.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // se intenta el respaldo
  }
  const doc = entorno.doc;
  if (!doc || typeof doc.execCommand !== 'function') return false;
  const area = doc.createElement('textarea');
  area.value = texto;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  doc.body.appendChild(area);
  try {
    area.select();
    return doc.execCommand('copy');
  } catch {
    return false;
  } finally {
    doc.body.removeChild(area);
  }
}
