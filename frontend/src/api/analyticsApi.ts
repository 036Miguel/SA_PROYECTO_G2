import { apiFetch } from './httpClient';

export interface RankingItemBody {
claseId: string;
vistasTotales: string;
promedioValoracion: number;
}

export interface GetRankingResponseBody {
items: RankingItemBody[];
fromCache: boolean;
}

export interface TendenciaItemBody {
tema: string;
periodo: string;
scoreTendencia: number;
epocaExamenes: boolean;
}

export interface GetTendenciasResponseBody {
items: TendenciaItemBody[];
fromCache: boolean;
}

export interface RecomendacionItemBody {
claseId: string;
score: number;
}

export interface GetRecomendacionesResponseBody {
items: RecomendacionItemBody[];
}

export interface SemanaVistasBody {
semana: number;
anio: number;
totalVistas: string;
}

export interface TendenciaClaseBody {
claseId: string;
score: number;
vistasSemanaActual: string;
}

export const analyticsApi = {
getRanking: (limite = 5) =>
    apiFetch<GetRankingResponseBody>(`/api/analytics/ranking?limite=${limite}`, { method: 'GET' }),

getTendencias: (limite = 10) =>
    apiFetch<GetTendenciasResponseBody>(`/api/analytics/tendencias?limite=${limite}`, { method: 'GET' }),

getRecomendaciones: (limite = 3) =>
    apiFetch<GetRecomendacionesResponseBody>(`/api/analytics/recomendaciones?limite=${limite}`, {
    method: 'GET',
    }),

registrarValoracion: (claseId: number, puntuacion: number, comentario: string) =>
    apiFetch<{ success: boolean; message: string }>('/api/analytics/valoraciones', {
    method: 'POST',
    body: JSON.stringify({ claseId, puntuacion, comentario }),
    }),

getVistasPorSemana: (limiteSemanas = 8) =>
    apiFetch<{ items: SemanaVistasBody[] }>(`/api/analytics/vistas-semana?limiteSemanas=${limiteSemanas}`, {
    method: 'GET',
    }),

getTendenciasClases: (limite = 5) =>
    apiFetch<{ items: TendenciaClaseBody[] }>(`/api/analytics/tendencias-clases?limite=${limite}`, {
    method: 'GET',
    }),
};
