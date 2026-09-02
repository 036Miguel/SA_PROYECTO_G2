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
};
