import { apiFetch } from './httpClient';

export interface PlaylistResumenBody {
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
}

export interface PlaylistClaseBody {
    claseId: string;
    orden: number;
    fechaAgregado: string;
    disponible: boolean;
    titulo: string;
    codigoCurso: string;
    nombreCurso: string;
    unidad: string;
    tema: string;
    duracionSegundos: number;
    youtubeVideoId: string;
}

export interface PlaylistDetalleBody extends PlaylistResumenBody {
    items: PlaylistClaseBody[];
}

export interface PlaylistPublicaBody {
    nombre: string;
    descripcion: string;
    slugPublico: string;
    totalClases: number;
    fechaActualizacion: string;
    autor: { nombre: string; apellido: string } | null;
    items: PlaylistClaseBody[];
}

export interface PlaylistAckBody {
    success: boolean;
    message: string;
    playlistId?: string;
    slugPublico?: string;
    noEncontrada?: boolean;
}

export interface PlaylistFormData {
    nombre: string;
    descripcion: string;
    esPublica: boolean;
}

export interface PlaylistEnReproduccion {
    nombre: string;
    claseIds: string[];
    origen: string;
}

export const playlistApi = {
    listar: (claseId?: number) =>
        apiFetch<{ items: PlaylistResumenBody[] }>(
            `/api/playback/playlists${claseId ? `?claseId=${claseId}` : ''}`,
            { method: 'GET' }
        ),

    crear: (data: PlaylistFormData) =>
        apiFetch<PlaylistAckBody>('/api/playback/playlists', {
            method: 'POST',
            body: JSON.stringify(data),
        }),

    obtener: (playlistId: string) =>
        apiFetch<{ playlist: PlaylistDetalleBody }>(`/api/playback/playlists/${playlistId}`, { method: 'GET' }),

    actualizar: (playlistId: string, data: PlaylistFormData) =>
        apiFetch<PlaylistAckBody>(`/api/playback/playlists/${playlistId}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        }),

    eliminar: (playlistId: string) =>
        apiFetch<PlaylistAckBody>(`/api/playback/playlists/${playlistId}`, { method: 'DELETE' }),

    agregarClase: (playlistId: string, claseId: number) =>
        apiFetch<PlaylistAckBody>(`/api/playback/playlists/${playlistId}/clases`, {
            method: 'POST',
            body: JSON.stringify({ claseId }),
        }),

    quitarClase: (playlistId: string, claseId: string | number) =>
        apiFetch<PlaylistAckBody>(`/api/playback/playlists/${playlistId}/clases/${claseId}`, { method: 'DELETE' }),

    reordenar: (playlistId: string, claseIds: Array<string | number>) =>
        apiFetch<PlaylistAckBody>(`/api/playback/playlists/${playlistId}/orden`, {
            method: 'PUT',
            body: JSON.stringify({ claseIds: claseIds.map(Number) }),
        }),

    obtenerPublica: (slug: string) =>
        apiFetch<{ playlist: PlaylistPublicaBody }>(
            `/api/playback/playlists/publicas/${encodeURIComponent(slug)}`,
            { method: 'GET' }
        ),
};

export function urlPublicaPlaylist(slug: string): string {
    return `${window.location.origin}/p/${slug}`;
}
