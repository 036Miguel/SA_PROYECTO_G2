import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, Clock, Eye, Layers, Play, UserRound } from 'lucide-react';
import { playlistApi, PlaylistEnReproduccion, PlaylistPublicaBody } from '../api/playlistApi';
import { PlaylistClasesLista } from '../components/playlists/PlaylistClasesLista';
import { formatDurationShort, formatFechaRelativa } from '../utils/format';

export function PlaylistPublicaPage() {
    const { slug = '' } = useParams<{ slug: string }>();
    const navigate = useNavigate();
    const [playlist, setPlaylist] = useState<PlaylistPublicaBody | null>(null);
    const [loading, setLoading] = useState(true);
    const [mensaje, setMensaje] = useState<string | null>(null);

    useEffect(() => {
        playlistApi.obtenerPublica(slug).then((res) => {
            if (res.ok) {
                setPlaylist(res.data.playlist);
            } else {
                const body = res.data as unknown as { message?: string };
                setMensaje(
                    res.status === 404
                        ? 'Esta playlist no existe o ya no es pública.'
                        : body?.message ?? 'No se pudo cargar la playlist.'
                );
            }
            setLoading(false);
        });
    }, [slug]);

    const disponibles = playlist?.items.filter((it) => it.disponible) ?? [];
    const duracionTotal = disponibles.reduce((acc, it) => acc + it.duracionSegundos, 0);
    const totalCursos = new Set(disponibles.map((it) => it.codigoCurso)).size;
    const reproduccion: PlaylistEnReproduccion = {
        nombre: playlist?.nombre ?? '',
        claseIds: disponibles.map((it) => it.claseId),
        origen: `/p/${slug}`,
    };

    return (
        <div className="min-h-screen bg-brand-100/60">
            <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
                <Link to="/" className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-950">
                        <Layers className="h-5 w-5 text-brand-300" />
                    </div>
                    <span className="text-sm font-extrabold text-brand-950">AcadémicaVOD</span>
                </Link>
                <span className="flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700">
                    <Eye className="h-3.5 w-3.5" />
                    Vista pública — solo lectura
                </span>
            </header>

            <main className="mx-auto max-w-4xl px-6 py-6">
                {loading && <p className="text-sm text-slate-400">Cargando playlist…</p>}

                {!loading && !playlist && (
                    <div className="rounded-xl2 bg-white p-6 text-center shadow-sm ring-1 ring-slate-100">
                        <p className="text-sm text-slate-500">{mensaje}</p>
                        <Link to="/" className="mt-2 inline-block text-sm font-semibold text-brand-700 hover:underline">
                            Ir al inicio
                        </Link>
                    </div>
                )}

                {playlist && (
                    <>
                        <div className="rounded-xl2 bg-gradient-to-br from-brand-800 to-brand-950 p-6 text-white">
                            <h2 className="text-xl font-extrabold">{playlist.nombre}</h2>
                            {playlist.descripcion && <p className="mt-1 text-sm text-brand-100/80">{playlist.descripcion}</p>}

                            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-brand-100/80">
                                {playlist.autor && (
                                    <span className="flex items-center gap-1">
                                        <UserRound className="h-4 w-4" />
                                        {`${playlist.autor.nombre} ${playlist.autor.apellido}`.trim()}
                                    </span>
                                )}
                                <span className="flex items-center gap-1">
                                    <Layers className="h-4 w-4" />
                                    {playlist.totalClases} clase{playlist.totalClases !== 1 ? 's' : ''}
                                </span>
                                {duracionTotal > 0 && (
                                    <span className="flex items-center gap-1">
                                        <Clock className="h-4 w-4" />
                                        {formatDurationShort(duracionTotal)}
                                    </span>
                                )}
                                {totalCursos > 0 && (
                                    <span className="flex items-center gap-1">
                                        <BookOpen className="h-4 w-4" />
                                        {totalCursos} curso{totalCursos !== 1 ? 's' : ''}
                                    </span>
                                )}
                                {formatFechaRelativa(playlist.fechaActualizacion) && (
                                    <span>Actualizada {formatFechaRelativa(playlist.fechaActualizacion)}</span>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={() =>
                                    navigate(`/clase/${reproduccion.claseIds[0]}`, { state: { playlist: reproduccion } })
                                }
                                disabled={reproduccion.claseIds.length === 0}
                                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand-300 px-3 py-1.5 text-xs font-bold text-brand-950 hover:bg-brand-100 disabled:opacity-50"
                            >
                                <Play className="h-3.5 w-3.5" />
                                Reproducir todo
                            </button>
                        </div>

                        <h3 className="mb-3 mt-6 text-base font-bold text-brand-950">Clases en esta playlist</h3>
                        {playlist.items.length === 0 ? (
                            <p className="rounded-xl2 bg-white p-6 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
                                Esta playlist todavía no tiene clases.
                            </p>
                        ) : (
                            <PlaylistClasesLista items={playlist.items} reproduccion={reproduccion} />
                        )}
                    </>
                )}
            </main>
        </div>
    );
}
