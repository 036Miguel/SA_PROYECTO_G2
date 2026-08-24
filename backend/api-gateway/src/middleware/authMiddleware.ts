import { Request, Response, NextFunction } from 'express';
import { identityClient, callGrpc } from '../grpc/identityClient';
import { env } from '../config/env';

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
    return res.status(401).json({ success: false, message: 'No hay sesion activa.' });
  }

  try {
    const result = await callGrpc<any, ValidateTokenGrpcResponse>(
      identityClient.validateToken.bind(identityClient),
      { jwtToken: token }
    );

    if (!result.valid) {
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
      return res.status(403).json({ success: false, message: 'No tienes permisos para este recurso.' });
    }
    return next();
  };
}
