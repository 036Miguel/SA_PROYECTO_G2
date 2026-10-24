/**
 * Cliente HTTP de la integracion con Academix (Fase 3, RF-063..RF-068).
 * Habla solo con el api-gateway (/api/academix), con la cookie de sesion.
 *
 * No reutiliza apiFetch porque necesita leer el header Retry-After del 503
 * y no lanzar ante un fallo de red: el bloque de talleres debe degradarse
 * sin romper la vista de clase (RNF-37). Los errores se normalizan a un
 * `kind` para que los componentes no dependan de codigos HTTP crudos.
 */

import { extraerNombreArchivoPdf, resolverUrlVerificacion } from '../utils/certificadosAcademix';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

export interface TallerAcademix {
  eventoId: string;
  titulo: string;
  categoria: string;
  ponenteNombre: string;
  ponenteTitulo: string;
  fecha: string;
  hora: string;
  duracion: string;
  cuposTotales: number;
  cuposDisponibles: number;
  ubicacion: string;
  creditos: number;
  etiquetas: string[];
}

export type EstadoReservaAcademix = 'pendiente' | 'confirmada' | 'rechazada' | 'asistida';

export interface ReservaAcademix {
  trackingId: string;
  eventoId: string;
  estado: EstadoReservaAcademix;
  ticketId: string;
  codigoValidacion: string;
  motivoRechazo: string;
  fechaCreacion: string;
  fechaProcesado: string;
}

export interface ReservaAceptada {
  trackingId: string;
  estado: string;
}

export type EstadoCertificadoAcademix = 'valido' | 'revocado';

export interface CertificadoAcademix {
  certificadoId: string;
  diplomaId?: string;
  eventoId?: string;
  eventoTitulo: string;
  eventoNombre: string;
  curso?: string;
  fechaEmision: string;
  emitidoEn?: string;
  fechaExpiracion?: string;
  creditos?: number;
  estado: EstadoCertificadoAcademix;
  codigoAutenticidad: string;
  codigoVerificacion: string;
  urlVerificacion: string;
  url_verificacion?: string;
}

export interface CertificadoPdfDescargado {
  blob: Blob;
  filename: string;
}

export type DescargarCertificadoPdfResult =
  | { ok: true; data: CertificadoPdfDescargado; blob: Blob; filename: string }
  | { ok: false; error: AcademixError };

export type AcademixErrorKind = 'sin_carne' | 'duplicada' | 'no_encontrada' | 'no_disponible' | 'invalida' | 'error';

export interface AcademixError {
  kind: AcademixErrorKind;
  status: number;
  message: string;
  // Solo en no_disponible y solo si el navegador puede leer el header
  // (desde otro origen requiere exposedHeaders en el CORS del gateway).
  retryAfterSegundos?: number;
}

export type AcademixResult<T> = { ok: true; data: T } | { ok: false; error: AcademixError };

const MENSAJES_DEFECTO: Record<AcademixErrorKind, string> = {
  sin_carne: 'Debes registrar tu carné en tu perfil para reservar talleres.',
  duplicada: 'Ya tienes una reserva activa para este taller.',
  no_encontrada: 'No se encontró el recurso solicitado.',
  no_disponible: 'Academix no está disponible en este momento. Intenta de nuevo más tarde.',
  invalida: 'La solicitud no es válida.',
  error: 'No se pudo completar la solicitud con Academix.',
};

function kindDe(status: number): AcademixErrorKind {
  switch (status) {
    case 422:
      return 'sin_carne';
    case 409:
      return 'duplicada';
    case 404:
      return 'no_encontrada';
    case 503:
      return 'no_disponible';
    case 400:
      return 'invalida';
    default:
      return 'error';
  }
}

/** Traduce status + cuerpo `{ success:false, message }` del gateway a un error tipado. */
export function normalizarErrorAcademix(
  status: number,
  body: unknown,
  retryAfter?: string | null
): AcademixError {
  const kind = kindDe(status);
  const mensaje = (body as { message?: unknown } | null)?.message;
  const error: AcademixError = {
    kind,
    status,
    message: typeof mensaje === 'string' && mensaje.trim() ? mensaje : MENSAJES_DEFECTO[kind],
  };
  if (kind === 'no_disponible' && retryAfter && /^\d{1,4}$/.test(retryAfter.trim())) {
    error.retryAfterSegundos = Number(retryAfter.trim());
  }
  return error;
}

// Valida la forma de un 2xx: un cuerpo vacio o ajeno (proxy, HTML) no debe
// llegar a la UI como si fuera un dato valido.
type Validador<T> = (cuerpo: unknown) => cuerpo is T;

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const ESTADOS_RESERVA: readonly string[] = ['pendiente', 'confirmada', 'rechazada', 'asistida'];

const esReservaAceptada: Validador<ReservaAceptada> = (v): v is ReservaAceptada =>
  esObjeto(v) && typeof v.trackingId === 'string' && v.trackingId.trim() !== '';

const esReservaAcademix: Validador<ReservaAcademix> = (v): v is ReservaAcademix =>
  esObjeto(v) && typeof v.estado === 'string' && ESTADOS_RESERVA.includes(v.estado);

const tieneItems = <T extends { items: unknown[] }>(v: unknown): v is T => esObjeto(v) && Array.isArray(v.items);

const ESTADOS_CERTIFICADO: readonly string[] = ['valido', 'revocado'];

const textoNoVacio = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

function esCertificadoCrudo(v: unknown): v is Record<string, unknown> {
  if (!esObjeto(v)) return false;
  if (!textoNoVacio(v.certificadoId)) return false;
  if (typeof v.estado !== 'string' || !ESTADOS_CERTIFICADO.includes(v.estado)) return false;
  const nombreEvento = textoNoVacio(v.eventoTitulo) || textoNoVacio(v.eventoNombre);
  const codigo = textoNoVacio(v.codigoAutenticidad) || textoNoVacio(v.codigoVerificacion);
  return Boolean(nombreEvento && codigo);
}

const esListaCertificados: Validador<{ items: Record<string, unknown>[] }> = (
  v
): v is { items: Record<string, unknown>[] } => tieneItems(v) && v.items.every(esCertificadoCrudo);

function normalizarCertificado(c: Record<string, unknown>): CertificadoAcademix {
  const eventoNombre = textoNoVacio(c.eventoNombre) || textoNoVacio(c.eventoTitulo);
  const eventoTitulo = textoNoVacio(c.eventoTitulo) || eventoNombre;
  const codigoVerificacion = textoNoVacio(c.codigoVerificacion) || textoNoVacio(c.codigoAutenticidad);
  const codigoAutenticidad = textoNoVacio(c.codigoAutenticidad) || codigoVerificacion;
  const fechaEmision = textoNoVacio(c.fechaEmision) || textoNoVacio(c.emitidoEn);
  const urlVerificacion = resolverUrlVerificacion(c) ?? '';

  return {
    certificadoId: textoNoVacio(c.certificadoId),
    ...(textoNoVacio(c.diplomaId) ? { diplomaId: textoNoVacio(c.diplomaId) } : {}),
    ...(textoNoVacio(c.eventoId) ? { eventoId: textoNoVacio(c.eventoId) } : {}),
    eventoTitulo,
    eventoNombre,
    ...(textoNoVacio(c.curso) ? { curso: textoNoVacio(c.curso) } : {}),
    fechaEmision,
    ...(textoNoVacio(c.emitidoEn) ? { emitidoEn: textoNoVacio(c.emitidoEn) } : {}),
    ...(textoNoVacio(c.fechaExpiracion) ? { fechaExpiracion: textoNoVacio(c.fechaExpiracion) } : {}),
    ...(typeof c.creditos === 'number' ? { creditos: c.creditos } : {}),
    estado: c.estado as EstadoCertificadoAcademix,
    codigoAutenticidad,
    codigoVerificacion,
    urlVerificacion,
    ...(textoNoVacio(c.url_verificacion) ? { url_verificacion: textoNoVacio(c.url_verificacion) } : {}),
  };
}

async function pedirCertificados(): Promise<AcademixResult<{ items: CertificadoAcademix[] }>> {
  return mapear(
    pedir<{ items: Record<string, unknown>[] }>('/api/academix/certificados', { method: 'GET' }, esListaCertificados),
    (d) => ({ items: d.items.map(normalizarCertificado) })
  );
}

async function pedirCertificadoPdf(certificadoId: string): Promise<DescargarCertificadoPdfResult> {
  const id = typeof certificadoId === 'string' ? certificadoId.trim() : '';
  if (!id) {
    return { ok: false, error: normalizarErrorAcademix(400, null) };
  }
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/academix/certificados/${encodeURIComponent(id)}/pdf`, {
      method: 'GET',
      credentials: 'include',
    });
  } catch {
    return { ok: false, error: normalizarErrorAcademix(0, null) };
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as unknown;
    return {
      ok: false,
      error: normalizarErrorAcademix(response.status, body, response.headers.get('Retry-After')),
    };
  }
  const blob = await response.blob().catch(() => null);
  if (!blob || blob.size === 0) {
    return { ok: false, error: normalizarErrorAcademix(response.status, null) };
  }
  const filename = extraerNombreArchivoPdf(response.headers.get('Content-Disposition'), id);
  return {
    ok: true,
    data: { blob, filename },
    blob,
    filename,
  };
}

async function pedir<T>(path: string, init: RequestInit = {}, validar?: Validador<T>): Promise<AcademixResult<T>> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
  } catch {
    // Fallo de red o CORS: se degrada igual que un error del servidor.
    return { ok: false, error: normalizarErrorAcademix(0, null) };
  }
  const body = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    return { ok: false, error: normalizarErrorAcademix(response.status, body, response.headers.get('Retry-After')) };
  }
  if (validar && !validar(body)) {
    return { ok: false, error: normalizarErrorAcademix(response.status, null) };
  }
  return { ok: true, data: body as T };
}

async function mapear<T, U>(r: Promise<AcademixResult<T>>, f: (data: T) => U): Promise<AcademixResult<U>> {
  const res = await r;
  return res.ok ? { ok: true, data: f(res.data) } : res;
}

// Titulos de talleres ya vistos (eventoId -> titulo). Las reservas no traen
// titulo, asi que "Mis reservas" reutiliza lo que se listo en los cursos.
const CLAVE_TITULOS = 'yousac.academix.titulos';
const titulosConocidos: Record<string, string> = (() => {
  try {
    const crudo = globalThis.sessionStorage?.getItem(CLAVE_TITULOS);
    const parsed: unknown = crudo ? JSON.parse(crudo) : {};
    return esObjeto(parsed) ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
})();

function recordarTitulos(items: Array<{ eventoId?: unknown; titulo?: unknown }>): void {
  let cambio = false;
  for (const t of items) {
    if (typeof t?.eventoId === 'string' && typeof t.titulo === 'string' && t.titulo.trim()) {
      if (titulosConocidos[t.eventoId] !== t.titulo) {
        titulosConocidos[t.eventoId] = t.titulo;
        cambio = true;
      }
    }
  }
  if (!cambio) return;
  try {
    globalThis.sessionStorage?.setItem(CLAVE_TITULOS, JSON.stringify(titulosConocidos));
  } catch {
    // sin almacenamiento: queda solo en memoria
  }
}

export function titulosTalleresConocidos(): Record<string, string> {
  return { ...titulosConocidos };
}

export const academixApi = {
  listarTalleres: (cursoCodigo: string) =>
    mapear(
      pedir<{ items: TallerAcademix[]; stale?: boolean }>(
        `/api/academix/talleres?cursoCodigo=${encodeURIComponent(cursoCodigo)}`,
        { method: 'GET' },
        tieneItems
      ),
      (d) => {
        recordarTitulos(d.items);
        return { items: d.items, stale: Boolean(d.stale) };
      }
    ),

  // La llave se genera una vez por intencion de clic y se reutiliza en su
  // reintento: Academix devuelve el mismo trackingId (RF-069, CA-05).
  solicitarReserva: (eventoId: string, idempotencyKey: string) =>
    pedir<ReservaAceptada>('/api/academix/reservas', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ eventoId }),
    }, esReservaAceptada),

  obtenerReserva: (trackingId: string) =>
    pedir<ReservaAcademix>(
      `/api/academix/reservas/${encodeURIComponent(trackingId)}`,
      { method: 'GET' },
      esReservaAcademix
    ),

  listarMisReservas: () =>
    mapear(
      pedir<{ items: ReservaAcademix[] }>('/api/academix/reservas', { method: 'GET' }, tieneItems),
      (d) => ({ items: d.items })
    ),

  listarCertificados: pedirCertificados,
  obtenerMisCertificados: pedirCertificados,
  descargarCertificadoPdf: pedirCertificadoPdf,
  descargarCertificado: pedirCertificadoPdf,
};
