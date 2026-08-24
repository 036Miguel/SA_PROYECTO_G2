import { useCallback, useEffect, useState } from 'react';
import { catalogApi } from '../api/catalogApi';
import { getVisualStyle } from '../utils/visualStyle';
import { ClaseCatalogo } from '../types';

export function useCatalogo(busqueda?: string, limite = 50) {
const [items, setItems] = useState<ClaseCatalogo[]>([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState<string | null>(null);

const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
    const res = await catalogApi.listClases({ busqueda, limite });
    if (!res.ok) {
        setError('No se pudo cargar el catálogo.');
        setItems([]);
        return;
    }
    setItems(
        res.data.items.map((c) => {
        const { icon, gradient } = getVisualStyle(c.claseId);
        return {
            claseId: Number(c.claseId),
            codigoCurso: c.codigoCurso,
            nombreCurso: c.nombreCurso,
            titulo: c.titulo,
            unidad: c.unidad,
            tema: c.tema,
            youtubeVideoId: c.youtubeVideoId,
            duracionSegundos: c.duracionSegundos,
            tags: c.tags,
            icon,
            gradient,
        };
        })
    );
    } catch {
    setError('No se pudo contactar al servidor.');
    setItems([]);
    } finally {
    setLoading(false);
    }
}, [busqueda, limite]);

useEffect(() => {
    refetch();
}, [refetch]);

return { items, loading, error, refetch };
}
