import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { academixApi, normalizarErrorAcademix } from './academixApi';

function respuesta(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

describe('normalizarErrorAcademix', () => {
  it.each([
    [422, 'sin_carne'],
    [409, 'duplicada'],
    [404, 'no_encontrada'],
    [503, 'no_disponible'],
    [400, 'invalida'],
    [500, 'error'],
    [502, 'error'],
    [401, 'error'],
    [0, 'error'],
  ] as const)('status %i -> %s', (status, kind) => {
    expect(normalizarErrorAcademix(status, {}).kind).toBe(kind);
  });

  it('conserva el mensaje del gateway cuando viene', () => {
    const e = normalizarErrorAcademix(409, { success: false, message: 'Ya tienes una reserva activa para este taller.' });
    expect(e.message).toBe('Ya tienes una reserva activa para este taller.');
    expect(e.status).toBe(409);
  });

  it('usa un mensaje por defecto cuando el cuerpo no trae message', () => {
    expect(normalizarErrorAcademix(422, null).message).toMatch(/carné/);
  });

  it('503 conserva los segundos de Retry-After si son validos', () => {
    expect(normalizarErrorAcademix(503, {}, '5').retryAfterSegundos).toBe(5);
    expect(normalizarErrorAcademix(503, {}, 'abc').retryAfterSegundos).toBeUndefined();
    expect(normalizarErrorAcademix(503, {}, null).retryAfterSegundos).toBeUndefined();
  });
});

describe('academixApi', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('listarTalleres parsea items y stale, con credenciales y curso codificado', async () => {
    const taller = {
      eventoId: '7f1c1b5e-1d2a-4c7e-9a51-0e4c6f1b2a3d',
      titulo: 'Grafos en la práctica',
      categoria: 'Taller',
      ponenteNombre: 'Ana López',
      ponenteTitulo: 'Inga.',
      fecha: '2026-11-03',
      hora: '10:00',
      duracion: '2 h',
      cuposTotales: 30,
      cuposDisponibles: 12,
      ubicacion: 'T3-112',
      creditos: 1,
      etiquetas: ['grafos'],
    };
    fetchMock.mockResolvedValue(respuesta(200, { items: [taller], stale: true }));

    const r = await academixApi.listarTalleres('AED');

    expect(r).toEqual({ ok: true, data: { items: [taller], stale: true } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/academix\/talleres\?cursoCodigo=AED$/);
    expect(init.credentials).toBe('include');
  });

  it('listarTalleres acepta items vacios', async () => {
    fetchMock.mockResolvedValue(respuesta(200, { items: [] }));
    expect(await academixApi.listarTalleres('AED')).toEqual({ ok: true, data: { items: [], stale: false } });
  });

  it('un 2xx con cuerpo de forma invalida se normaliza como error, sin lanzar', async () => {
    type R = { ok: boolean; error?: { kind: string } };
    const reservar = () => academixApi.solicitarReserva('evt-1', 'llave-12345678');
    const casos: Array<[string, unknown, () => Promise<R>]> = [
      ['talleres sin items', {}, () => academixApi.listarTalleres('AED')],
      ['talleres items no arreglo', { items: 'x' }, () => academixApi.listarTalleres('AED')],
      ['talleres null', null, () => academixApi.listarTalleres('AED')],
      ['mis reservas sin items', {}, () => academixApi.listarMisReservas()],
      ['solicitar sin trackingId', {}, reservar],
      ['solicitar trackingId vacio', { trackingId: '' }, reservar],
      ['solicitar null', null, reservar],
      ['obtener estado desconocido', { trackingId: 'trk_1', estado: 'volando' }, () => academixApi.obtenerReserva('trk_1')],
      ['obtener null', null, () => academixApi.obtenerReserva('trk_1')],
    ];
    for (const [nombre, cuerpo, llamar] of casos) {
      fetchMock.mockResolvedValueOnce(respuesta(200, cuerpo));
      const r = await llamar();
      expect(r.ok, nombre).toBe(false);
      expect(r.error?.kind, nombre).toBe('error');
    }
  });

  it('un 202 con cuerpo no JSON se normaliza como error', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 202,
      headers: { get: () => null },
      json: () => Promise.reject(new SyntaxError('Unexpected end of JSON input')),
    });
    const r = await academixApi.solicitarReserva('evt-1', 'llave-12345678');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('error');
  });

  it('un fallo de red se normaliza como error, sin lanzar', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const r = await academixApi.listarTalleres('AED');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('error');
  });

  it('solicitarReserva envia POST con Idempotency-Key y body {eventoId}', async () => {
    fetchMock.mockResolvedValue(respuesta(202, { trackingId: 'trk_1', estado: 'pendiente' }));

    const r = await academixApi.solicitarReserva('evt-1', 'llave-12345678');

    expect(r).toEqual({ ok: true, data: { trackingId: 'trk_1', estado: 'pendiente' } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/academix\/reservas$/);
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(init.headers['Idempotency-Key']).toBe('llave-12345678');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({ eventoId: 'evt-1' });
  });

  it('solicitarReserva con 422 devuelve sin_carne', async () => {
    fetchMock.mockResolvedValue(respuesta(422, { success: false, message: 'Debes registrar tu carné.' }));
    const r = await academixApi.solicitarReserva('evt-1', 'llave-12345678');
    expect(r).toEqual({
      ok: false,
      error: { kind: 'sin_carne', status: 422, message: 'Debes registrar tu carné.' },
    });
  });

  it('solicitarReserva con 503 expone Retry-After', async () => {
    fetchMock.mockResolvedValue(respuesta(503, { success: false, message: 'No disponible' }, { 'Retry-After': '5' }));
    const r = await academixApi.solicitarReserva('evt-1', 'llave-12345678');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.kind).toBe('no_disponible');
      expect(r.error.retryAfterSegundos).toBe(5);
    }
  });

  it('obtenerReserva codifica el trackingId y devuelve la reserva', async () => {
    const reserva = {
      trackingId: 'trk_1',
      eventoId: 'evt-1',
      estado: 'confirmada',
      ticketId: 'TCK-1',
      codigoValidacion: 'ABC123',
      motivoRechazo: '',
      fechaCreacion: '2026-10-22T10:00:00Z',
      fechaProcesado: '2026-10-22T10:00:03Z',
    };
    fetchMock.mockResolvedValue(respuesta(200, reserva));
    const r = await academixApi.obtenerReserva('trk_1');
    expect(r).toEqual({ ok: true, data: reserva });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/academix\/reservas\/trk_1$/);
  });

  it('listarMisReservas devuelve items', async () => {
    fetchMock.mockResolvedValue(respuesta(200, { items: [] }));
    expect(await academixApi.listarMisReservas()).toEqual({ ok: true, data: { items: [] } });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/academix\/reservas$/);
  });
});
