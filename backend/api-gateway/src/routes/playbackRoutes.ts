import { Router, Response } from 'express';
import { playbackClient } from '../grpc/playbackClient';
import { analyticsClient } from '../grpc/analyticsClient';
import { callGrpc } from '../grpc/identityClient';
import { requireAuth, AuthenticatedRequest } from '../middleware/authMiddleware';

export const playbackRouter = Router();

// Todas las rutas de este router exigen sesion activa: el punto de
// entrada unico (Gateway) es quien decide que nadie llegue a
// playback-service sin JWT valido.
playbackRouter.use(requireAuth);

interface RegisterEventGrpcResponse {
success: boolean;
message: string;
}

interface SaveCheckpointGrpcResponse {
success: boolean;
message: string;
checkpointId: string;
}

interface GetCheckpointGrpcResponse {
found: boolean;
segundoExacto: number;
porcentajeCompletado: number;
unidad: string;
tema: string;
fechaActualizacion: string;
}

interface HistorialItemGrpc {
claseId: string;
segundoExacto: number;
porcentajeCompletado: number;
unidad: string;
tema: string;
fechaUltimaVisualizacion: string;
}

interface GetHistorialGrpcResponse {
items: HistorialItemGrpc[];
}

playbackRouter.post('/events', async (req: AuthenticatedRequest, res: Response) => {
const { claseId, tipoEvento, segundoActual } = req.body ?? {};

if (!claseId || !tipoEvento || segundoActual === undefined) {
    return res.status(400).json({
    success: false,
    message: 'claseId, tipoEvento y segundoActual son obligatorios.',
    });
}

try {
    const response = await callGrpc<any, RegisterEventGrpcResponse>(
    playbackClient.registerEvent.bind(playbackClient),
    {
        usuarioId: req.usuarioId,
        claseId,
        tipoEvento,
        segundoActual,
    }
    );

    // Fan-out hacia Analitica: cada PLAY cuenta como una visualizacion
    // para el ranking. No se espera la respuesta (fire-and-forget) para
    // no aumentar la latencia percibida por el estudiante; si falla, se
    // registra en logs pero no rompe el flujo de reproduccion.
    if (response.success && tipoEvento === 'PLAY') {
    callGrpc<any, { success: boolean; message: string }>(
        analyticsClient.registerVisualizacion.bind(analyticsClient),
        { claseId }
    ).catch((err) => console.error('[api-gateway] No se pudo notificar visualizacion a analytics-service:', err));
    }

    return res.status(response.success ? 201 : 400).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /playback/events:', err);
    return res.status(502).json({ success: false, message: 'Servicio de reproduccion no disponible.' });
}
});

playbackRouter.post('/checkpoints', async (req: AuthenticatedRequest, res: Response) => {
const { claseId, semestreId, cursoId, unidad, tema, segundoExacto, porcentajeCompletado } = req.body ?? {};

if (!claseId || segundoExacto === undefined || porcentajeCompletado === undefined) {
    return res.status(400).json({
    success: false,
    message: 'claseId, segundoExacto y porcentajeCompletado son obligatorios.',
    });
}

try {
    const response = await callGrpc<any, SaveCheckpointGrpcResponse>(
    playbackClient.saveCheckpoint.bind(playbackClient),
    {
        usuarioId: req.usuarioId,
        claseId,
        semestreId: semestreId ?? 0,
        cursoId: cursoId ?? 0,
        unidad: unidad ?? '',
        tema: tema ?? '',
        segundoExacto,
        porcentajeCompletado,
    }
    );

    return res.status(response.success ? 200 : 400).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /playback/checkpoints:', err);
    return res.status(502).json({ success: false, message: 'Servicio de reproduccion no disponible.' });
}
});

playbackRouter.get('/checkpoints/:claseId', async (req: AuthenticatedRequest, res: Response) => {
try {
    const response = await callGrpc<any, GetCheckpointGrpcResponse>(
    playbackClient.getCheckpoint.bind(playbackClient),
    { usuarioId: req.usuarioId, claseId: req.params.claseId }
    );

    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en GET /playback/checkpoints/:claseId:', err);
    return res.status(502).json({ success: false, message: 'Servicio de reproduccion no disponible.' });
}
});

playbackRouter.get('/historial', async (req: AuthenticatedRequest, res: Response) => {
const limite = req.query.limite ? Number(req.query.limite) : 10;

try {
    const response = await callGrpc<any, GetHistorialGrpcResponse>(
    playbackClient.getHistorialReciente.bind(playbackClient),
    { usuarioId: req.usuarioId, limite }
    );

    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /playback/historial:', err);
    return res.status(502).json({ success: false, message: 'Servicio de reproduccion no disponible.' });
}
});
