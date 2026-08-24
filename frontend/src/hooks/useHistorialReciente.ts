import { useCallback, useEffect, useState } from 'react';
import { playbackApi } from '../api/playbackApi';
import { catalogApi } from '../api/catalogApi';
import { getVisualStyle } from '../utils/visualStyle';
import { ClaseCatalogo } from '../types';

export interface HistorialMerged extends ClaseCatalogo {
segundoExacto: number;
porcentajeCompletado: number;
unidadVista: string;
temaVisto: string;
fechaUltimaVisualizacion: string;
}

/**
 * "Continuar Viendo" (Home) y la pestaña "Historial" (Asignaciones)
 * comparten esta misma fuente: progreso REAL desde playback-service (Go)
 * fusionado con metadata REAL desde catalog-service (TypeScript).
 * Ya no depende de ningun mock.
 */
export function useHistorialReciente(limite = 10) {
const [items, setItems] = useState<HistorialMerged[]>([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState<string | null>(null);

const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
    const [histRes, catRes] = await Promise.all([
        playbackApi.getHistorial(limite),
        catalogApi.listClases({ limite: 100 }),
    ]);

    if (!histRes.ok || !catRes.ok) {
        setError('No se pudo cargar el historial de reproducción.');
        setItems([]);
        return;
    }

    const catalogById = new Map(catRes.data.items.map((c) => [Number(c.claseId), c]));

    const merged = histRes.data.items
        .map((h): HistorialMerged | null => {
        const clase = catalogById.get(Number(h.claseId));
        if (!clase) return null;
        const { icon, gradient } = getVisualStyle(clase.claseId);
        return {
            claseId: Number(clase.claseId),
            codigoCurso: clase.codigoCurso,
            nombreCurso: clase.nombreCurso,
            titulo: clase.titulo,
            unidad: clase.unidad,
            tema: clase.tema,
            youtubeVideoId: clase.youtubeVideoId,
            duracionSegundos: clase.duracionSegundos,
            tags: clase.tags,
            icon,
            gradient,
            segundoExacto: h.segundoExacto,
            porcentajeCompletado: h.porcentajeCompletado,
            unidadVista: h.unidad || clase.unidad,
            temaVisto: h.tema || clase.tema,
            fechaUltimaVisualizacion: h.fechaUltimaVisualizacion,
        };
        })
        .filter((x): x is HistorialMerged => x !== null);

    setItems(merged);
    } catch {
    setError('No se pudo contactar al servidor.');
    setItems([]);
    } finally {
    setLoading(false);
    }
}, [limite]);

useEffect(() => {
    refetch();
}, [refetch]);

return { items, loading, error, refetch };
}
