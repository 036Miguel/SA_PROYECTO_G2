import { describe, it, expect } from 'vitest';
import { Writable } from 'stream';
import { createLogger } from './logger';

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

describe('createLogger (identity-service)', () => {
  it('emite las llaves del contrato de log', () => {
    const { lineas, destino } = capturar();
    const logger = createLogger({ destination: destino, environment: 'prod' });

    logger.info({ correlation_id: 'c-1' }, 'hola');

    const l = lineas[0];
    expect(l['@timestamp']).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(l['log.level']).toBe('INFO');
    expect(l.severity).toBe('INFO');
    expect(l.message).toBe('hola');
    expect(l['service.name']).toBe('identity-service');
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

  it('redacta password, tokens y cookies', () => {
    const { lineas, destino } = capturar();
    const logger = createLogger({ destination: destino });

    logger.info(
      {
        password: 'secreta',
        refreshToken: 'rt',
        jwtToken: 'jwt',
        idToken: 'google-id-token',
        cookie: 'sid=1',
        req: { headers: { cookie: 'sid=1', authorization: 'Bearer x' } },
        user: { password: 'otra' },
      },
      'datos'
    );

    const texto = JSON.stringify(lineas[0]);
    for (const secreto of ['secreta', '"rt"', '"jwt"', 'google-id-token', 'sid=1', 'Bearer x', 'otra']) {
      expect(texto).not.toContain(secreto);
    }
    expect(texto).toContain('[REDACTED]');
  });

  it('respeta el nivel configurado', () => {
    const { lineas, destino } = capturar();
    const logger = createLogger({ destination: destino, level: 'warn' });

    logger.info('no');
    logger.warn('si');

    expect(lineas).toHaveLength(1);
  });
});
