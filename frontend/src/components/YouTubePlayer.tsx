import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { YTPlayer } from '../types/youtube';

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

let apiLoadPromise: Promise<void> | null = null;

/** Carga el script externo de YouTube una sola vez, sin importar cuantos reproductores haya en la pagina. */
function loadYouTubeApi(): Promise<void> {
if (window.YT?.Player) return Promise.resolve();
if (apiLoadPromise) return apiLoadPromise;

apiLoadPromise = new Promise((resolve) => {
    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
    previousCallback?.();
    resolve();
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(script);
    }
});

return apiLoadPromise;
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

    useImperativeHandle(ref, () => ({
    seekTo: (seconds: number) => playerRef.current?.seekTo(seconds, true),
    getCurrentTime: () => playerRef.current?.getCurrentTime() ?? 0,
    }));

    useEffect(() => {
    let cancelled = false;

    loadYouTubeApi().then(() => {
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
