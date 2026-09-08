import { useCallback, useEffect, useState } from 'react';
import { playbackApi, DudaForoBody } from '../api/playbackApi';

/**
 * Fuente unica de las dudas de una clase. La comparten el panel
 * <ForoDudas> (lista + hilos) y <ForoTimeline> (marcadores sobre la
 * barra de progreso), para que una sola peticion alimente a ambos y
 * `recargar` los refresque juntos tras publicar/responder/verificar.
 */
export function useForoDudas(claseId: number) {
    const [dudas, setDudas] = useState<DudaForoBody[]>([]);
    const [cargando, setCargando] = useState(true);

    const recargar = useCallback(async () => {
        if (!claseId) return;
        const res = await playbackApi.listarDudas(claseId);
        if (res.ok) {
            setDudas(res.data.items ?? []);
        }
        setCargando(false);
    }, [claseId]);

    useEffect(() => {
        void recargar();
    }, [recargar]);

    return { dudas, cargando, recargar };
}
