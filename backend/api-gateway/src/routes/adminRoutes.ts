import { Router, Response } from 'express';
import { identityClient, callGrpc } from '../grpc/identityClient';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('Admin'));

adminRouter.get('/usuarios', async (req: AuthenticatedRequest, res: Response) => {
const busqueda = (req.query.busqueda as string) ?? '';
const limite = req.query.limite ? Number(req.query.limite) : 50;

try {
    const response = await callGrpc<any, any>(identityClient.listUsuarios.bind(identityClient), {
    busqueda,
    limite,
    });
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /admin/usuarios:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
}
});

adminRouter.put('/usuarios/:usuarioId/roles', async (req: AuthenticatedRequest, res: Response) => {
const { roles } = req.body ?? {};
if (!Array.isArray(roles)) {
    return res.status(400).json({ success: false, message: 'roles debe ser un arreglo.' });
}

try {
    const response = await callGrpc<any, { success: boolean; message: string }>(
    identityClient.updateRolesUsuario.bind(identityClient),
    { usuarioId: req.params.usuarioId, roles }
    );
    return res.status(response.success ? 200 : 400).json(response);
} catch (err) {
    console.error('[api-gateway] Error en PUT /admin/usuarios/:id/roles:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
}
});

adminRouter.put('/usuarios/:usuarioId/estado', async (req: AuthenticatedRequest, res: Response) => {
const { estadoCuenta } = req.body ?? {};
if (!estadoCuenta) {
    return res.status(400).json({ success: false, message: 'estadoCuenta es obligatorio.' });
}

try {
    const response = await callGrpc<any, { success: boolean; message: string }>(
    identityClient.updateEstadoCuenta.bind(identityClient),
    { usuarioId: req.params.usuarioId, estadoCuenta }
    );
    return res.status(response.success ? 200 : 400).json(response);
} catch (err) {
    console.error('[api-gateway] Error en PUT /admin/usuarios/:id/estado:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
}
});

/** Broadcast a todos los usuarios ACTIVOS que no desactivaron avisos del sistema. */
adminRouter.post('/notificaciones/aviso-sistema', async (req: AuthenticatedRequest, res: Response) => {
const { asunto, mensaje } = req.body ?? {};
if (!asunto?.trim() || !mensaje?.trim()) {
    return res.status(400).json({ success: false, message: 'asunto y mensaje son obligatorios.' });
}

try {
    const response = await callGrpc<any, { enviados: number }>(
    identityClient.enviarAvisoSistema.bind(identityClient),
    { asunto, mensaje }
    );
    return res.status(200).json({
    success: true,
    message: `Aviso enviado a ${response.enviados} usuario${response.enviados !== 1 ? 's' : ''}.`,
    enviados: response.enviados,
    });
} catch (err) {
    console.error('[api-gateway] Error en POST /admin/notificaciones/aviso-sistema:', err);
    return res.status(502).json({ success: false, message: 'Servicio de identidad no disponible.' });
}
});
