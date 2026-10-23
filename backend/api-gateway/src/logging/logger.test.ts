import { describe, it, expect } from 'vitest';
import { Writable } from 'stream';
import express from 'express';
import request from 'supertest';
import { createLogger, createHttpLogger } from './logger';
import { correlationId } from '../middleware/correlationId';

function capturar() {
  const lineas: Record<string, unknown>[] = [];
  const destino = new Writable({
    write(chunk, _enc, cb) {
      for (const l of chunk.toString().split('\n').filter(Boolean)) lineas.push(JSON.parse(l));
      cb();
    },
  });
  return { lineas, destino };
}

describe('createLogger', () => {
  it('emite las llaves del contrato de log', () => {
    const { lineas, destino } = capturar();
    const logger = createLogger({ destination: destino, environment: 'prod' });

    logger.info({ correlation_id: 'c-1' }, 'hola');

    const l = lineas[0];
    expect(l['@timestamp']).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(l['log.level']).toBe('INFO');
    expect(l.severity).toBe('INFO');
    expect(l.message).toBe('hola');
    expect(l['service.name']).toBe('api-gateway');
    expect(l['service.system']).toBe('yousac');
    expect(l['service.environment']).toBe('prod');
    expect(l.correlation_id).toBe('c-1');
    expect(l).not.toHaveProperty('msg');
    expect(l).not.toHaveProperty('level');
    expect(l).not.toHaveProperty('time');
  });

  it('usa WARNING como severity de WARN y CRITICAL para FATAL', () => {
    const { lineas, destino } = capturar();
    const logger = createLogger({ destination: destino });

    logger.warn('w');
    logger.error('e');
    logger.fatal('f');

    expect(lineas.map((l) => [l['log.level'], l.severity])).toEqual([
      ['WARN', 'WARNING'],
      ['ERROR', 'ERROR'],
      ['FATAL', 'CRITICAL'],
    ]);
  });

  it('redacta cookies, authorization y tokens', () => {
    const { lineas, destino } = capturar();
    const logger = createLogger({ destination: destino });

    logger.info(
      {
        cookie: 'session_token=abc',
        authorization: 'Bearer xyz',
        token: 't',
        req: { headers: { cookie: 'c', authorization: 'a', 'x-staff-key': 'k' } },
        res: { headers: { 'set-cookie': 's' } },
        datos: { jwtToken: 'j', refreshToken: 'r', codigoValidacion: '1234' },
      },
      'secreto'
    );

    const texto = JSON.stringify(lineas[0]);
    for (const valor of ['session_token=abc', 'Bearer xyz', '"t"', '"c"', '"a"', '"k"', '"s"', '"j"', '"r"', '1234']) {
      expect(texto).not.toContain(valor);
    }
  });
});

describe('createHttpLogger', () => {
  it('registra la peticion con campos http, source.ip, correlation_id y duration_ms', async () => {
    const { lineas, destino } = capturar();
    const logger = createLogger({ destination: destino });
    const app = express();
    app.set('trust proxy', 1);
    app.use(correlationId);
    app.use(createHttpLogger(logger));
    app.get('/api/x', (_req, res) => {
      res.status(404).json({});
    });

    await request(app)
      .get('/api/x?token=secreto')
      .set('X-Correlation-Id', 'corr-123')
      .set('X-Forwarded-For', '190.56.12.3')
      .set('Cookie', 'session_token=abc')
      .set('Authorization', 'Bearer xyz');

    const l = lineas.find((x) => x['http.path'] === '/api/x');
    expect(l).toBeDefined();
    expect(l!['http.method']).toBe('GET');
    expect(l!['http.status']).toBe(404);
    expect(l!['source.ip']).toBe('190.56.12.3');
    expect(l!.correlation_id).toBe('corr-123');
    expect(typeof l!.duration_ms).toBe('number');
    expect(l!['log.level']).toBe('WARN');
    const texto = JSON.stringify(lineas);
    expect(texto).not.toContain('session_token=abc');
    expect(texto).not.toContain('Bearer xyz');
    expect(texto).not.toContain('secreto');
  });

  it('no registra /health', async () => {
    const { lineas, destino } = capturar();
    const app = express();
    app.use(correlationId);
    app.use(createHttpLogger(createLogger({ destination: destino })));
    app.get('/health', (_req, res) => {
      res.json({ status: 'ok' });
    });

    await request(app).get('/health');

    expect(lineas).toHaveLength(0);
  });
});
