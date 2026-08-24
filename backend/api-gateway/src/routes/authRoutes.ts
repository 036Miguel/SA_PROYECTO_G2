import { Router, Request, Response } from 'express';
import { identityClient, callGrpc } from '../grpc/identityClient';
import { env } from '../config/env';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware';

export const authRouter = Router();

interface RegisterGrpcResponse {
  success: boolean;
  message: string;
  usuarioId: string;
}

interface LoginGrpcResponse {
  success: boolean;
  message: string;
  jwtToken: string;
  refreshToken: string;
  usuarioId: string;
  roles: string[];
}

interface RefreshGrpcResponse {
  success: boolean;
  message: string;
  jwtToken: string;
  refreshToken: string;
}

interface LogoutGrpcResponse {
  success: boolean;
  message: string;
}

function setSessionCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie(env.cookie.accessName, accessToken, {
    httpOnly: true,
    secure: env.cookie.secure,
    sameSite: 'strict',
    maxAge: env.cookie.accessMaxAgeMs,
    path: '/',
  });

  res.cookie(env.cookie.refreshName, refreshToken, {
    httpOnly: true,
    secure: env.cookie.secure,
    sameSite: 'strict',
    maxAge: env.cookie.refreshMaxAgeMs,
    path: '/api/auth',
  });
}

function clearSessionCookies(res: Response) {
  res.clearCookie(env.cookie.accessName, { path: '/' });
  res.clearCookie(env.cookie.refreshName, { path: '/api/auth' });
}

authRouter.post('/register', async (req: Request, res: Response) => {
  const { correoInstitucional, nombre, apellido, password } = req.body ?? {};

  if (!correoInstitucional || !nombre || !apellido || !password) {
    return res.status(400).json({
      success: false,
      message: 'correoInstitucional, nombre, apellido y password son obligatorios.',
    });
  }

  try {
    const response = await callGrpc<any, RegisterGrpcResponse>(
      identityClient.register.bind(identityClient),
      { correoInstitucional, nombre, apellido, password }
    );

    const statusCode = response.success ? 201 : 409;
    return res.status(statusCode).json(response);
  } catch (err) {
    console.error('[api-gateway] Error en /register:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
  }
});

authRouter.post('/login', async (req: Request, res: Response) => {
  const { correoInstitucional, password } = req.body ?? {};

  if (!correoInstitucional || !password) {
    return res.status(400).json({
      success: false,
      message: 'correoInstitucional y password son obligatorios.',
    });
  }

  try {
    const response = await callGrpc<any, LoginGrpcResponse>(
      identityClient.login.bind(identityClient),
      {
        correoInstitucional,
        password,
        userAgent: req.headers['user-agent'] ?? '',
        ipOrigen: req.ip ?? '',
      }
    );

    if (!response.success) {
      return res.status(401).json({ success: false, message: response.message });
    }

    setSessionCookies(res, response.jwtToken, response.refreshToken);

    return res.status(200).json({
      success: true,
      message: response.message,
      usuarioId: response.usuarioId,
      roles: response.roles,
    });
  } catch (err) {
    console.error('[api-gateway] Error en /login:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
  }
});

authRouter.post('/google', async (req: Request, res: Response) => {
  const { idToken } = req.body ?? {};

  if (!idToken) {
    return res.status(400).json({ success: false, message: 'idToken es obligatorio.' });
  }

  try {
    const response = await callGrpc<any, LoginGrpcResponse>(
      identityClient.loginWithGoogle.bind(identityClient),
      {
        idToken,
        userAgent: req.headers['user-agent'] ?? '',
        ipOrigen: req.ip ?? '',
      }
    );

    if (!response.success) {
      return res.status(401).json({ success: false, message: response.message });
    }

    setSessionCookies(res, response.jwtToken, response.refreshToken);

    return res.status(200).json({
      success: true,
      message: response.message,
      usuarioId: response.usuarioId,
      roles: response.roles,
    });
  } catch (err) {
    console.error('[api-gateway] Error en /google:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
  }
});

authRouter.post('/refresh', async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.[env.cookie.refreshName];

  if (!refreshToken) {
    return res.status(401).json({ success: false, message: 'No hay sesion para renovar.' });
  }

  try {
    const response = await callGrpc<any, RefreshGrpcResponse>(
      identityClient.refreshToken.bind(identityClient),
      { refreshToken }
    );

    if (!response.success) {
      clearSessionCookies(res);
      return res.status(401).json({ success: false, message: response.message });
    }

    setSessionCookies(res, response.jwtToken, response.refreshToken);
    return res.status(200).json({ success: true, message: response.message });
  } catch (err) {
    console.error('[api-gateway] Error en /refresh:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
  }
});

authRouter.post('/logout', async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.[env.cookie.refreshName];

  try {
    if (refreshToken) {
      await callGrpc<any, LogoutGrpcResponse>(
        identityClient.logout.bind(identityClient),
        { refreshToken }
      );
    }
  } catch (err) {
    console.error('[api-gateway] Error revocando sesion en /logout:', err);
  }

  clearSessionCookies(res);
  return res.status(200).json({ success: true, message: 'Sesion cerrada.' });
});

authRouter.get('/session', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  return res.status(200).json({
    success: true,
    usuarioId: req.usuarioId,
    roles: req.roles,
  });
});

authRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const response = await callGrpc<any, any>(identityClient.getPerfil.bind(identityClient), {
      usuarioId: req.usuarioId,
    });
    if (!response.found) {
      return res.status(404).json({ success: false, message: 'Perfil no encontrado.' });
    }
    return res.status(200).json(response);
  } catch (err) {
    console.error('[api-gateway] Error en GET /auth/me:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
  }
});

authRouter.put('/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { nombre, apellido, carnet, carrera, semestreActual } = req.body ?? {};
  try {
    const response = await callGrpc<any, { success: boolean; message: string }>(
      identityClient.updatePerfil.bind(identityClient),
      {
        usuarioId: req.usuarioId,
        nombre,
        apellido,
        carnet: carnet ?? '',
        carrera: carrera ?? '',
        semestreActual: semestreActual ?? 0,
      }
    );
    return res.status(response.success ? 200 : 400).json(response);
  } catch (err) {
    console.error('[api-gateway] Error en PUT /auth/me:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
  }
});

authRouter.post('/me/password', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { passwordActual, passwordNueva } = req.body ?? {};
  if (!passwordActual || !passwordNueva) {
    return res.status(400).json({ success: false, message: 'passwordActual y passwordNueva son obligatorios.' });
  }
  try {
    const response = await callGrpc<any, { success: boolean; message: string }>(
      identityClient.changePassword.bind(identityClient),
      { usuarioId: req.usuarioId, passwordActual, passwordNueva }
    );
    return res.status(response.success ? 200 : 400).json(response);
  } catch (err) {
    console.error('[api-gateway] Error en POST /auth/me/password:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
  }
});

authRouter.post(
  '/usuarios/resolve',
  requireAuth,
  requireRole('Catedratico', 'Auxiliar', 'Admin'),
  async (req: AuthenticatedRequest, res: Response) => {
    const { ids } = req.body ?? {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'ids debe ser un arreglo no vacío.' });
    }
    try {
      const response = await callGrpc<any, any>(identityClient.getUsuariosBasico.bind(identityClient), {
        usuarioIds: ids,
      });
      return res.status(200).json(response);
    } catch (err) {
      console.error('[api-gateway] Error en /auth/usuarios/resolve:', err);
      return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
    }
  }
);

/**
 * Busqueda de usuarios por texto (correo/nombre) — a diferencia de
 * /api/admin/usuarios (solo Admin), esta version la usan Catedratico/
 * Auxiliar para encontrar al estudiante que van a matricular. Reutiliza
 * el mismo RPC ListUsuarios; la unica diferencia es quien puede llamarla.
 */
authRouter.get(
  '/usuarios/buscar',
  requireAuth,
  requireRole('Catedratico', 'Auxiliar', 'Admin'),
  async (req: AuthenticatedRequest, res: Response) => {
    const busqueda = (req.query.busqueda as string) ?? '';
    const limite = req.query.limite ? Number(req.query.limite) : 10;
    try {
      const response = await callGrpc<any, any>(identityClient.listUsuarios.bind(identityClient), {
        busqueda,
        limite,
      });
      return res.status(200).json(response);
    } catch (err) {
      console.error('[api-gateway] Error en /auth/usuarios/buscar:', err);
      return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
    }
  }
);

// ---------- Preferencias de notificacion ----------

/** cursoIds=1,2,3 — estado de suscripcion por cada curso inscrito + el toggle global de avisos del sistema. */
authRouter.get('/me/notificaciones', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const cursoIdsRaw = (req.query.cursoIds as string) ?? '';
  const cursoIds = cursoIdsRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  try {
    const response = await callGrpc<any, any>(
      identityClient.getPreferenciasNotificacion.bind(identityClient),
      { usuarioId: req.usuarioId, cursoIds }
    );
    return res.status(200).json(response);
  } catch (err) {
    console.error('[api-gateway] Error en GET /auth/me/notificaciones:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
  }
});

authRouter.put(
  '/me/notificaciones/curso/:cursoId',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const { activo } = req.body ?? {};
    try {
      const response = await callGrpc<any, { success: boolean; message: string }>(
        identityClient.setSuscripcionCurso.bind(identityClient),
        { usuarioId: req.usuarioId, cursoId: req.params.cursoId, activo: Boolean(activo) }
      );
      return res.status(response.success ? 200 : 400).json(response);
    } catch (err) {
      console.error('[api-gateway] Error en PUT /auth/me/notificaciones/curso/:id:', err);
      return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
    }
  }
);

authRouter.put('/me/notificaciones/avisos-sistema', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { activo } = req.body ?? {};
  try {
    const response = await callGrpc<any, { success: boolean; message: string }>(
      identityClient.setAvisosSistema.bind(identityClient),
      { usuarioId: req.usuarioId, activo: Boolean(activo) }
    );
    return res.status(response.success ? 200 : 400).json(response);
  } catch (err) {
    console.error('[api-gateway] Error en PUT /auth/me/notificaciones/avisos-sistema:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
  }
});
