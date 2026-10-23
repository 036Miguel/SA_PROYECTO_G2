import { Request, Response, NextFunction } from 'express';
import { identityClient, callGrpc } from '../grpc/identityClient';
import { env } from '../config/env';
import { logger } from '../logging/logger';

export interface AuthenticatedRequest extends Request {
  usuarioId?: string;
  roles?: string[];
}

interface ValidateTokenGrpcResponse {
  valid: boolean;
  usuarioId: string;
  roles: string[];
  message: string;
}

type MotivoDenegacion = 'missing_session' | 'invalid_session' | 'forbidden_role';

/**
 * Evento access_denied del contrato de log (design §8.3). Solo agrega el
 * log: el status y el cuerpo de la respuesta no cambian. Nunca incluye el
 * token ni la cookie.
 */
function logAccessDenied(req: AuthenticatedRequest, motivo: MotivoDenegacion) {
  logger.warn(
    {
      'event.category': 'authorization',
      'event.action': 'access_denied',
      'event.outcome': 'failure',
      'event.reason': motivo,
      correlation_id: req.correlationId,
      'source.ip': req.ip,
      'http.method': req.method,
      'http.path': (req.originalUrl ?? req.url ?? '').split('?')[0],
      ...(req.usuarioId ? { 'user.id': String(req.usuarioId) } : {}),
    },
    'Access denied'
  );
}

/**
 * Punto de entrada unico: ninguna ruta protegida deja pasar una peticion
 * sin sesion valida. El Gateway intercepta y valida antes de enrutar
 * al resto de microservicios.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const token = req.cookies?.[env.cookie.accessName];

  if (!token) {
    logAccessDenied(req, 'missing_session');
    return res.status(401).json({ success: false, message: 'No hay sesion activa.' });
  }

  try {
    const result = await callGrpc<any, ValidateTokenGrpcResponse>(
      identityClient.validateToken.bind(identityClient),
      { jwtToken: token }
    );

    if (!result.valid) {
      logAccessDenied(req, 'invalid_session');
      return res.status(401).json({ success: false, message: result.message });
    }

    req.usuarioId = result.usuarioId;
    req.roles = result.roles;
    return next();
  } catch (err) {
    console.error('[api-gateway] Error validando token:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
  }
}

/** Middleware adicional de RBAC, para usarse encadenado despues de requireAuth */
export function requireRole(...rolesPermitidos: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const tieneAcceso = (req.roles ?? []).some((r) => rolesPermitidos.includes(r));
    if (!tieneAcceso) {
      logAccessDenied(req, 'forbidden_role');
      return res.status(403).json({ success: false, message: 'No tienes permisos para este recurso.' });
    }
    return next();
  };
}
