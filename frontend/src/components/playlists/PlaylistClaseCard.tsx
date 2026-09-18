import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ListPlus, ListVideo } from 'lucide-react';
import { AgregarAPlaylistModal } from './AgregarAPlaylistModal';
import { PlaylistEnReproduccion } from '../../api/playlistApi';

interface PlaylistClaseCardProps {
    claseId: number;
    tituloClase: string;
}

export function PlaylistClaseCard({ claseId, tituloClase }: PlaylistClaseCardProps) {
    const location = useLocation();
    const [modalAbierto, setModalAbierto] = useState(false);

    const enReproduccion = (location.state as { playlist?: PlaylistEnReproduccion } | null)?.playlist;
    const posicion = enReproduccion ? enReproduccion.claseIds.indexOf(String(claseId)) : -1;
    const secuencia = enReproduccion && posicion >= 0 ? enReproduccion : null;
    const anterior = secuencia && posicion > 0 ? secuencia.claseIds[posicion - 1] : null;
    const siguiente = secuencia && posicion < secuencia.claseIds.length - 1 ? secuencia.claseIds[posicion + 1] : null;

    const navegacion =
        'flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50';

    return (
        <div className="rounded-xl2 bg-white p-4 shadow-sm ring-1 ring-slate-100">
            {secuencia && (
                <div className="mb-3 border-b border-slate-100 pb-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        <ListVideo className="h-3.5 w-3.5" />
                        Reproduciendo playlist
                    </p>
                    <Link
                        to={secuencia.origen}
                        className="mt-0.5 block truncate text-sm font-bold text-brand-950 hover:text-brand-700"
                    >
                        {secuencia.nombre}
                    </Link>
                    <p className="text-xs text-slate-500">
                        Clase {posicion + 1} de {secuencia.claseIds.length}
                    </p>

                    <div className="mt-2 flex gap-2">
                        {anterior ? (
                            <Link to={`/clase/${anterior}`} state={{ playlist: secuencia }} className={navegacion}>
                                <ChevronLeft className="h-3.5 w-3.5" />
                                Anterior
                            </Link>
                        ) : (
                            <span className={`${navegacion} cursor-not-allowed opacity-40`}>
                                <ChevronLeft className="h-3.5 w-3.5" />
                                Anterior
                            </span>
                        )}
                        {siguiente ? (
                            <Link to={`/clase/${siguiente}`} state={{ playlist: secuencia }} className={navegacion}>
                                Siguiente
                                <ChevronRight className="h-3.5 w-3.5" />
                            </Link>
                        ) : (
                            <span className={`${navegacion} cursor-not-allowed opacity-40`}>
                                Siguiente
                                <ChevronRight className="h-3.5 w-3.5" />
                            </span>
                        )}
                    </div>
                </div>
            )}

            <button
                type="button"
                onClick={() => setModalAbierto(true)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-brand-700 hover:bg-brand-100/60"
            >
                <ListPlus className="h-4 w-4 flex-shrink-0" />
                Agregar a playlist
            </button>

            {modalAbierto && (
                <AgregarAPlaylistModal claseId={claseId} tituloClase={tituloClase} onClose={() => setModalAbierto(false)} />
            )}
        </div>
    );
}
