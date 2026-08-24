import { Request, Response, NextFunction } from 'express';

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  console.error('[api-gateway] Error no controlado:', err);
  res.status(500).json({ success: false, message: 'Error interno del servidor.' });
}
