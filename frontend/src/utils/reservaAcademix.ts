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
  const generarLlave = deps.generarLlave ?? (() => crypto.randomUUID());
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

  function consultar(gen: number, trackingId: string) {
    timerPoll = setTimeout(async () => {
      const r = await deps.obtener(trackingId);
      if (gen !== generacion) return;
      // Un error transitorio no corta el polling; el tope de 30 s si.
      if (r.ok) despachar(gen, { tipo: 'actualizada', reserva: r.data });
      if (estado.fase === 'pendiente') {
        consultar(gen, trackingId);
      } else {
        detenerTimers();
      }
    }, intervaloMs);
  }

  async function ejecutar(eventoId: string, llave: string) {
    detenerTimers();
    const gen = ++generacion;
    despachar(gen, { tipo: 'enviar' });
    const r = await deps.solicitar(eventoId, llave);
    if (gen !== generacion) return;
    if (!r.ok) {
      despachar(gen, { tipo: 'fallo_envio', error: r.error });
      return;
    }
    despachar(gen, { tipo: 'aceptada', trackingId: r.data.trackingId });
    timerTope = setTimeout(() => {
      clearTimeout(timerPoll);
      despachar(gen, { tipo: 'tiempo_agotado' });
      generacion++;
    }, timeoutMs);
    consultar(gen, r.data.trackingId);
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
