import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { YTPlayer } from '../types/youtube';
import { loadYouTubeIframeApi } from '../utils/youtube';

export interface YouTubePlayerHandle {
seekTo: (seconds: number) => void;
getCurrentTime: () => number;
}

interface YouTubePlayerProps {
videoId: string;
startSeconds?: number;
onReady?: () => void;
onPlay?: () => void;
onPause?: () => void;
onEnded?: () => void;
}

/**
 * Envuelve la YouTube IFrame API. Expone seekTo/getCurrentTime via ref
 * para que la pagina del reproductor pueda saltar a un capitulo o leer
 * el segundo actual al guardar un checkpoint, sin acoplarse a la API
 * global de YouTube directamente.
 */
export const YouTubePlayer = forwardRef<YouTubePlayerHandle, YouTubePlayerProps>(
({ videoId, startSeconds = 0, onReady, onPlay, onPause, onEnded }, ref) => {
    const containerId = useRef(`yt-player-${Math.random().toString(36).slice(2)}`).current;
    const playerRef = useRef<YTPlayer | null>(null);
    const [loaded, setLoaded] = useState(false);

    // El constructor de YT.Player devuelve el objeto SINCRONAMENTE, pero
    // sus metodos (getCurrentTime, seekTo) solo quedan disponibles una
    // vez que el iframe termina de cargar (onReady, asincrono). Si algo
    // llama a estos metodos antes de eso — o sobre una instancia ya
    // destruida al cambiar de clase — el objeto existe pero el metodo
    // no, y la llamada revienta con "no es una funcion". Los guards
    // typeof cubren ambos casos sin depender de que el llamador sepa
    // si el player ya esta listo.
    useImperativeHandle(ref, () => ({
    seekTo: (seconds: number) => {
        if (typeof playerRef.current?.seekTo === 'function') {
        playerRef.current.seekTo(seconds, true);
        }
    },
    getCurrentTime: () => {
        return typeof playerRef.current?.getCurrentTime === 'function' ? playerRef.current.getCurrentTime() : 0;
    },
    }));

    useEffect(() => {
    let cancelled = false;
    setLoaded(false);

    loadYouTubeIframeApi().then(() => {
        if (cancelled || !window.YT) return;

        playerRef.current = new window.YT.Player(containerId, {
        videoId,
        playerVars: { start: Math.floor(startSeconds), rel: 0 },
        events: {
            onReady: () => {
            setLoaded(true);
            onReady?.();
            },
            onStateChange: (event) => {
            if (!window.YT) return;
            if (event.data === window.YT.PlayerState.PLAYING) onPlay?.();
            if (event.data === window.YT.PlayerState.PAUSED) onPause?.();
            if (event.data === window.YT.PlayerState.ENDED) onEnded?.();
            },
        },
        });
    });

    return () => {
        cancelled = true;
        // Destruye el reproductor anterior ANTES de que el efecto vuelva
        // a correr con un videoId nuevo — sin esto, dos instancias de
        // YT.Player terminan compartiendo el mismo contenedor DOM al
        // navegar rapido entre clases (misma pagina, mismo componente
        // reutilizado por React Router al cambiar solo el parametro de
        // la URL), dejando la instancia vieja en un estado invalido.
        if (typeof playerRef.current?.destroy === 'function') {
        playerRef.current.destroy();
        }
        playerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [videoId]);

    return (
    <div className="relative aspect-video w-full overflow-hidden rounded-t-xl2 bg-black">
        {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-white/60">
            Cargando reproductor…
        </div>
        )}
        <div id={containerId} className="h-full w-full" />
    </div>
    );
}
);

YouTubePlayer.displayName = 'YouTubePlayer';
