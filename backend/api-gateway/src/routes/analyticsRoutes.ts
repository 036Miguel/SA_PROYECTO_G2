import { Router, Response } from 'express';
import { analyticsClient } from '../grpc/analyticsClient';
import { callGrpc } from '../grpc/identityClient';
import { requireAuth, AuthenticatedRequest } from '../middleware/authMiddleware';

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth);

interface AckGrpcResponse {
success: boolean;
message: string;
}

analyticsRouter.get('/ranking', async (req: AuthenticatedRequest, res: Response) => {
const limite = req.query.limite ? Number(req.query.limite) : 10;
try {
    const response = await callGrpc<any, any>(analyticsClient.getRankingClases.bind(analyticsClient), { limite });
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /analytics/ranking:', err);
    return res.status(502).json({ success: false, message: 'Servicio de analítica no disponible.' });
}
});

analyticsRouter.get('/tendencias', async (req: AuthenticatedRequest, res: Response) => {
const limite = req.query.limite ? Number(req.query.limite) : 10;
try {
    const response = await callGrpc<any, any>(analyticsClient.getTendencias.bind(analyticsClient), { limite });
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /analytics/tendencias:', err);
    return res.status(502).json({ success: false, message: 'Servicio de analítica no disponible.' });
}
});

analyticsRouter.get('/recomendaciones', async (req: AuthenticatedRequest, res: Response) => {
const limite = req.query.limite ? Number(req.query.limite) : 5;
try {
    const response = await callGrpc<any, any>(analyticsClient.getRecomendaciones.bind(analyticsClient), {
    usuarioId: req.usuarioId,
    limite,
    });
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /analytics/recomendaciones:', err);
    return res.status(502).json({ success: false, message: 'Servicio de analítica no disponible.' });
}
});

analyticsRouter.post('/valoraciones', async (req: AuthenticatedRequest, res: Response) => {
const { claseId, puntuacion, comentario } = req.body ?? {};

if (!claseId || puntuacion === undefined) {
    return res.status(400).json({ success: false, message: 'claseId y puntuacion son obligatorios.' });
}

try {
    const response = await callGrpc<any, AckGrpcResponse>(
    analyticsClient.registerValoracion.bind(analyticsClient),
    { usuarioId: req.usuarioId, claseId, puntuacion, comentario: comentario ?? '' }
    );
    return res.status(response.success ? 200 : 400).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /analytics/valoraciones:', err);
    return res.status(502).json({ success: false, message: 'Servicio de analítica no disponible.' });
}
});

analyticsRouter.get('/vistas-semana', async (req: AuthenticatedRequest, res: Response) => {
const limiteSemanas = req.query.limiteSemanas ? Number(req.query.limiteSemanas) : 8;
try {
    const response = await callGrpc<any, any>(analyticsClient.getVistasPorSemana.bind(analyticsClient), {
    limiteSemanas,
    });
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /analytics/vistas-semana:', err);
    return res.status(502).json({ success: false, message: 'Servicio de analítica no disponible.' });
}
});

analyticsRouter.get('/tendencias-clases', async (req: AuthenticatedRequest, res: Response) => {
const limite = req.query.limite ? Number(req.query.limite) : 5;
try {
    const response = await callGrpc<any, any>(analyticsClient.getTendenciasClases.bind(analyticsClient), {
    limite,
    });
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /analytics/tendencias-clases:', err);
    return res.status(502).json({ success: false, message: 'Servicio de analítica no disponible.' });
}
});

analyticsRouter.post('/visualizaciones', async (req: AuthenticatedRequest, res: Response) => {
const { claseId } = req.body ?? {};
if (!claseId) {
    return res.status(400).json({ success: false, message: 'claseId es obligatorio.' });
}

try {
    const response = await callGrpc<any, AckGrpcResponse>(
    analyticsClient.registerVisualizacion.bind(analyticsClient),
    { claseId }
    );
    return res.status(response.success ? 200 : 400).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /analytics/visualizaciones:', err);
    return res.status(502).json({ success: false, message: 'Servicio de analítica no disponible.' });
}
});
