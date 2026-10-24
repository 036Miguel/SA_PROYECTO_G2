import type { AcademixError, AcademixResult, ReservaAcademix, ReservaAceptada } from '../api/academixApi';

/**
 * Logica pura de la reserva con un clic (RF-066, RF-067, design §6.2):
 * POST con Idempotency-Key -> 202 {trackingId} -> consulta del estado cada
 * 2 s hasta un estado final o 30 s. Sin React: el hook solo la monta y la
 * cancela al desmontar. Nunca escribe el codigo de validacion en consola.
 */

export const INTERVALO_POLLING_MS = 2000;
export const TIMEOUT_POLLING_MS = 30000;

export type EstadoReservaUI =
  | { fase: 'inactiva' }
  | { fase: 'enviando' }
  | { fase: 'pendiente'; trackingId: string }
  | {
      fase: 'confirmada';
      trackingId: string;
      estado: 'confirmada' | 'asistida';
      ticketId: string;
      codigoValidacion: string;
    }
  | { fase: 'rechazada'; trackingId: string; motivo: string }
  | { fase: 'tiempo_agotado'; trackingId: string }
  | { fase: 'fallida'; error: AcademixError };

export type AccionReserva =
  | { tipo: 'enviar' }
  | { tipo: 'aceptada'; trackingId: string }
  | { tipo: 'fallo_envio'; error: AcademixError }
  | { tipo: 'actualizada'; reserva: ReservaAcademix }
  | { tipo: 'tiempo_agotado' };

export const ESTADO_INICIAL_RESERVA: EstadoReservaUI = { fase: 'inactiva' };

export function reducirReserva(estado: EstadoReservaUI, accion: AccionReserva): EstadoReservaUI {
  switch (accion.tipo) {
    case 'enviar':
      return { fase: 'enviando' };
    case 'aceptada':
      return { fase: 'pendiente', trackingId: accion.trackingId };
    case 'fallo_envio':
      return { fase: 'fallida', error: accion.error };
    case 'actualizada': {
      if (estado.fase !== 'pendiente') return estado;
      const r = accion.reserva;
      if (r.estado === 'confirmada' || r.estado === 'asistida') {
        return {
          fase: 'confirmada',
          trackingId: estado.trackingId,
          estado: r.estado,
          ticketId: r.ticketId,
          codigoValidacion: r.codigoValidacion,
        };
      }
      if (r.estado === 'rechazada') {
        return { fase: 'rechazada', trackingId: estado.trackingId, motivo: r.motivoRechazo };
      }
      return estado;
    }
    case 'tiempo_agotado':
      return estado.fase === 'pendiente' ? { fase: 'tiempo_agotado', trackingId: estado.trackingId } : estado;
  }
}

const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));

/**
 * Idempotency-Key de un clic (el gateway exige ^[A-Za-z0-9_-]{8,128}$).
 * crypto.randomUUID solo existe en contextos seguros (HTTPS/localhost), asi
 * que se cae a getRandomValues (UUID v4, RFC 4122) y, si ni eso existe, a un
 * token no criptografico: la llave solo evita duplicar la misma intencion de
 * clic, no es un secreto, y es preferible a que el boton no haga nada.
 */
export function generarLlaveIdempotencia(c: Partial<Crypto> | undefined = globalThis.crypto): string {
  if (typeof c?.randomUUID === 'function') return c.randomUUID();
  if (typeof c?.getRandomValues === 'function') {
    const b = c.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => HEX[x]);
    return `${h.slice(0, 4).join('')}-${h.slice(4, 6).join('')}-${h.slice(6, 8).join('')}-${h.slice(8, 10).join('')}-${h.slice(10).join('')}`;
  }
  const azar = () => Math.random().toString(36).slice(2).padEnd(10, '0').slice(0, 10);
  return `k-${Date.now().toString(36)}-${azar()}-${azar()}`;
}

export interface DependenciasReserva {
  solicitar(eventoId: string, idempotencyKey: string): Promise<AcademixResult<ReservaAceptada>>;
  obtener(trackingId: string): Promise<AcademixResult<ReservaAcademix>>;
  onCambio(estado: EstadoReservaUI): void;
  generarLlave?: () => string;
  intervaloMs?: number;
  timeoutMs?: number;
}

export interface ControladorReserva {
  /** Nuevo clic: genera una Idempotency-Key nueva. */
  reservar(eventoId: string): void;
  /** Reintento del ultimo clic fallido: reutiliza su Idempotency-Key. */
  reintentar(): boolean;
  /** Detiene POST/polling en curso y no emite mas estados (desmontaje). */
  cancelar(): void;
}

export function crearControladorReserva(deps: DependenciasReserva): ControladorReserva {
  const generarLlave = deps.generarLlave ?? (() => generarLlaveIdempotencia());
  const intervaloMs = deps.intervaloMs ?? INTERVALO_POLLING_MS;
  const timeoutMs = deps.timeoutMs ?? TIMEOUT_POLLING_MS;

  let estado: EstadoReservaUI = ESTADO_INICIAL_RESERVA;
  let intento: { eventoId: string; llave: string } | null = null;
  // Cada ejecucion tiene su generacion; las respuestas de una generacion
  // vieja (cancelada) se descartan.
  let generacion = 0;
  let timerPoll: ReturnType<typeof setTimeout> | undefined;
  let timerTope: ReturnType<typeof setTimeout> | undefined;

  function detenerTimers() {
    clearTimeout(timerPoll);
    clearTimeout(timerTope);
    timerPoll = undefined;
    timerTope = undefined;
  }

  function despachar(gen: number, accion: AccionReserva) {
    if (gen !== generacion) return;
    const siguiente = reducirReserva(estado, accion);
    if (siguiente === estado) return;
    estado = siguiente;
    deps.onCambio(estado);
  }

  const ERROR_INESPERADO: AcademixError = {
    kind: 'error',
    status: 0,
    message: 'No se pudo completar la solicitud con Academix.',
  };

  // Cualquier excepcion inesperada deja la UI en `fallida` (con reintento)
  // en lugar de colgada en "enviando"/"pendiente" o de un rechazo no manejado.
  function fallar(gen: number) {
    detenerTimers();
    try {
      despachar(gen, { tipo: 'fallo_envio', error: ERROR_INESPERADO });
    } catch {
      // onCambio fallo al notificar; no hay mas que hacer.
    }
  }

  function consultar(gen: number, trackingId: string) {
    timerPoll = setTimeout(async () => {
      try {
        const r = await deps.obtener(trackingId);
        if (gen !== generacion) return;
        // Un error transitorio no corta el polling; el tope de 30 s si.
        if (r.ok) despachar(gen, { tipo: 'actualizada', reserva: r.data });
        if (estado.fase === 'pendiente') {
          consultar(gen, trackingId);
        } else {
          detenerTimers();
        }
      } catch {
        fallar(gen);
      }
    }, intervaloMs);
  }

  async function ejecutar(eventoId: string, llave: string) {
    detenerTimers();
    const gen = ++generacion;
    try {
      despachar(gen, { tipo: 'enviar' });
      const r = await deps.solicitar(eventoId, llave);
      if (gen !== generacion) return;
      if (!r.ok) {
        despachar(gen, { tipo: 'fallo_envio', error: r.error });
        return;
      }
      const trackingId = r.data.trackingId;
      if (typeof trackingId !== 'string' || trackingId === '') {
        fallar(gen);
        return;
      }
      despachar(gen, { tipo: 'aceptada', trackingId });
      timerTope = setTimeout(() => {
        clearTimeout(timerPoll);
        despachar(gen, { tipo: 'tiempo_agotado' });
        generacion++;
      }, timeoutMs);
      consultar(gen, trackingId);
    } catch {
      fallar(gen);
    }
  }

  return {
    reservar(eventoId) {
      intento = { eventoId, llave: generarLlave() };
      void ejecutar(intento.eventoId, intento.llave);
    },
    reintentar() {
      if (!intento || estado.fase !== 'fallida') return false;
      void ejecutar(intento.eventoId, intento.llave);
      return true;
    },
    cancelar() {
      generacion++;
      detenerTimers();
    },
  };
}
