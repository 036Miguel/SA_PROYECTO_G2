import type { YTPlayer } from '../types/youtube';

/**
 * Extrae el ID de video de cualquier formato comun de URL de YouTube.
 * Espejo minimo del mismo regex en
 * backend/services/catalog-service/src/utils/youtube.ts — aqui se
 * necesita ANTES de que la clase exista en el backend (para calcular
 * la duracion automaticamente mientras se llena el formulario de
 * creacion), asi que no hay forma de reutilizar la version del server
 * sin una llamada de red innecesaria.
 */
export function extractYoutubeVideoId(url: string): string {
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{6,15})/);
  return match ? match[1] : '';
}

let apiLoadPromise: Promise<void> | null = null;

/**
 * Carga el script externo de YouTube IFrame API una sola vez para toda
 * la app, sin importar cuantos componentes (YouTubePlayer del
 * reproductor, o este helper de deteccion de duracion) la necesiten.
 * Compartido para no registrar dos <script> ni pisarse el callback
 * global onYouTubeIframeAPIReady.
 */
export function loadYouTubeIframeApi(): Promise<void> {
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

const DETECTION_TIMEOUT_MS = 8000;

/**
 * Calcula la duracion real (en segundos enteros) de un video de
 * YouTube instanciando un reproductor OCULTO y leyendo getDuration()
 * una vez que carga — sin llamar a la YouTube Data API (evita
 * necesitar una API key). Se usa para autocompletar "Duración
 * (segundos)" al crear/editar una clase, en vez de depender de que el
 * catedratico la escriba a mano (fuente del bug de valores absurdos
 * como "2" o "4" segundos por typos o scroll accidental en el input).
 *
 * Devuelve null si el video no existe, es privado, o no responde a
 * tiempo — el formulario debe permitir digitar la duracion a mano en
 * ese caso.
 */
export async function detectYoutubeVideoDurationSeconds(videoId: string): Promise<number | null> {
  if (!videoId) return null;

  await loadYouTubeIframeApi();
  if (!window.YT) return null;

  return new Promise((resolve) => {
    const containerId = `yt-duration-probe-${Math.random().toString(36).slice(2)}`;
    const container = document.createElement('div');
    container.id = containerId;
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '-9999px';
    document.body.appendChild(container);

    let settled = false;
    let player: YTPlayer | null = null;

    const cleanup = () => {
      try {
        player?.destroy();
      } catch {
        // el player pudo no haber terminado de inicializar — ignorar.
      }
      container.remove();
    };

    const finish = (result: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(result);
    };

    const timer = setTimeout(() => finish(null), DETECTION_TIMEOUT_MS);

    try {
      player = new window.YT!.Player(containerId, {
        videoId,
        playerVars: { autoplay: 0, controls: 0 },
        events: {
          onReady: (event) => {
            const duracion = event.target.getDuration();
            finish(duracion > 0 ? Math.round(duracion) : null);
          },
        },
      });
    } catch {
      finish(null);
    }
  });
}
