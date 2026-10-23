import { describe, it, expect } from 'vitest';
import * as grpc from '@grpc/grpc-js';
import { callGrpc } from './identityClient';

describe('callGrpc', () => {
  it('sin metadata invoca (request, callback) como antes', async () => {
    const llamadas: unknown[][] = [];
    const method = (...args: unknown[]) => {
      llamadas.push(args);
      const cb = args[args.length - 1] as grpc.requestCallback<{ ok: boolean }>;
      cb(null, { ok: true });
    };

    const res = await callGrpc<{ id: number }, { ok: boolean }>(method, { id: 1 });

    expect(res).toEqual({ ok: true });
    expect(llamadas[0]).toHaveLength(2);
    expect(llamadas[0][0]).toEqual({ id: 1 });
  });

  it('con metadata la pasa como segundo argumento', async () => {
    let recibida: grpc.Metadata | undefined;
    const method = (_req: unknown, md: grpc.Metadata, cb: grpc.requestCallback<string>) => {
      recibida = md;
      cb(null, 'ok');
    };
    const md = new grpc.Metadata();
    md.set('x-correlation-id', 'abc-123');

    const res = await callGrpc<unknown, string>(method, {}, md);

    expect(res).toBe('ok');
    expect(recibida?.get('x-correlation-id')).toEqual(['abc-123']);
  });

  it('rechaza con el error gRPC original', async () => {
    const err = Object.assign(new Error('caido'), { code: grpc.status.UNAVAILABLE });
    const method = (_req: unknown, cb: grpc.requestCallback<unknown>) => cb(err as grpc.ServiceError, undefined);

    await expect(callGrpc(method, {})).rejects.toBe(err);
  });
});
