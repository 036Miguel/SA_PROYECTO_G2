import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AcademixResult, ReservaAcademix } from '../api/academixApi';
import {
  crearControladorReserva,
  EstadoReservaUI,
  generarLlaveIdempotencia,
  INTERVALO_POLLING_MS,
  reducirReserva,
  TIMEOUT_POLLING_MS,
} from './reservaAcademix';

function reserva(parcial: Partial<ReservaAcademix>): ReservaAcademix {
  return {
    trackingId: 'trk_1',
    eventoId: 'evt-1',
    estado: 'pendiente',
    ticketId: '',
    codigoValidacion: '',
    motivoRechazo: '',
    fechaCreacion: '',
    fechaProcesado: '',
    ...parcial,
  };
}

const ok = <T,>(data: T): AcademixResult<T> => ({ ok: true, data });

function montar(opciones: {
  obtener?: ReturnType<typeof vi.fn>;
  solicitar?: ReturnType<typeof vi.fn>;
  llaves?: string[];
}) {
  const estados: EstadoReservaUI[] = [];
  const llaves = [...(opciones.llaves ?? ['llave-0001', 'llave-0002', 'llave-0003'])];
  const solicitar =
    opciones.solicitar ?? vi.fn().mockResolvedValue(ok({ trackingId: 'trk_1', estado: 'pendiente' }));
  const obtener = opciones.obtener ?? vi.fn().mockResolvedValue(ok(reserva({})));
  const controlador = crearControladorReserva({
    solicitar,
    obtener,
    generarLlave: () => llaves.shift() ?? 'llave-extra',
    onCambio: (e) => estados.push(e),
  });
  return { controlador, solicitar, obtener, estados, ultimo: () => estados[estados.length - 1] };
}

describe('crearControladorReserva', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('usa intervalo de 2 s y tope de 30 s', () => {
    expect(INTERVALO_POLLING_MS).toBe(2000);
    expect(TIMEOUT_POLLING_MS).toBe(30000);
  });

  it('pendiente -> pendiente -> confirmada detiene el polling y expone el ticket', async () => {
    const obtener = vi
      .fn()
      .mockResolvedValueOnce(ok(reserva({ estado: 'pendiente' })))
      .mockResolvedValueOnce(ok(reserva({ estado: 'pendiente' })))
      .mockResolvedValueOnce(ok(reserva({ estado: 'confirmada', ticketId: 'TCK-9', codigoValidacion: 'VAL-777' })));
    const { controlador, ultimo } = montar({ obtener });

    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(0);
    expect(ultimo()).toEqual({ fase: 'pendiente', trackingId: 'trk_1' });

    await vi.advanceTimersByTimeAsync(INTERVALO_POLLING_MS * 3);
    expect(ultimo()).toEqual({
      fase: 'confirmada',
      trackingId: 'trk_1',
      estado: 'confirmada',
      ticketId: 'TCK-9',
      codigoValidacion: 'VAL-777',
    });

    await vi.advanceTimersByTimeAsync(TIMEOUT_POLLING_MS);
    expect(obtener).toHaveBeenCalledTimes(3);
    expect(ultimo().fase).toBe('confirmada');
  });

  it('rechazada detiene el polling con el motivo', async () => {
    const obtener = vi
      .fn()
      .mockResolvedValueOnce(ok(reserva({ estado: 'rechazada', motivoRechazo: 'Sin cupos' })));
    const { controlador, ultimo } = montar({ obtener });

    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(INTERVALO_POLLING_MS);
    expect(ultimo()).toEqual({ fase: 'rechazada', trackingId: 'trk_1', motivo: 'Sin cupos' });

    await vi.advanceTimersByTimeAsync(TIMEOUT_POLLING_MS);
    expect(obtener).toHaveBeenCalledTimes(1);
  });

  it('agota el tiempo a los 30 s si sigue pendiente, y no vuelve a consultar', async () => {
    const { controlador, obtener, ultimo } = montar({});

    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(TIMEOUT_POLLING_MS - 1);
    expect(ultimo().fase).toBe('pendiente');

    await vi.advanceTimersByTimeAsync(1);
    expect(ultimo()).toEqual({ fase: 'tiempo_agotado', trackingId: 'trk_1' });
    const llamadas = obtener.mock.calls.length;
    expect(llamadas).toBe(14);

    await vi.advanceTimersByTimeAsync(TIMEOUT_POLLING_MS);
    expect(obtener).toHaveBeenCalledTimes(llamadas);
  });

  it('un error transitorio al consultar no corta el polling', async () => {
    const obtener = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: { kind: 'no_disponible', status: 503, message: 'x' } })
      .mockResolvedValueOnce(ok(reserva({ estado: 'confirmada', ticketId: 'T', codigoValidacion: 'C' })));
    const { controlador, ultimo } = montar({ obtener });

    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(INTERVALO_POLLING_MS * 2);
    expect(ultimo().fase).toBe('confirmada');
  });

  it('cancelar detiene las consultas y no emite mas estados', async () => {
    const { controlador, obtener, estados } = montar({});

    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(INTERVALO_POLLING_MS);
    expect(obtener).toHaveBeenCalledTimes(1);
    const emitidos = estados.length;

    controlador.cancelar();
    await vi.advanceTimersByTimeAsync(TIMEOUT_POLLING_MS * 2);
    expect(obtener).toHaveBeenCalledTimes(1);
    expect(estados.length).toBe(emitidos);
  });

  it('cancelar mientras el POST esta en vuelo ignora su respuesta', async () => {
    let resolver: (v: unknown) => void = () => undefined;
    const solicitar = vi.fn().mockReturnValue(new Promise((r) => (resolver = r)));
    const { controlador, obtener, ultimo } = montar({ solicitar });

    controlador.reservar('evt-1');
    expect(ultimo()).toEqual({ fase: 'enviando' });
    controlador.cancelar();
    resolver(ok({ trackingId: 'trk_1', estado: 'pendiente' }));
    await vi.advanceTimersByTimeAsync(TIMEOUT_POLLING_MS);
    expect(ultimo()).toEqual({ fase: 'enviando' });
    expect(obtener).not.toHaveBeenCalled();
  });

  it('reintentar reutiliza la misma Idempotency-Key y un nuevo clic genera otra', async () => {
    const solicitar = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: { kind: 'no_disponible', status: 503, message: 'x', retryAfterSegundos: 5 } })
      .mockResolvedValue(ok({ trackingId: 'trk_1', estado: 'pendiente' }));
    const { controlador, ultimo } = montar({ solicitar, llaves: ['llave-A-0001', 'llave-B-0002'] });

    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(0);
    expect(ultimo()).toEqual({
      fase: 'fallida',
      error: { kind: 'no_disponible', status: 503, message: 'x', retryAfterSegundos: 5 },
    });

    expect(controlador.reintentar()).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(solicitar).toHaveBeenNthCalledWith(1, 'evt-1', 'llave-A-0001');
    expect(solicitar).toHaveBeenNthCalledWith(2, 'evt-1', 'llave-A-0001');

    controlador.cancelar();
    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(0);
    expect(solicitar).toHaveBeenNthCalledWith(3, 'evt-1', 'llave-B-0002');
  });

  it('reintentar sin un intento fallido no hace nada', () => {
    const { controlador, solicitar } = montar({});
    expect(controlador.reintentar()).toBe(false);
    expect(solicitar).not.toHaveBeenCalled();
  });

  it('nunca escribe el codigo de validacion en la consola', async () => {
    const espias = (['log', 'info', 'debug', 'warn', 'error'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => undefined)
    );
    const obtener = vi
      .fn()
      .mockResolvedValue(ok(reserva({ estado: 'confirmada', ticketId: 'T', codigoValidacion: 'SECRETO-1' })));
    const { controlador } = montar({ obtener });

    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(INTERVALO_POLLING_MS);

    for (const espia of espias) expect(espia).not.toHaveBeenCalled();
  });
});

describe('reducirReserva', () => {
  it('asistida cuenta como estado final con ticket', () => {
    const e = reducirReserva(
      { fase: 'pendiente', trackingId: 'trk_1' },
      { tipo: 'actualizada', reserva: reserva({ estado: 'asistida', ticketId: 'T', codigoValidacion: 'C' }) }
    );
    expect(e).toEqual({ fase: 'confirmada', trackingId: 'trk_1', estado: 'asistida', ticketId: 'T', codigoValidacion: 'C' });
  });

  it('una actualizacion pendiente mantiene la fase pendiente', () => {
    const e = reducirReserva({ fase: 'pendiente', trackingId: 'trk_1' }, { tipo: 'actualizada', reserva: reserva({}) });
    expect(e).toEqual({ fase: 'pendiente', trackingId: 'trk_1' });
  });

  it('tiempo_agotado solo aplica mientras esta pendiente', () => {
    const final: EstadoReservaUI = { fase: 'rechazada', trackingId: 'trk_1', motivo: 'x' };
    expect(reducirReserva(final, { tipo: 'tiempo_agotado' })).toBe(final);
  });
});

const PATRON_LLAVE_GATEWAY = /^[A-Za-z0-9_-]{8,128}$/;
const PATRON_UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('generarLlaveIdempotencia (camino por defecto)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('usa crypto.randomUUID cuando existe', () => {
    vi.stubGlobal('crypto', { randomUUID: () => '11111111-2222-4333-8444-555555555555' });
    expect(generarLlaveIdempotencia()).toBe('11111111-2222-4333-8444-555555555555');
  });

  it('sin randomUUID (contexto inseguro) arma un UUID v4 con getRandomValues', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: (b: Uint8Array) => {
        b.fill(0xff);
        return b;
      },
    });
    const llave = generarLlaveIdempotencia();
    expect(llave).toMatch(PATRON_UUID_V4);
    expect(llave).toMatch(PATRON_LLAVE_GATEWAY);
  });

  it('sin crypto usa un token no criptografico que cumple el patron del gateway', () => {
    vi.stubGlobal('crypto', undefined);
    const a = generarLlaveIdempotencia();
    const b = generarLlaveIdempotencia();
    expect(a).toMatch(PATRON_LLAVE_GATEWAY);
    expect(a).not.toBe(b);
  });

  it('reservar sin generarLlave inyectada envia una llave valida aunque falte randomUUID', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('crypto', { getRandomValues: (b: Uint8Array) => b.fill(7) });
    const solicitar = vi.fn().mockResolvedValue(ok({ trackingId: 'trk_1', estado: 'pendiente' }));
    const controlador = crearControladorReserva({
      solicitar,
      obtener: vi.fn().mockResolvedValue(ok(reserva({}))),
      onCambio: () => {},
    });
    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(0);
    controlador.cancelar();
    vi.useRealTimers();
    expect(solicitar).toHaveBeenCalledTimes(1);
    expect(solicitar.mock.calls[0][1]).toMatch(PATRON_LLAVE_GATEWAY);
  });
});

// Sin @types/node: solo se necesita el emisor de eventos del proceso de vitest.
interface ProcesoNode {
  on(evento: 'unhandledRejection', f: (e: unknown) => void): void;
  off(evento: 'unhandledRejection', f: (e: unknown) => void): void;
}
const process = (globalThis as unknown as { process: ProcesoNode }).process;

describe('crearControladorReserva: respuestas inesperadas', () => {
  const rechazos: unknown[] = [];
  const alRechazar = (e: unknown) => rechazos.push(e);

  beforeEach(() => {
    rechazos.length = 0;
    process.on('unhandledRejection', alRechazar);
    vi.useFakeTimers();
  });
  afterEach(() => {
    process.off('unhandledRejection', alRechazar);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('un 202 sin trackingId (cuerpo vacio) termina en fallida y permite reintentar', async () => {
    const solicitar = vi
      .fn()
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok({ trackingId: 'trk_1', estado: 'pendiente' }));
    const { controlador, ultimo } = montar({ solicitar });

    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(0);
    expect(ultimo().fase).toBe('fallida');

    expect(controlador.reintentar()).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(ultimo()).toEqual({ fase: 'pendiente', trackingId: 'trk_1' });
    controlador.cancelar();
    expect(rechazos).toEqual([]);
  });

  it('solicitar que lanza no deja la UI en enviando', async () => {
    const solicitar = vi.fn().mockRejectedValue(new TypeError('boom'));
    const { controlador, ultimo } = montar({ solicitar });
    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(0);
    expect(ultimo().fase).toBe('fallida');
    expect(controlador.reintentar()).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    controlador.cancelar();
    expect(rechazos).toEqual([]);
  });

  it('obtener que devuelve null durante el polling termina en fallida, sin rechazo no manejado', async () => {
    const obtener = vi.fn().mockResolvedValue(null);
    const { controlador, ultimo } = montar({ obtener });
    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(INTERVALO_POLLING_MS + 10);
    expect(ultimo().fase).toBe('fallida');
    // El polling se detuvo: no hay mas consultas.
    const llamadas = obtener.mock.calls.length;
    await vi.advanceTimersByTimeAsync(INTERVALO_POLLING_MS * 3);
    expect(obtener.mock.calls.length).toBe(llamadas);
    expect(controlador.reintentar()).toBe(true);
    controlador.cancelar();
    expect(rechazos).toEqual([]);
  });

  it('obtener que lanza durante el polling termina en fallida', async () => {
    const obtener = vi.fn().mockRejectedValue(new Error('red'));
    const { controlador, ultimo } = montar({ obtener });
    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(INTERVALO_POLLING_MS + 10);
    expect(ultimo().fase).toBe('fallida');
    controlador.cancelar();
    expect(rechazos).toEqual([]);
  });

  it('un error transitorio normalizado (cuerpo invalido) sigue consultando hasta el tope', async () => {
    const obtener = vi.fn().mockResolvedValue({ ok: false, error: { kind: 'error', status: 200, message: 'x' } });
    const { controlador, ultimo } = montar({ obtener });
    controlador.reservar('evt-1');
    await vi.advanceTimersByTimeAsync(TIMEOUT_POLLING_MS + 10);
    expect(ultimo()).toEqual({ fase: 'tiempo_agotado', trackingId: 'trk_1' });
    controlador.cancelar();
  });
});
