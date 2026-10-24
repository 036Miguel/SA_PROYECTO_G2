/**
 * Cliente HTTP de la integracion con Academix (Fase 3, RF-063..RF-068).
 * Habla solo con el api-gateway (/api/academix), con la cookie de sesion.
 *
 * No reutiliza apiFetch porque necesita leer el header Retry-After del 503
 * y no lanzar ante un fallo de red: el bloque de talleres debe degradarse
 * sin romper la vista de clase (RNF-37). Los errores se normalizan a un
 * `kind` para que los componentes no dependan de codigos HTTP crudos.
 */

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

export const academixApi = {
  listarTalleres: (cursoCodigo: string) =>
    mapear(
      pedir<{ items: TallerAcademix[]; stale?: boolean }>(
        `/api/academix/talleres?cursoCodigo=${encodeURIComponent(cursoCodigo)}`,
        { method: 'GET' },
        tieneItems
      ),
      (d) => ({ items: d.items, stale: Boolean(d.stale) })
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
};
