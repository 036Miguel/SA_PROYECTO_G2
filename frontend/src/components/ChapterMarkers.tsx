import { List } from 'lucide-react';
import { CapituloBody } from '../api/catalogApi';
import { formatClock } from '../utils/format';

interface ChapterMarkersProps {
capitulos: CapituloBody[];
duracionSegundos: number;
onSeek: (segundos: number) => void;
}

/**
 * Barra de progreso segmentada por capitulos + indice lateral de salto
 * rapido. No controla el reproductor directamente — delega en onSeek,
 * que ClaseDetailPage conecta al ref de YouTubePlayer.seekTo().
 */
export function ChapterMarkers({ capitulos, duracionSegundos, onSeek }: ChapterMarkersProps) {
if (capitulos.length === 0) return null;

const duracion = duracionSegundos > 0 ? duracionSegundos : capitulos[capitulos.length - 1].tiempoInicioSegundos + 1;

return (
    <div className="rounded-xl2 bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-brand-950">
            <List className="h-4 w-4" />
            Capítulos
        </h3>

        <div className="relative mb-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            {capitulos.map((cap) => {
                const porcentaje = Math.min(100, (cap.tiempoInicioSegundos / duracion) * 100);
                return (
                    <button
                        key={cap.capituloId}
                        type="button"
                        title={`${formatClock(cap.tiempoInicioSegundos)} — ${cap.titulo}`}
                        onClick={() => onSeek(cap.tiempoInicioSegundos)}
                        style={{ left: `${porcentaje}%` }}
                        className="absolute top-0 h-2 w-1 -translate-x-1/2 bg-brand-700 hover:w-1.5 hover:bg-brand-900"
                    />
                );
            })}
        </div>

        <ul className="space-y-1">
            {capitulos.map((cap) => (
                <li key={cap.capituloId}>
                    <button
                        type="button"
                        onClick={() => onSeek(cap.tiempoInicioSegundos)}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-slate-600 hover:bg-brand-100/60"
                    >
                        <span className="rounded bg-brand-100 px-1.5 py-0.5 font-mono font-semibold text-brand-700">
                            {formatClock(cap.tiempoInicioSegundos)}
                        </span>
                        <span className="truncate">{cap.titulo}</span>
                    </button>
                </li>
            ))}
        </ul>
    </div>
);
}
