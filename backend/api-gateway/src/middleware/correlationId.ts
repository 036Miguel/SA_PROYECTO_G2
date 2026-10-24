import { randomUUID } from 'crypto';
import { Request, Response, NextFunction } from 'express';
import * as grpc from '@grpc/grpc-js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      correlationId?: string;
    }
  }
}

export const CORRELATION_HEADER = 'X-Correlation-Id';
export const CORRELATION_METADATA_KEY = 'x-correlation-id';

// Mismo criterio que correlation.Sanitize de academix-service: solo
// caracteres seguros y tope de 128, para no inyectar saltos de linea en
// headers ni en logs.
const ID_SEGURO = /^[A-Za-z0-9._-]{1,128}$/;

export function sanitizeCorrelationId(valor: unknown): string {
  return typeof valor === 'string' && ID_SEGURO.test(valor) ? valor : randomUUID();
}

/** Genera o reutiliza el X-Correlation-Id y lo devuelve en la respuesta (D12). */
export function correlationId(req: Request, res: Response, next: NextFunction) {
  const id = sanitizeCorrelationId(req.get(CORRELATION_HEADER));
  req.correlationId = id;
  res.setHeader(CORRELATION_HEADER, id);
  next();
}

/** Metadata gRPC con x-correlation-id para las llamadas salientes. */
export function correlationMetadata(req: Request): grpc.Metadata {
  const md = new grpc.Metadata();
  if (req.correlationId) md.set(CORRELATION_METADATA_KEY, req.correlationId);
  return md;
}
