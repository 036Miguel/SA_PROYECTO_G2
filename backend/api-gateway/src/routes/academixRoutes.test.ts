import { describe, it, expect, beforeEach } from 'vitest';
import { PassThrough, Writable } from 'stream';
import express, { NextFunction, Response } from 'express';
import request from 'supertest';
import * as grpc from '@grpc/grpc-js';
import { buildAcademixRouter, AcademixGrpcClient } from './academixRoutes';
import { correlationId } from '../middleware/correlationId';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { createLogger } from '../logging/logger';

const EVENTO_ID = '3f2b8c1e-9a4d-4c7e-8b21-5d6f0a1b2c3d';
const LLAVE = '7d9f1c2e-1111-4a2b-9c3d-abcdefabcdef';

type Llamada = { rpc: string; req: any; md?: grpc.Metadata };

function grpcError(code: grpc.status, retryAfter?: string) {
  const md = new grpc.Metadata();
  if (retryAfter !== undefined) md.set('retry-after', retryAfter);
  return Object.assign(new Error(`${code} detalle interno`), { code, details: 'detalle interno', metadata: md });
}

class FakeAcademix implements AcademixGrpcClient {
  llamadas: Llamada[] = [];
  respuestas: Record<string, { err?: unknown; res?: unknown }> = {};
  stream: () => PassThrough & { cancel?: () => void } = () => new PassThrough({ objectMode: true });

  private unary(rpc: string) {
    return (req: unknown, md: grpc.Metadata, cb: grpc.requestCallback<unknown>) => {
      this.llamadas.push({ rpc, req, md });
      const r = this.respuestas[rpc] ?? { res: {} };
      setImmediate(() => cb((r.err as grpc.ServiceError) ?? null, r.res));
    };
  }

  listarTalleresPorCurso = this.unary('listarTalleresPorCurso');
  solicitarReserva = this.unary('solicitarReserva');
  obtenerReserva = this.unary('obtenerReserva');
  listarMisReservas = this.unary('listarMisReservas');
  listarCertificados = this.unary('listarCertificados');
  descargarCertificado = (req: unknown, md: grpc.Metadata) => {
    this.llamadas.push({ rpc: 'descargarCertificado', req, md });
    const s = this.stream();
    (s as any).cancel = () => s.destroy();
    return s as any;
  };
}

function autenticado(...roles: string[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    req.usuarioId = '7';
    req.roles = roles;
    next();
  };
}

function capturaLogs() {
  const lineas: Record<string, unknown>[] = [];
  const destino = new Writable({
    write(chunk, _enc, cb) {
      for (const l of chunk.toString().split('\n').filter(Boolean)) lineas.push(JSON.parse(l));
      cb();
    },
  });
  return { lineas, logger: createLogger({ destination: destino }) };
}

let fake: FakeAcademix;
let logs: ReturnType<typeof capturaLogs>;

function app(...roles: string[]) {
  const a = express();
  a.use(express.json());
  a.use(correlationId);
  a.use(
    '/api/academix',
    buildAcademixRouter({ client: fake, requireAuth: autenticado(...roles) as any, logger: logs.logger })
  );
  return a;
}

beforeEach(() => {
  fake = new FakeAcademix();
  logs = capturaLogs();
});

describe('GET /talleres', () => {
  it('cualquier rol autenticado recibe items y stale, con correlation id en metadata', async () => {
    fake.respuestas.listarTalleresPorCurso = { res: { items: [{ eventoId: EVENTO_ID, titulo: 'Go' }], stale: true } };

    const res = await request(app('Catedratico')).get('/api/academix/talleres?cursoCodigo=AED').set('X-Correlation-Id', 'corr-1');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [{ eventoId: EVENTO_ID, titulo: 'Go' }], stale: true });
    expect(res.headers['x-correlation-id']).toBe('corr-1');
    expect(fake.llamadas[0].req).toEqual({ cursoCodigo: 'AED' });
    expect(fake.llamadas[0].md?.get('x-correlation-id')).toEqual(['corr-1']);
  });

  it('normaliza respuesta vacia', async () => {
    const res = await request(app('Estudiante')).get('/api/academix/talleres?cursoCodigo=AED');

    expect(res.body).toEqual({ items: [], stale: false });
  });

  it.each([[''], ['AED-1'], ['A'.repeat(21)], ['AED%20OR%201']])('rechaza cursoCodigo invalido %s', async (codigo) => {
    const res = await request(app('Estudiante')).get(`/api/academix/talleres?cursoCodigo=${codigo}`);

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(fake.llamadas).toHaveLength(0);
  });

  it('rechaza cursoCodigo repetido (arreglo)', async () => {
    const res = await request(app('Estudiante')).get('/api/academix/talleres?cursoCodigo=A&cursoCodigo=B');

    expect(res.status).toBe(400);
  });

  it('usa el requireAuth inyectado', async () => {
    const a = express();
    a.use(
      '/api/academix',
      buildAcademixRouter({
        client: fake,
        requireAuth: ((_req: unknown, res: Response) => res.status(401).json({ success: false })) as any,
        logger: logs.logger,
      })
    );

    const res = await request(a).get('/api/academix/talleres?cursoCodigo=AED');

    expect(res.status).toBe(401);
    expect(fake.llamadas).toHaveLength(0);
  });
});

describe('mapeo de status gRPC a HTTP', () => {
  it.each([
    [grpc.status.FAILED_PRECONDITION, 422],
    [grpc.status.ALREADY_EXISTS, 409],
    [grpc.status.NOT_FOUND, 404],
    [grpc.status.INVALID_ARGUMENT, 400],
    [grpc.status.INTERNAL, 500],
    [grpc.status.DEADLINE_EXCEEDED, 502],
    [grpc.status.PERMISSION_DENIED, 502],
    [grpc.status.UNKNOWN, 502],
  ])('codigo gRPC %i -> HTTP %i sin filtrar detalles internos', async (code, http) => {
    fake.respuestas.listarMisReservas = { err: grpcError(code) };

    const res = await request(app('Estudiante')).get('/api/academix/reservas');

    expect(res.status).toBe(http);
    expect(res.body.success).toBe(false);
    expect(typeof res.body.message).toBe('string');
    expect(JSON.stringify(res.body)).not.toContain('detalle interno');
    expect(res.headers['retry-after']).toBeUndefined();
  });

  it('UNAVAILABLE -> 503 copiando el trailer retry-after', async () => {
    fake.respuestas.listarMisReservas = { err: grpcError(grpc.status.UNAVAILABLE, '5') };

    const res = await request(app('Estudiante')).get('/api/academix/reservas');

    expect(res.status).toBe(503);
    expect(res.headers['retry-after']).toBe('5');
  });

  it.each([[undefined], ['abc'], ['-3'], ['99999999']])('UNAVAILABLE con trailer %s usa Retry-After 30', async (valor) => {
    fake.respuestas.listarMisReservas = { err: grpcError(grpc.status.UNAVAILABLE, valor) };

    const res = await request(app('Estudiante')).get('/api/academix/reservas');

    expect(res.status).toBe(503);
    expect(res.headers['retry-after']).toBe('30');
  });

  it('error sin code ni metadata (fallo inesperado) -> 502', async () => {
    fake.respuestas.listarMisReservas = { err: new Error('boom') };

    const res = await request(app('Estudiante')).get('/api/academix/reservas');

    expect(res.status).toBe(502);
  });

  it('registra el fallo con correlation_id y codigo gRPC', async () => {
    fake.respuestas.listarMisReservas = { err: grpcError(grpc.status.INTERNAL) };

    await request(app('Estudiante')).get('/api/academix/reservas').set('X-Correlation-Id', 'corr-err');

    const l = logs.lineas.find((x) => x.correlation_id === 'corr-err');
    expect(l).toMatchObject({ 'log.level': 'ERROR', 'grpc.code': 'INTERNAL', 'http.status': 500 });
  });
});

describe('POST /reservas', () => {
  it('202 con trackingId y estado, reenviando Idempotency-Key y usuarioId', async () => {
    fake.respuestas.solicitarReserva = { res: { trackingId: 'trk-1', estado: 'pendiente' } };

    const res = await request(app('Estudiante'))
      .post('/api/academix/reservas')
      .set('Idempotency-Key', LLAVE)
      .set('X-Correlation-Id', 'corr-post')
      .send({ eventoId: EVENTO_ID, usuarioId: 999 });

    expect(res.status).toBe(202);
    expect(res.body).toEqual({ trackingId: 'trk-1', estado: 'pendiente' });
    expect(fake.llamadas[0].req).toEqual({ usuarioId: 7, eventoId: EVENTO_ID, idempotencyKey: LLAVE });
    expect(fake.llamadas[0].md?.get('x-correlation-id')).toEqual(['corr-post']);
  });

  it('sin Idempotency-Key envia llave vacia (la genera el servicio)', async () => {
    fake.respuestas.solicitarReserva = { res: { trackingId: 'trk-2', estado: 'pendiente' } };

    const res = await request(app('Estudiante')).post('/api/academix/reservas').send({ eventoId: EVENTO_ID });

    expect(res.status).toBe(202);
    expect(fake.llamadas[0].req.idempotencyKey).toBe('');
  });

  it.each([[undefined], [''], ['no-es-uuid'], [123]])('rechaza eventoId invalido %s', async (eventoId) => {
    const res = await request(app('Estudiante')).post('/api/academix/reservas').send({ eventoId });

    expect(res.status).toBe(400);
    expect(fake.llamadas).toHaveLength(0);
  });

  it.each([['corta'], ['con espacio x'], ['k'.repeat(129)], ['abc<>def12']])(
    'rechaza Idempotency-Key malformada %s',
    async (llave) => {
      const res = await request(app('Estudiante'))
        .post('/api/academix/reservas')
        .set('Idempotency-Key', llave)
        .send({ eventoId: EVENTO_ID });

      expect(res.status).toBe(400);
      expect(fake.llamadas).toHaveLength(0);
    }
  );

  it('estudiante sin carne -> 422', async () => {
    fake.respuestas.solicitarReserva = { err: grpcError(grpc.status.FAILED_PRECONDITION) };

    const res = await request(app('Estudiante')).post('/api/academix/reservas').send({ eventoId: EVENTO_ID });

    expect(res.status).toBe(422);
  });

  it('reserva activa duplicada -> 409', async () => {
    fake.respuestas.solicitarReserva = { err: grpcError(grpc.status.ALREADY_EXISTS) };

    const res = await request(app('Estudiante')).post('/api/academix/reservas').send({ eventoId: EVENTO_ID });

    expect(res.status).toBe(409);
  });
});

describe('reservas y certificados del estudiante', () => {
  it('GET /reservas/:trackingId devuelve la reserva', async () => {
    const reserva = { trackingId: 'trk-1', eventoId: EVENTO_ID, estado: 'confirmada', ticketId: 'T-1' };
    fake.respuestas.obtenerReserva = { res: reserva };

    const res = await request(app('Estudiante')).get('/api/academix/reservas/trk-1');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(reserva);
    expect(fake.llamadas[0].req).toEqual({ usuarioId: 7, trackingId: 'trk-1' });
  });

  it('GET /reservas/:trackingId rechaza ids invalidos', async () => {
    const res = await request(app('Estudiante')).get(`/api/academix/reservas/${'a'.repeat(65)}`);

    expect(res.status).toBe(400);
    expect(fake.llamadas).toHaveLength(0);
  });

  it('GET /reservas lista con usuarioId', async () => {
    fake.respuestas.listarMisReservas = { res: { items: [{ trackingId: 'trk-1' }] } };

    const res = await request(app('Estudiante')).get('/api/academix/reservas');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [{ trackingId: 'trk-1' }] });
    expect(fake.llamadas[0].req).toEqual({ usuarioId: 7 });
  });

  it('GET /certificados lista con usuarioId', async () => {
    fake.respuestas.listarCertificados = { res: {} };

    const res = await request(app('Estudiante')).get('/api/academix/certificados');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [] });
    expect(fake.llamadas[0].req).toEqual({ usuarioId: 7 });
  });

  it.each([
    ['post', '/api/academix/reservas'],
    ['get', '/api/academix/reservas'],
    ['get', '/api/academix/reservas/trk-1'],
    ['get', '/api/academix/certificados'],
    ['get', '/api/academix/certificados/c-1/pdf'],
  ])('%s %s exige rol Estudiante (403 para Catedratico)', async (metodo, ruta) => {
    const r = request(app('Catedratico'));
    const res = metodo === 'post' ? await r.post(ruta).send({ eventoId: EVENTO_ID }) : await r.get(ruta);

    expect(res.status).toBe(403);
    expect(fake.llamadas).toHaveLength(0);
  });
});

describe('GET /certificados/:certificadoId/pdf', () => {
  function streamCon(pasos: (s: PassThrough) => void) {
    return () => {
      const s = new PassThrough({ objectMode: true });
      setImmediate(() => pasos(s));
      return s;
    };
  }

  it('transmite todos los fragmentos con los headers correctos', async () => {
    fake.stream = streamCon((s) => {
      s.write({ datos: Buffer.from('%PDF-'), contentType: 'application/pdf' });
      s.write({ datos: Buffer.from('1.7 '), contentType: '' });
      s.end({ datos: Buffer.from('%%EOF'), contentType: '' });
    });

    const res = await request(app('Estudiante'))
      .get('/api/academix/certificados/cert-9/pdf')
      .set('X-Correlation-Id', 'corr-pdf')
      .responseType('blob');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toBe('attachment; filename="certificado-cert-9.pdf"');
    expect(Buffer.from(res.body).toString()).toBe('%PDF-1.7 %%EOF');
    expect(fake.llamadas[0].req).toEqual({ usuarioId: 7, certificadoId: 'cert-9' });
    expect(fake.llamadas[0].md?.get('x-correlation-id')).toEqual(['corr-pdf']);
  });

  it('usa application/pdf si el primer fragmento no trae content type valido', async () => {
    fake.stream = streamCon((s) => s.end({ datos: Buffer.from('x'), contentType: 'text/html\r\nX-Evil: 1' }));

    const res = await request(app('Estudiante')).get('/api/academix/certificados/cert-9/pdf').responseType('blob');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['x-evil']).toBeUndefined();
  });

  it('error antes del primer fragmento se mapea como status gRPC', async () => {
    fake.stream = streamCon((s) => s.destroy(grpcError(grpc.status.NOT_FOUND)));

    const res = await request(app('Estudiante')).get('/api/academix/certificados/cert-9/pdf');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('UNAVAILABLE antes del primer fragmento -> 503 con Retry-After', async () => {
    fake.stream = streamCon((s) => s.destroy(grpcError(grpc.status.UNAVAILABLE, '7')));

    const res = await request(app('Estudiante')).get('/api/academix/certificados/cert-9/pdf');

    expect(res.status).toBe(503);
    expect(res.headers['retry-after']).toBe('7');
  });

  it('stream vacio -> 502', async () => {
    fake.stream = streamCon((s) => s.end());

    const res = await request(app('Estudiante')).get('/api/academix/certificados/cert-9/pdf');

    expect(res.status).toBe(502);
  });

  it('error a mitad del stream corta la respuesta y registra ERROR', async () => {
    fake.stream = streamCon((s) => {
      s.write({ datos: Buffer.from('%PDF-'), contentType: 'application/pdf' });
      setTimeout(() => s.destroy(grpcError(grpc.status.UNAVAILABLE)), 30);
    });

    const resultado = await request(app('Estudiante'))
      .get('/api/academix/certificados/cert-9/pdf')
      .set('X-Correlation-Id', 'corr-mid')
      .responseType('blob')
      .then(
        () => null,
        (e: unknown) => e
      );

    expect(resultado).toBeInstanceOf(Error);
    const l = logs.lineas.find((x) => x.correlation_id === 'corr-mid' && x['log.level'] === 'ERROR');
    expect(l).toBeDefined();
  });

  it('rechaza certificadoId invalido', async () => {
    const res = await request(app('Estudiante')).get(`/api/academix/certificados/${'c'.repeat(65)}/pdf`);

    expect(res.status).toBe(400);
    expect(fake.llamadas).toHaveLength(0);
  });
});
