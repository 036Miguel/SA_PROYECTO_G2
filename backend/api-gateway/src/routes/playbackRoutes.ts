import { Router, Response } from 'express';
import { playbackClient } from '../grpc/playbackClient';
import { analyticsClient } from '../grpc/analyticsClient';
import { catalogClient } from '../grpc/catalogClient';
import { callGrpc } from '../grpc/identityClient';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware';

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

interface ApunteAckGrpcResponse {
success: boolean;
message: string;
apunteId: string;
}

interface ObtenerApunteGrpcResponse {
found: boolean;
apunteId: string;
contenidoMarkdown: string;
fechaCreacion: string;
fechaActualizacion: string;
}

interface ListarApuntesGrpcResponse {
items: { apunteId: string; claseId: string; extracto: string; fechaActualizacion: string }[];
}

async function resolverDuracionClase(claseId: string): Promise<number> {
try {
    const detalle = await callGrpc<any, { found: boolean; resumen?: { duracionSegundos: number } }>(
    catalogClient.getClaseDetalle.bind(catalogClient),
    { claseId }
    );
    return detalle.found ? (detalle.resumen?.duracionSegundos ?? 0) : 0;
} catch (err) {
    console.error('[api-gateway] No se pudo resolver la duracion de la clase, se omite el limite:', err);
    return 0;
}
}

playbackRouter.put('/clases/:claseId/apunte', async (req: AuthenticatedRequest, res: Response) => {
const { contenidoMarkdown } = req.body ?? {};

if (typeof contenidoMarkdown !== 'string' || contenidoMarkdown.trim().length === 0) {
    return res.status(400).json({ success: false, message: 'contenidoMarkdown es obligatorio.' });
}

try {
    const duracionSegundos = await resolverDuracionClase(req.params.claseId);

    const response = await callGrpc<any, ApunteAckGrpcResponse>(
    playbackClient.guardarApunte.bind(playbackClient),
    {
        usuarioId: req.usuarioId,
        claseId: req.params.claseId,
        contenidoMarkdown,
        duracionSegundos,
    }
    );

    return res.status(response.success ? 200 : 400).json(response);
} catch (err) {
    console.error('[api-gateway] Error en PUT /playback/clases/:claseId/apunte:', err);
    return res.status(502).json({ success: false, message: 'Servicio de reproduccion no disponible.' });
}
});

playbackRouter.get('/clases/:claseId/apunte', async (req: AuthenticatedRequest, res: Response) => {
try {
    const response = await callGrpc<any, ObtenerApunteGrpcResponse>(
    playbackClient.obtenerApunte.bind(playbackClient),
    { usuarioId: req.usuarioId, claseId: req.params.claseId }
    );

    if (!response.found) {
    return res.status(404).json({ success: false, message: 'Aun no hay apuntes para esta clase.' });
    }
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en GET /playback/clases/:claseId/apunte:', err);
    return res.status(502).json({ success: false, message: 'Servicio de reproduccion no disponible.' });
}
});

playbackRouter.get('/apuntes', async (req: AuthenticatedRequest, res: Response) => {
const limite = req.query.limite ? Number(req.query.limite) : 20;

try {
    const response = await callGrpc<any, ListarApuntesGrpcResponse>(
    playbackClient.listarMisApuntes.bind(playbackClient),
    { usuarioId: req.usuarioId, limite }
    );

    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /playback/apuntes:', err);
    return res.status(502).json({ success: false, message: 'Servicio de reproduccion no disponible.' });
}
});

playbackRouter.delete('/clases/:claseId/apunte', async (req: AuthenticatedRequest, res: Response) => {
try {
    const response = await callGrpc<any, ApunteAckGrpcResponse>(
    playbackClient.eliminarApunte.bind(playbackClient),
    { usuarioId: req.usuarioId, claseId: req.params.claseId }
    );

    return res.status(response.success ? 200 : 404).json(response);
} catch (err) {
    console.error('[api-gateway] Error en DELETE /playback/clases/:claseId/apunte:', err);
    return res.status(502).json({ success: false, message: 'Servicio de reproduccion no disponible.' });
}
});

// ---------------------------------------------------------------
// Foro de Dudas anclado al minuto exacto
// El usuarioId siempre sale del JWT (req.usuarioId), nunca del cuerpo.
// ---------------------------------------------------------------

interface DudaAckGrpcResponse {
success: boolean;
message: string;
dudaId: string;
}

interface RespuestaAckGrpcResponse {
success: boolean;
message: string;
respuestaId: string;
}

interface ListarDudasGrpcResponse {
items: unknown[];
}

playbackRouter.post('/clases/:claseId/dudas', async (req: AuthenticatedRequest, res: Response) => {
const { segundoVideo, cuerpo } = req.body ?? {};

if (typeof cuerpo !== 'string' || cuerpo.trim().length === 0) {
    return res.status(400).json({ success: false, message: 'cuerpo es obligatorio.' });
}
if (segundoVideo === undefined || Number.isNaN(Number(segundoVideo)) || Number(segundoVideo) < 0) {
    return res.status(400).json({ success: false, message: 'segundoVideo debe ser un numero mayor o igual a 0.' });
}

try {
    const duracionSegundos = await resolverDuracionClase(req.params.claseId);

    const response = await callGrpc<any, DudaAckGrpcResponse>(
    playbackClient.crearDuda.bind(playbackClient),
    {
        usuarioId: req.usuarioId,
        claseId: req.params.claseId,
        segundoVideo: Math.floor(Number(segundoVideo)),
        cuerpo,
        duracionSegundos,
    }
    );

    return res.status(response.success ? 201 : 400).json(response);
} catch (err) {
    console.error('[api-gateway] Error en POST /playback/clases/:claseId/dudas:', err);
    return res.status(502).json({ success: false, message: 'Servicio de reproduccion no disponible.' });
}
});

playbackRouter.get('/clases/:claseId/dudas', async (req: AuthenticatedRequest, res: Response) => {
try {
    const response = await callGrpc<any, ListarDudasGrpcResponse>(
    playbackClient.listarDudasPorClase.bind(playbackClient),
    { claseId: req.params.claseId }
    );

    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en GET /playback/clases/:claseId/dudas:', err);
    return res.status(502).json({ success: false, message: 'Servicio de reproduccion no disponible.' });
}
});

playbackRouter.post('/dudas/:dudaId/respuestas', async (req: AuthenticatedRequest, res: Response) => {
const { cuerpo } = req.body ?? {};

if (typeof cuerpo !== 'string' || cuerpo.trim().length === 0) {
    return res.status(400).json({ success: false, message: 'cuerpo es obligatorio.' });
}

try {
    const response = await callGrpc<any, RespuestaAckGrpcResponse>(
    playbackClient.responderDuda.bind(playbackClient),
    { usuarioId: req.usuarioId, dudaId: req.params.dudaId, cuerpo }
    );

    return res.status(response.success ? 201 : 400).json(response);
} catch (err) {
    console.error('[api-gateway] Error en POST /playback/dudas/:dudaId/respuestas:', err);
    return res.status(502).json({ success: false, message: 'Servicio de reproduccion no disponible.' });
}
});

// Solo staff (Catedratico / Auxiliar / Admin) puede verificar respuestas.
playbackRouter.patch(
'/respuestas/:respuestaId/verificar',
requireRole('Catedratico', 'Auxiliar', 'Admin'),
async (req: AuthenticatedRequest, res: Response) => {
    const verificada = req.body?.verificada ?? true;

    try {
    const response = await callGrpc<any, RespuestaAckGrpcResponse>(
        playbackClient.marcarRespuestaVerificada.bind(playbackClient),
        { usuarioId: req.usuarioId, respuestaId: req.params.respuestaId, verificada: Boolean(verificada) }
    );

    return res.status(response.success ? 200 : 404).json(response);
    } catch (err) {
    console.error('[api-gateway] Error en PATCH /playback/respuestas/:respuestaId/verificar:', err);
    return res.status(502).json({ success: false, message: 'Servicio de reproduccion no disponible.' });
    }
}
);

playbackRouter.delete('/dudas/:dudaId', async (req: AuthenticatedRequest, res: Response) => {
try {
    const response = await callGrpc<any, DudaAckGrpcResponse>(
    playbackClient.eliminarDuda.bind(playbackClient),
    { usuarioId: req.usuarioId, dudaId: req.params.dudaId }
    );

    return res.status(response.success ? 200 : 404).json(response);
} catch (err) {
    console.error('[api-gateway] Error en DELETE /playback/dudas/:dudaId:', err);
    return res.status(502).json({ success: false, message: 'Servicio de reproduccion no disponible.' });
}
});
