import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { academixApi, normalizarErrorAcademix, titulosTalleresConocidos } from './academixApi';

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

  it('listarTalleres recuerda los titulos para mostrarlos en Mis reservas', async () => {
    const t = (id: string, titulo: string) => ({ eventoId: id, titulo });
    fetchMock.mockResolvedValue(respuesta(200, { items: [t('evt-x', 'Taller de Git'), t('evt-y', 'Docker')] }));
    await academixApi.listarTalleres('AED');
    expect(titulosTalleresConocidos()).toMatchObject({ 'evt-x': 'Taller de Git', 'evt-y': 'Docker' });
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

  it('listarCertificados y obtenerMisCertificados validan items (valido y revocado) con credenciales', async () => {
    const rawItems = [
      {
        certificadoId: 'cert-1',
        diplomaId: 'dip-1',
        eventoId: 'evt-1',
        eventoNombre: 'Taller de Kubernetes',
        curso: 'Redes de Computadoras 2',
        emitidoEn: '2026-10-20T15:00:00Z',
        creditos: 2,
        estado: 'valido',
        codigoVerificacion: 'VER-001',
        url_verificacion: 'https://academix.usac.edu.gt/verificar/VER-001',
      },
      {
        certificadoId: 'cert-2',
        eventoTitulo: 'Seguridad en APIs',
        fechaEmision: '2026-10-21T10:00:00Z',
        estado: 'revocado',
        codigoAutenticidad: 'VER-002',
        urlVerificacion: 'https://academix.usac.edu.gt/verificar/VER-002',
      },
    ];
    fetchMock.mockResolvedValueOnce(respuesta(200, { items: rawItems }));

    const r = await academixApi.listarCertificados();
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.items).toHaveLength(2);
      expect(r.data.items[0]).toMatchObject({
        certificadoId: 'cert-1',
        eventoId: 'evt-1',
        eventoNombre: 'Taller de Kubernetes',
        eventoTitulo: 'Taller de Kubernetes',
        fechaEmision: '2026-10-20T15:00:00Z',
        codigoVerificacion: 'VER-001',
        codigoAutenticidad: 'VER-001',
        urlVerificacion: 'https://academix.usac.edu.gt/verificar/VER-001',
        estado: 'valido',
      });
      expect(r.data.items[1]).toMatchObject({
        certificadoId: 'cert-2',
        eventoNombre: 'Seguridad en APIs',
        eventoTitulo: 'Seguridad en APIs',
        fechaEmision: '2026-10-21T10:00:00Z',
        codigoVerificacion: 'VER-002',
        codigoAutenticidad: 'VER-002',
        urlVerificacion: 'https://academix.usac.edu.gt/verificar/VER-002',
        estado: 'revocado',
      });
    }
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/academix\/certificados$/);
    expect(init.credentials).toBe('include');

    fetchMock.mockResolvedValueOnce(respuesta(200, { items: [] }));
    expect(await academixApi.obtenerMisCertificados()).toEqual({ ok: true, data: { items: [] } });
  });

  it('listarCertificados maneja 422 (sin_carne), 503 con Retry-After y cuerpos 2xx invalidos', async () => {
    fetchMock.mockResolvedValueOnce(
      respuesta(422, { success: false, code: 'CARNET_REQUERIDO', message: 'Debes registrar tu carné.' })
    );
    const sinCarne = await academixApi.listarCertificados();
    expect(sinCarne).toEqual({
      ok: false,
      error: { kind: 'sin_carne', status: 422, message: 'Debes registrar tu carné.' },
    });

    fetchMock.mockResolvedValueOnce(
      respuesta(503, { success: false, message: 'Academix no disponible' }, { 'Retry-After': '15' })
    );
    const noDisp = await academixApi.listarCertificados();
    expect(noDisp).toEqual({
      ok: false,
      error: {
        kind: 'no_disponible',
        status: 503,
        message: 'Academix no disponible',
        retryAfterSegundos: 15,
      },
    });

    const cuerposInvalidos: unknown[] = [
      null,
      {},
      { items: 'no-es-array' },
      { items: [null] },
      { items: [{ certificadoId: '', estado: 'valido', eventoNombre: 'X', codigoVerificacion: 'C' }] },
      { items: [{ certificadoId: 'c1', estado: 'desconocido', eventoNombre: 'X', codigoVerificacion: 'C' }] },
      { items: [{ certificadoId: 'c1', estado: 'valido', eventoNombre: '', codigoVerificacion: 'C' }] },
    ];
    for (const cuerpo of cuerposInvalidos) {
      fetchMock.mockResolvedValueOnce(respuesta(200, cuerpo));
      const inv = await academixApi.listarCertificados();
      expect(inv.ok).toBe(false);
      if (!inv.ok) expect(inv.error.kind).toBe('error');
    }
  });

  it('descargarCertificadoPdf descarga Blob PDF y extrae filename de Content-Disposition o usa fallback', async () => {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    fetchMock.mockResolvedValueOnce(
      new Response(pdfBytes, {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="diploma-k8s-2026.pdf"',
        },
      })
    );

    const r1 = await academixApi.descargarCertificadoPdf('cert-99');
    expect(r1.ok).toBe(true);
    if (r1.ok) {
      expect(r1.filename).toBe('diploma-k8s-2026.pdf');
      expect(r1.blob).toBeInstanceOf(Blob);
      expect(r1.blob.size).toBe(pdfBytes.byteLength);
      expect(r1.data.filename).toBe('diploma-k8s-2026.pdf');
    }
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/academix\/certificados\/cert-99\/pdf$/);
    expect(init.credentials).toBe('include');

    fetchMock.mockResolvedValueOnce(
      new Response(pdfBytes, {
        status: 200,
        headers: { 'Content-Type': 'application/pdf' },
      })
    );
    const r2 = await academixApi.descargarCertificadoPdf('cert-fallback');
    expect(r2.ok).toBe(true);
    if (r2.ok) {
      expect(r2.filename).toBe('certificado-cert-fallback.pdf');
    }
  });

  it('descargarCertificadoPdf normaliza errores 404, 403, 503 y fallo de red', async () => {
    fetchMock.mockResolvedValueOnce(respuesta(404, { success: false, message: 'Certificado no encontrado.' }));
    const r404 = await academixApi.descargarCertificadoPdf('cert-404');
    expect(r404).toEqual({
      ok: false,
      error: { kind: 'no_encontrada', status: 404, message: 'Certificado no encontrado.' },
    });

    fetchMock.mockResolvedValueOnce(respuesta(403, { success: false, message: 'Acceso denegado.' }));
    const r403 = await academixApi.descargarCertificadoPdf('cert-403');
    expect(r403).toEqual({
      ok: false,
      error: { kind: 'error', status: 403, message: 'Acceso denegado.' },
    });

    fetchMock.mockResolvedValueOnce(
      respuesta(503, { success: false, message: 'No disponible' }, { 'Retry-After': '10' })
    );
    const r503 = await academixApi.descargarCertificadoPdf('cert-503');
    expect(r503).toEqual({
      ok: false,
      error: { kind: 'no_disponible', status: 503, message: 'No disponible', retryAfterSegundos: 10 },
    });

    fetchMock.mockRejectedValueOnce(new TypeError('Network error'));
    const rNet = await academixApi.descargarCertificadoPdf('cert-net');
    expect(rNet.ok).toBe(false);
    if (!rNet.ok) expect(rNet.error.kind).toBe('error');
  });
});
