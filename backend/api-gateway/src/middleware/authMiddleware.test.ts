import { describe, it, expect, vi, afterEach } from 'vitest';
import express, { Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { requireAuth, requireRole, AuthenticatedRequest } from './authMiddleware';
import { identityClient } from '../grpc/identityClient';
import { logger } from '../logging/logger';
import { env } from '../config/env';

afterEach(() => vi.restoreAllMocks());

function eventosAccessDenied(spy: ReturnType<typeof vi.spyOn>) {
  return spy.mock.calls
    .map((c) => c[0] as Record<string, unknown>)
    .filter((o) => o && o['event.action'] === 'access_denied');
}

describe('requireAuth / access_denied', () => {
  it('sin cookie responde 401 igual que antes y registra missing_session', async () => {
    const warn = vi.spyOn(logger, 'warn');
    const app = express();
    app.set('trust proxy', 1);
    app.use(cookieParser());
    app.get('/p', requireAuth, (_req, res) => res.json({ ok: true }));

    const res = await request(app).get('/p').set('X-Forwarded-For', '190.56.12.3');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: 'No hay sesion activa.' });
    const ev = eventosAccessDenied(warn);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({
      'event.category': 'authorization',
      'event.action': 'access_denied',
      'event.outcome': 'failure',
      'event.reason': 'missing_session',
      'source.ip': '190.56.12.3',
      'http.method': 'GET',
      'http.path': '/p',
    });
    expect(ev[0]).not.toHaveProperty('user.id');
  });

  it('token invalido responde 401 con el mensaje de identity y registra invalid_session', async () => {
    const warn = vi.spyOn(logger, 'warn');
    vi.spyOn(identityClient, 'validateToken').mockImplementation(((_req: unknown, cb: Function) =>
      cb(null, { valid: false, usuarioId: '', roles: [], message: 'Token expirado.' })) as any);
    const app = express();
    app.use(cookieParser());
    app.get('/p', requireAuth, (_req, res) => res.json({ ok: true }));

    const res = await request(app).get('/p').set('Cookie', `${env.cookie.accessName}=abc`);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: 'Token expirado.' });
    const ev = eventosAccessDenied(warn);
    expect(ev).toHaveLength(1);
    expect(ev[0]['event.reason']).toBe('invalid_session');
    expect(JSON.stringify(ev[0])).not.toContain('abc');
  });

  it('token valido no registra access_denied', async () => {
    const warn = vi.spyOn(logger, 'warn');
    vi.spyOn(identityClient, 'validateToken').mockImplementation(((_req: unknown, cb: Function) =>
      cb(null, { valid: true, usuarioId: '7', roles: ['Estudiante'], message: '' })) as any);
    const app = express();
    app.use(cookieParser());
    app.get('/p', requireAuth, (req: AuthenticatedRequest, res) => res.json({ id: req.usuarioId }));

    const res = await request(app).get('/p').set('Cookie', `${env.cookie.accessName}=abc`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: '7' });
    expect(eventosAccessDenied(warn)).toHaveLength(0);
  });
});

describe('requireRole / access_denied', () => {
  it('rol no permitido responde 403 igual que antes y registra forbidden_role con user.id', async () => {
    const warn = vi.spyOn(logger, 'warn');
    const app = express();
    app.use((req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
      req.usuarioId = '42';
      req.roles = ['Catedratico'];
      next();
    });
    app.get('/p', requireRole('Estudiante'), (_req, res) => res.json({ ok: true }));

    const res = await request(app).get('/p');

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ success: false, message: 'No tienes permisos para este recurso.' });
    const ev = eventosAccessDenied(warn);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ 'event.reason': 'forbidden_role', 'user.id': '42' });
  });
});
