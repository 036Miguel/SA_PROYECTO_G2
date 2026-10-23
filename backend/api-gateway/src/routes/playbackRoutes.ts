import { Router, Response } from 'express';
import { playbackClient } from '../grpc/playbackClient';
import { analyticsClient } from '../grpc/analyticsClient';
import { catalogClient } from '../grpc/catalogClient';
import { callGrpc, identityClient } from '../grpc/identityClient';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware';
import { esClaseExterna, idEnAliado, federationGet } from '../federation/externalCatalog';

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
    // Clase del grupo aliado: la duracion sale de su catalogo (via federation-service).
    if (esClaseExterna(claseId)) {
    const ext = await federationGet<{ duracionSegundos?: number }>(`/clases/${idEnAliado(claseId)}`);
    return ext.status === 200 ? (ext.body.duracionSegundos ?? 0) : 0;
    }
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

interface PlaylistItemGrpc {
claseId: string;
orden: number;
fechaAgregado: string;
}

interface PlaylistGrpc {
playlistId: string;
usuarioId: string;
nombre: string;
descripcion: string;
esPublica: boolean;
slugPublico: string;
totalClases: number;
contieneClase: boolean;
fechaCreacion: string;
fechaActualizacion: string;
items: PlaylistItemGrpc[];
}

interface PlaylistAckGrpcResponse {
success: boolean;
message: string;
playlistId: string;
slugPublico: string;
noEncontrada: boolean;
}

interface ObtenerPlaylistGrpcResponse {
found: boolean;
playlist?: PlaylistGrpc;
}

const MENSAJE_PLAYBACK_CAIDO = 'Servicio de reproduccion no disponible.';

function statusPlaylistAck(ack: PlaylistAckGrpcResponse, okStatus: number): number {
if (ack.success) return okStatus;
return ack.noEncontrada ? 404 : 400;
}

function idPositivo(valor: unknown): number | null {
const n = Number(valor);
return Number.isInteger(n) && n > 0 ? n : null;
}

async function enriquecerItemsPlaylist(items: PlaylistItemGrpc[]) {
return Promise.all(
    items.map(async (it) => {
    const noDisponible = {
        ...it,
        disponible: false,
        titulo: 'Clase no disponible',
        codigoCurso: '',
        nombreCurso: '',
        unidad: '',
        tema: '',
        duracionSegundos: 0,
        youtubeVideoId: '',
    };
    try {
        const detalle = await callGrpc<any, any>(catalogClient.getClaseDetalle.bind(catalogClient), {
        claseId: it.claseId,
        });
        if (!detalle.found || !detalle.resumen) return noDisponible;
        const r = detalle.resumen;
        return {
        ...it,
        disponible: true,
        titulo: r.titulo,
        codigoCurso: r.codigoCurso,
        nombreCurso: r.nombreCurso,
        unidad: r.unidad,
        tema: r.tema,
        duracionSegundos: r.duracionSegundos,
        youtubeVideoId: r.youtubeVideoId,
        };
    } catch (err) {
        console.error('[api-gateway] No se pudo resolver la clase de la playlist:', it.claseId, err);
        return noDisponible;
    }
    })
);
}

playbackRouter.post('/playlists', async (req: AuthenticatedRequest, res: Response) => {
const { nombre, descripcion, esPublica } = req.body ?? {};

if (typeof nombre !== 'string' || nombre.trim().length === 0) {
    return res.status(400).json({ success: false, message: 'nombre es obligatorio.' });
}
if (descripcion !== undefined && typeof descripcion !== 'string') {
    return res.status(400).json({ success: false, message: 'descripcion debe ser texto.' });
}

try {
    const response = await callGrpc<any, PlaylistAckGrpcResponse>(
    playbackClient.crearPlaylist.bind(playbackClient),
    { usuarioId: req.usuarioId, nombre, descripcion: descripcion ?? '', esPublica: Boolean(esPublica) }
    );
    return res.status(statusPlaylistAck(response, 201)).json(response);
} catch (err) {
    console.error('[api-gateway] Error en POST /playback/playlists:', err);
    return res.status(502).json({ success: false, message: MENSAJE_PLAYBACK_CAIDO });
}
});

playbackRouter.get('/playlists', async (req: AuthenticatedRequest, res: Response) => {
const claseId = req.query.claseId !== undefined ? idPositivo(req.query.claseId) : 0;
if (claseId === null) {
    return res.status(400).json({ success: false, message: 'claseId debe ser un numero positivo.' });
}

try {
    const response = await callGrpc<any, { items: PlaylistGrpc[] }>(
    playbackClient.listarMisPlaylists.bind(playbackClient),
    { usuarioId: req.usuarioId, claseId }
    );
    return res.status(200).json({ items: response.items ?? [] });
} catch (err) {
    console.error('[api-gateway] Error en GET /playback/playlists:', err);
    return res.status(502).json({ success: false, message: MENSAJE_PLAYBACK_CAIDO });
}
});

playbackRouter.get('/playlists/publicas/:slug', async (req: AuthenticatedRequest, res: Response) => {
try {
    const response = await callGrpc<any, ObtenerPlaylistGrpcResponse>(
    playbackClient.obtenerPlaylistPublica.bind(playbackClient),
    { slug: req.params.slug }
    );
    if (!response.found || !response.playlist) {
    return res.status(404).json({ success: false, message: 'Esta playlist no existe o ya no es pública.' });
    }

    const p = response.playlist;
    const [items, autor] = await Promise.all([
    enriquecerItemsPlaylist(p.items ?? []),
    callGrpc<any, { items: { nombre: string; apellido: string }[] }>(
        identityClient.getUsuariosBasico.bind(identityClient),
        { usuarioIds: [p.usuarioId] }
    )
        .then((r) => (r.items?.[0] ? { nombre: r.items[0].nombre, apellido: r.items[0].apellido } : null))
        .catch((err) => {
        console.error('[api-gateway] No se pudo resolver el autor de la playlist publica:', err);
        return null;
        }),
    ]);

    return res.status(200).json({
    playlist: {
        nombre: p.nombre,
        descripcion: p.descripcion,
        slugPublico: p.slugPublico,
        totalClases: items.length,
        fechaActualizacion: p.fechaActualizacion,
        autor,
        items,
    },
    });
} catch (err) {
    console.error('[api-gateway] Error en GET /playback/playlists/publicas/:slug:', err);
    return res.status(502).json({ success: false, message: MENSAJE_PLAYBACK_CAIDO });
}
});

playbackRouter.get('/playlists/:playlistId', async (req: AuthenticatedRequest, res: Response) => {
const playlistId = idPositivo(req.params.playlistId);
if (playlistId === null) {
    return res.status(400).json({ success: false, message: 'playlistId debe ser un numero positivo.' });
}

try {
    const response = await callGrpc<any, ObtenerPlaylistGrpcResponse>(
    playbackClient.obtenerPlaylist.bind(playbackClient),
    { usuarioId: req.usuarioId, playlistId }
    );
    if (!response.found || !response.playlist) {
    return res.status(404).json({ success: false, message: 'Playlist no encontrada.' });
    }

    const items = await enriquecerItemsPlaylist(response.playlist.items ?? []);
    return res.status(200).json({ playlist: { ...response.playlist, items } });
} catch (err) {
    console.error('[api-gateway] Error en GET /playback/playlists/:playlistId:', err);
    return res.status(502).json({ success: false, message: MENSAJE_PLAYBACK_CAIDO });
}
});

playbackRouter.put('/playlists/:playlistId', async (req: AuthenticatedRequest, res: Response) => {
const playlistId = idPositivo(req.params.playlistId);
const { nombre, descripcion, esPublica } = req.body ?? {};

if (playlistId === null) {
    return res.status(400).json({ success: false, message: 'playlistId debe ser un numero positivo.' });
}
if (typeof nombre !== 'string' || nombre.trim().length === 0) {
    return res.status(400).json({ success: false, message: 'nombre es obligatorio.' });
}
if (descripcion !== undefined && typeof descripcion !== 'string') {
    return res.status(400).json({ success: false, message: 'descripcion debe ser texto.' });
}

try {
    const response = await callGrpc<any, PlaylistAckGrpcResponse>(
    playbackClient.actualizarPlaylist.bind(playbackClient),
    {
        usuarioId: req.usuarioId,
        playlistId,
        nombre,
        descripcion: descripcion ?? '',
        esPublica: Boolean(esPublica),
    }
    );
    return res.status(statusPlaylistAck(response, 200)).json(response);
} catch (err) {
    console.error('[api-gateway] Error en PUT /playback/playlists/:playlistId:', err);
    return res.status(502).json({ success: false, message: MENSAJE_PLAYBACK_CAIDO });
}
});

playbackRouter.delete('/playlists/:playlistId', async (req: AuthenticatedRequest, res: Response) => {
const playlistId = idPositivo(req.params.playlistId);
if (playlistId === null) {
    return res.status(400).json({ success: false, message: 'playlistId debe ser un numero positivo.' });
}

try {
    const response = await callGrpc<any, PlaylistAckGrpcResponse>(
    playbackClient.eliminarPlaylist.bind(playbackClient),
    { usuarioId: req.usuarioId, playlistId }
    );
    return res.status(statusPlaylistAck(response, 200)).json(response);
} catch (err) {
    console.error('[api-gateway] Error en DELETE /playback/playlists/:playlistId:', err);
    return res.status(502).json({ success: false, message: MENSAJE_PLAYBACK_CAIDO });
}
});

playbackRouter.post('/playlists/:playlistId/clases', async (req: AuthenticatedRequest, res: Response) => {
const playlistId = idPositivo(req.params.playlistId);
const claseId = idPositivo(req.body?.claseId);

if (playlistId === null || claseId === null) {
    return res.status(400).json({ success: false, message: 'playlistId y claseId deben ser numeros positivos.' });
}

try {
    const detalle = await callGrpc<any, { found: boolean }>(catalogClient.getClaseDetalle.bind(catalogClient), {
    claseId,
    });
    if (!detalle.found) {
    return res.status(404).json({ success: false, message: 'Clase no encontrada.' });
    }
} catch (err) {
    console.error('[api-gateway] No se pudo verificar la clase antes de agregarla a la playlist:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}

try {
    const response = await callGrpc<any, PlaylistAckGrpcResponse>(
    playbackClient.agregarClaseAPlaylist.bind(playbackClient),
    { usuarioId: req.usuarioId, playlistId, claseId }
    );
    return res.status(statusPlaylistAck(response, 201)).json(response);
} catch (err) {
    console.error('[api-gateway] Error en POST /playback/playlists/:playlistId/clases:', err);
    return res.status(502).json({ success: false, message: MENSAJE_PLAYBACK_CAIDO });
}
});

playbackRouter.delete('/playlists/:playlistId/clases/:claseId', async (req: AuthenticatedRequest, res: Response) => {
const playlistId = idPositivo(req.params.playlistId);
const claseId = idPositivo(req.params.claseId);

if (playlistId === null || claseId === null) {
    return res.status(400).json({ success: false, message: 'playlistId y claseId deben ser numeros positivos.' });
}

try {
    const response = await callGrpc<any, PlaylistAckGrpcResponse>(
    playbackClient.quitarClaseDePlaylist.bind(playbackClient),
    { usuarioId: req.usuarioId, playlistId, claseId }
    );
    return res.status(statusPlaylistAck(response, 200)).json(response);
} catch (err) {
    console.error('[api-gateway] Error en DELETE /playback/playlists/:playlistId/clases/:claseId:', err);
    return res.status(502).json({ success: false, message: MENSAJE_PLAYBACK_CAIDO });
}
});

playbackRouter.put('/playlists/:playlistId/orden', async (req: AuthenticatedRequest, res: Response) => {
const playlistId = idPositivo(req.params.playlistId);
const claseIds: unknown = req.body?.claseIds;

if (playlistId === null) {
    return res.status(400).json({ success: false, message: 'playlistId debe ser un numero positivo.' });
}
if (!Array.isArray(claseIds) || claseIds.some((id) => idPositivo(id) === null)) {
    return res.status(400).json({ success: false, message: 'claseIds debe ser una lista de numeros positivos.' });
}

try {
    const response = await callGrpc<any, PlaylistAckGrpcResponse>(
    playbackClient.reordenarPlaylist.bind(playbackClient),
    { usuarioId: req.usuarioId, playlistId, claseIds: claseIds.map(Number) }
    );
    return res.status(statusPlaylistAck(response, 200)).json(response);
} catch (err) {
    console.error('[api-gateway] Error en PUT /playback/playlists/:playlistId/orden:', err);
    return res.status(502).json({ success: false, message: MENSAJE_PLAYBACK_CAIDO });
}
});
