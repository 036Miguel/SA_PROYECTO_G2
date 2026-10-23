import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { correlationId, correlationMetadata } from './correlationId';

function app() {
  const a = express();
  a.use(correlationId);
  a.get('/eco', (req, res) => {
    const md = correlationMetadata(req);
    res.json({ id: req.correlationId, md: md.get('x-correlation-id') });
  });
  return a;
}

describe('correlationId', () => {
  it('genera un id cuando no viene el header', async () => {
    const res = await request(app()).get('/eco');

    expect(res.body.id).toMatch(/^[A-Za-z0-9._-]{8,128}$/);
    expect(res.headers['x-correlation-id']).toBe(res.body.id);
    expect(res.body.md).toEqual([res.body.id]);
  });

  it('reutiliza un id valido', async () => {
    const res = await request(app()).get('/eco').set('X-Correlation-Id', 'req-6f1c.abc_01');

    expect(res.body.id).toBe('req-6f1c.abc_01');
    expect(res.headers['x-correlation-id']).toBe('req-6f1c.abc_01');
  });

  it.each([
    ['caracteres inseguros', 'abc<script>'],
    ['espacios', 'a b c'],
    ['demasiado largo', 'a'.repeat(129)],
  ])('reemplaza un id con %s', async (_caso, valor) => {
    const res = await request(app()).get('/eco').set('X-Correlation-Id', valor);

    expect(res.body.id).not.toBe(valor);
    expect(res.body.id).toMatch(/^[A-Za-z0-9._-]{8,128}$/);
    expect(res.headers['x-correlation-id']).toBe(res.body.id);
  });

  it('dos peticiones sin header reciben ids distintos', async () => {
    const a = app();
    const r1 = await request(a).get('/eco');
    const r2 = await request(a).get('/eco');

    expect(r1.body.id).not.toBe(r2.body.id);
  });
});
