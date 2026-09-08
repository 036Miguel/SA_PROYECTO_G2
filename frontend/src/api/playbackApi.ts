import { apiFetch } from './httpClient';

export type TipoEvento = 'PLAY' | 'PAUSE' | 'SEEK' | 'STOP';

export interface CheckpointResponseBody {
found: boolean;
segundoExacto: number;
porcentajeCompletado: number;
unidad: string;
tema: string;
fechaActualizacion: string;
}

export interface HistorialItemBody {
claseId: string; // int64 -> viaja como string desde gRPC
segundoExacto: number;
porcentajeCompletado: number;
unidad: string;
tema: string;
fechaUltimaVisualizacion: string;
}

export interface HistorialResponseBody {
items: HistorialItemBody[];
}

export interface ApunteResponseBody {
found: boolean;
apunteId: string;
contenidoMarkdown: string;
fechaCreacion: string;
fechaActualizacion: string;
}

export interface ApunteResumenBody {
apunteId: string;
claseId: string;
extracto: string;
fechaActualizacion: string;
}

export interface MisApuntesResponseBody {
items: ApunteResumenBody[];
}

// --- Foro de Dudas anclado al minuto exacto ---
// Los int64 (ids) viajan como string desde gRPC; segundoVideo es int32.

export interface RespuestaForoBody {
respuestaId: string;
dudaId: string;
autorUsuarioId: string;
cuerpo: string;
esRespuestaVerificada: boolean;
verificadaPorUsuarioId: string;
fechaCreacion: string;
}

export interface DudaForoBody {
dudaId: string;
claseId: string;
autorUsuarioId: string;
segundoVideo: number;
cuerpo: string;
resuelta: boolean;
fechaCreacion: string;
respuestas: RespuestaForoBody[];
}

export interface ListarDudasResponseBody {
items: DudaForoBody[];
}

export const playbackApi = {
registerEvent: (claseId: number, tipoEvento: TipoEvento, segundoActual: number) =>
    apiFetch<{ success: boolean; message: string }>('/api/playback/events', {
    method: 'POST',
    body: JSON.stringify({ claseId, tipoEvento, segundoActual }),
    }),

saveCheckpoint: (payload: {
    claseId: number;
    unidad: string;
    tema: string;
    segundoExacto: number;
    porcentajeCompletado: number;
}) =>
    apiFetch<{ success: boolean; message: string; checkpointId: string }>('/api/playback/checkpoints', {
    method: 'POST',
    body: JSON.stringify(payload),
    }),

getCheckpoint: (claseId: number) =>
    apiFetch<CheckpointResponseBody>(`/api/playback/checkpoints/${claseId}`, { method: 'GET' }),

getHistorial: (limite = 10) =>
    apiFetch<HistorialResponseBody>(`/api/playback/historial?limite=${limite}`, { method: 'GET' }),

guardarApunte: (claseId: number, contenidoMarkdown: string) =>
    apiFetch<{ success: boolean; message: string; apunteId: string }>(
    `/api/playback/clases/${claseId}/apunte`,
    { method: 'PUT', body: JSON.stringify({ contenidoMarkdown }) }
    ),

getApunte: (claseId: number) =>
    apiFetch<ApunteResponseBody>(`/api/playback/clases/${claseId}/apunte`, { method: 'GET' }),

getMisApuntes: (limite = 20) =>
    apiFetch<MisApuntesResponseBody>(`/api/playback/apuntes?limite=${limite}`, { method: 'GET' }),

eliminarApunte: (claseId: number) =>
    apiFetch<{ success: boolean; message: string }>(`/api/playback/clases/${claseId}/apunte`, {
    method: 'DELETE',
    }),

listarDudas: (claseId: number) =>
    apiFetch<ListarDudasResponseBody>(`/api/playback/clases/${claseId}/dudas`, { method: 'GET' }),

crearDuda: (claseId: number, segundoVideo: number, cuerpo: string) =>
    apiFetch<{ success: boolean; message: string; dudaId: string }>(
    `/api/playback/clases/${claseId}/dudas`,
    { method: 'POST', body: JSON.stringify({ segundoVideo, cuerpo }) }
    ),

responderDuda: (dudaId: string, cuerpo: string) =>
    apiFetch<{ success: boolean; message: string; respuestaId: string }>(
    `/api/playback/dudas/${dudaId}/respuestas`,
    { method: 'POST', body: JSON.stringify({ cuerpo }) }
    ),

verificarRespuesta: (respuestaId: string, verificada: boolean) =>
    apiFetch<{ success: boolean; message: string }>(
    `/api/playback/respuestas/${respuestaId}/verificar`,
    { method: 'PATCH', body: JSON.stringify({ verificada }) }
    ),

eliminarDuda: (dudaId: string) =>
    apiFetch<{ success: boolean; message: string }>(`/api/playback/dudas/${dudaId}`, {
    method: 'DELETE',
    }),
};
