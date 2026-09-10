import { MessageCircleQuestion } from 'lucide-react';
import { DudaForoBody } from '../api/playbackApi';
import { formatClock } from '../utils/format';

interface ForoTimelineProps {
    dudas: DudaForoBody[];
    duracionSegundos: number;
    onSeek: (segundos: number) => void;
}

/**
 * Marcadores de las dudas sobre una barra de progreso propia (mismo
 * enfoque que <ChapterMarkers>: no se puede dibujar encima del iframe
 * de YouTube). Al pasar el cursor sobre un marcador se previsualiza la
 * duda; al hacer clic el reproductor salta a ese segundo.
 */
export function ForoTimeline({ dudas, duracionSegundos, onSeek }: ForoTimelineProps) {
    if (dudas.length === 0) return null;

    const duracion =
        duracionSegundos > 0
            ? duracionSegundos
            : Math.max(...dudas.map((d) => d.segundoVideo)) + 1;

    return (
        <div className="mt-4 rounded-xl2 bg-white p-4 shadow-sm ring-1 ring-slate-100">
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-brand-950">
                <MessageCircleQuestion className="h-4 w-4" />
                Dudas en el video
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-500">
                    {dudas.length}
                </span>
            </h3>

            <div className="relative mb-1 h-2 w-full rounded-full bg-slate-100">
                {dudas.map((d) => {
                    const porcentaje = Math.min(100, Math.max(0, (d.segundoVideo / duracion) * 100));
                    return (
                        <div
                            key={d.dudaId}
                            className="group absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                            style={{ left: `${porcentaje}%` }}
                        >
                            <button
                                type="button"
                                onClick={() => onSeek(d.segundoVideo)}
                                aria-label={`Duda en ${formatClock(d.segundoVideo)}`}
                                className={`h-3.5 w-1.5 rounded-full transition-transform hover:scale-125 ${
                                    d.resuelta ? 'bg-green-500' : 'bg-brand-700'
                                }`}
                            />
                            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-56 -translate-x-1/2 rounded-lg bg-brand-950 p-2 text-xs text-white shadow-lg group-hover:block">
                                <span className="font-mono font-semibold text-brand-100">
                                    {formatClock(d.segundoVideo)}
                                </span>
                                <p className="mt-0.5 line-clamp-3">{d.cuerpo}</p>
                                {d.respuestas.length > 0 && (
                                    <p className="mt-1 text-brand-300">
                                        {d.respuestas.length}{' '}
                                        {d.respuestas.length === 1 ? 'respuesta' : 'respuestas'}
                                        {d.resuelta ? ' · resuelta' : ''}
                                    </p>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="flex justify-between text-[11px] text-slate-400">
                <span>0:00</span>
                <span>{formatClock(duracion)}</span>
            </div>
        </div>
    );
}
