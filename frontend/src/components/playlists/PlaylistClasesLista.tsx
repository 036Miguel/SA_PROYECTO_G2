import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { PlaylistClaseBody, PlaylistEnReproduccion } from '../../api/playlistApi';
import { formatDurationShort } from '../../utils/format';
import { getVisualStyle } from '../../utils/visualStyle';

interface PlaylistClasesListaProps {
    items: PlaylistClaseBody[];
    reproduccion: PlaylistEnReproduccion;
    edicion?: {
        ocupado: boolean;
        onMover: (indice: number, delta: -1 | 1) => void;
        onQuitar: (item: PlaylistClaseBody) => void;
    };
}

export function PlaylistClasesLista({ items, reproduccion, edicion }: PlaylistClasesListaProps) {
    const control =
        'rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-30';

    return (
        <ol className="divide-y divide-slate-100 overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
            {items.map((item, indice) => {
                const { icon: Icon, gradient } = getVisualStyle(item.claseId);
                const miniatura = (
                    <div
                        className={`relative flex h-14 w-24 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${
                            item.disponible ? gradient : 'from-slate-300 to-slate-400'
                        }`}
                    >
                        <Icon className="h-5 w-5 text-white/50" aria-hidden="true" />
                        {item.disponible && item.duracionSegundos > 0 && (
                            <span className="absolute bottom-1 right-1 rounded bg-black/50 px-1 text-[10px] font-medium text-white">
                                {formatDurationShort(item.duracionSegundos)}
                            </span>
                        )}
                    </div>
                );

                const datos = (
                    <div className="min-w-0 flex-1">
                        <p className={`line-clamp-1 text-sm font-bold ${item.disponible ? 'text-brand-950' : 'text-slate-400'}`}>
                            {item.titulo}
                        </p>
                        {item.disponible ? (
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                                    {item.codigoCurso}
                                </span>
                                <span className="line-clamp-1">
                                    {[item.unidad, item.tema].filter(Boolean).join(' — ')}
                                </span>
                            </div>
                        ) : (
                            <p className="mt-0.5 text-xs text-slate-400">Esta clase ya no está en el catálogo.</p>
                        )}
                    </div>
                );

                return (
                    <li key={item.claseId} className="flex items-center gap-3 p-3">
                        <span className="w-5 flex-shrink-0 text-center text-xs font-bold text-slate-400">{indice + 1}</span>

                        {item.disponible ? (
                            <Link
                                to={`/clase/${item.claseId}`}
                                state={{ playlist: reproduccion }}
                                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg hover:bg-brand-100/40"
                            >
                                {miniatura}
                                {datos}
                            </Link>
                        ) : (
                            <div className="flex min-w-0 flex-1 items-center gap-3">
                                {miniatura}
                                {datos}
                            </div>
                        )}

                        {edicion && (
                            <div className="flex flex-shrink-0 items-center">
                                <button
                                    type="button"
                                    onClick={() => edicion.onMover(indice, -1)}
                                    disabled={edicion.ocupado || indice === 0}
                                    aria-label="Subir clase"
                                    className={control}
                                >
                                    <ArrowUp className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => edicion.onMover(indice, 1)}
                                    disabled={edicion.ocupado || indice === items.length - 1}
                                    aria-label="Bajar clase"
                                    className={control}
                                >
                                    <ArrowDown className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => edicion.onQuitar(item)}
                                    disabled={edicion.ocupado}
                                    aria-label="Quitar de la playlist"
                                    className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}
