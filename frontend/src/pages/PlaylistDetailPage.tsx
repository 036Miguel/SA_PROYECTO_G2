import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Clock, Copy, Globe, Layers, Lock, Pencil, Play, Trash2 } from 'lucide-react';
import { AppLayout } from '../layout/AppLayout';
import {
    playlistApi,
    PlaylistClaseBody,
    PlaylistDetalleBody,
    PlaylistEnReproduccion,
    urlPublicaPlaylist,
} from '../api/playlistApi';
import { PlaylistFormModal } from '../components/playlists/PlaylistFormModal';
import { PlaylistClasesLista } from '../components/playlists/PlaylistClasesLista';
import { formatDurationShort, formatFechaRelativa } from '../utils/format';

export function PlaylistDetailPage() {
    const { playlistId = '' } = useParams<{ playlistId: string }>();
    const navigate = useNavigate();

    const [playlist, setPlaylist] = useState<PlaylistDetalleBody | null>(null);
    const [loading, setLoading] = useState(true);
    const [noEncontrada, setNoEncontrada] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [ocupado, setOcupado] = useState(false);
    const [editando, setEditando] = useState(false);
    const [copiado, setCopiado] = useState(false);

    const cargar = useCallback(async () => {
        const res = await playlistApi.obtener(playlistId);
        if (res.ok) {
            setPlaylist(res.data.playlist);
            setNoEncontrada(false);
        } else if (res.status === 404 || res.status === 400) {
            setNoEncontrada(true);
        } else {
            setError('No se pudo cargar la playlist.');
        }
        setLoading(false);
    }, [playlistId]);

    useEffect(() => {
        void cargar();
    }, [cargar]);

    if (loading) {
        return (
            <AppLayout title="Cargando…">
                <p className="text-sm text-slate-400">Cargando playlist…</p>
            </AppLayout>
        );
    }

    if (noEncontrada || !playlist) {
        return (
            <AppLayout title="Playlist no encontrada">
                <p className="text-slate-500">
                    {error ?? 'No se encontró esa playlist.'}{' '}
                    <Link to="/playlists" className="font-semibold text-brand-700 hover:underline">
                        Volver a mis playlists
                    </Link>
                </p>
            </AppLayout>
        );
    }

    const disponibles = playlist.items.filter((it) => it.disponible);
    const duracionTotal = disponibles.reduce((acc, it) => acc + it.duracionSegundos, 0);
    const reproduccion: PlaylistEnReproduccion = {
        nombre: playlist.nombre,
        claseIds: disponibles.map((it) => it.claseId),
        origen: `/playlists/${playlist.playlistId}`,
    };
    const enlacePublico = playlist.esPublica && playlist.slugPublico ? urlPublicaPlaylist(playlist.slugPublico) : null;

    function reproducirTodo() {
        if (reproduccion.claseIds.length === 0) return;
        navigate(`/clase/${reproduccion.claseIds[0]}`, { state: { playlist: reproduccion } });
    }

    async function copiarEnlace() {
        if (!enlacePublico) return;
        try {
            await navigator.clipboard.writeText(enlacePublico);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 2000);
        } catch {
            setError('No se pudo copiar el enlace. Cópialo manualmente.');
        }
    }

    async function mover(indice: number, delta: -1 | 1) {
        if (!playlist) return;
        const destino = indice + delta;
        if (destino < 0 || destino >= playlist.items.length) return;

        const items = [...playlist.items];
        [items[indice], items[destino]] = [items[destino], items[indice]];
        setPlaylist({ ...playlist, items });
        setOcupado(true);
        setError(null);

        const res = await playlistApi.reordenar(playlist.playlistId, items.map((it) => it.claseId));
        setOcupado(false);
        if (!res.ok || !res.data.success) {
            setError(res.data?.message ?? 'No se pudo cambiar el orden.');
            await cargar();
        }
    }

    async function quitar(item: PlaylistClaseBody) {
        if (!playlist) return;
        setOcupado(true);
        setError(null);
        const res = await playlistApi.quitarClase(playlist.playlistId, item.claseId);
        setOcupado(false);
        if (res.ok && res.data.success) {
            const items = playlist.items.filter((it) => it.claseId !== item.claseId);
            setPlaylist({ ...playlist, items, totalClases: items.length });
        } else {
            setError(res.data?.message ?? 'No se pudo quitar la clase.');
            await cargar();
        }
    }

    async function eliminar() {
        if (!playlist) return;
        if (!window.confirm(`¿Eliminar la playlist "${playlist.nombre}"? Esta acción no se puede deshacer.`)) return;
        setOcupado(true);
        const res = await playlistApi.eliminar(playlist.playlistId);
        setOcupado(false);
        if (res.ok && res.data.success) {
            navigate('/playlists', { replace: true });
        } else {
            setError(res.data?.message ?? 'No se pudo eliminar la playlist.');
        }
    }

    const botonSecundario =
        'inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/25 disabled:opacity-50';

    return (
        <AppLayout title={playlist.nombre}>
            <Link
                to="/playlists"
                className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700"
            >
                <ArrowLeft className="h-4 w-4" />
                Volver a mis playlists
            </Link>

            <div className="rounded-xl2 bg-gradient-to-br from-brand-800 to-brand-950 p-6 text-white">
                <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-bold">
                    {playlist.esPublica ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                    {playlist.esPublica ? 'Pública' : 'Privada'}
                </span>
                <h2 className="mt-2 text-xl font-extrabold">{playlist.nombre}</h2>
                {playlist.descripcion && <p className="mt-1 text-sm text-brand-100/80">{playlist.descripcion}</p>}

                <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-brand-100/80">
                    <span className="flex items-center gap-1">
                        <Layers className="h-4 w-4" />
                        {playlist.items.length} clase{playlist.items.length !== 1 ? 's' : ''}
                    </span>
                    {duracionTotal > 0 && (
                        <span className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            {formatDurationShort(duracionTotal)}
                        </span>
                    )}
                    {formatFechaRelativa(playlist.fechaActualizacion) && (
                        <span>Actualizada {formatFechaRelativa(playlist.fechaActualizacion)}</span>
                    )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={reproducirTodo}
                        disabled={reproduccion.claseIds.length === 0}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-brand-300 px-3 py-1.5 text-xs font-bold text-brand-950 hover:bg-brand-100 disabled:opacity-50"
                    >
                        <Play className="h-3.5 w-3.5" />
                        Reproducir todo
                    </button>
                    {enlacePublico && (
                        <button type="button" onClick={copiarEnlace} className={botonSecundario}>
                            {copiado ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiado ? '¡Enlace copiado!' : 'Copiar enlace'}
                        </button>
                    )}
                    <button type="button" onClick={() => setEditando(true)} disabled={ocupado} className={botonSecundario}>
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                    </button>
                    <button type="button" onClick={eliminar} disabled={ocupado} className={botonSecundario}>
                        <Trash2 className="h-3.5 w-3.5" />
                        Eliminar
                    </button>
                </div>
            </div>

            {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
                <div>
                    <h3 className="mb-3 text-base font-bold text-brand-950">Clases en esta playlist</h3>
                    {playlist.items.length === 0 ? (
                        <p className="rounded-xl2 bg-white p-6 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
                            Esta playlist está vacía. Abre una clase y usa “Agregar a playlist”.{' '}
                            <Link to="/catalogo" className="font-semibold text-brand-700 hover:underline">
                                Ir al catálogo
                            </Link>
                        </p>
                    ) : (
                        <PlaylistClasesLista
                            items={playlist.items}
                            reproduccion={reproduccion}
                            edicion={{ ocupado, onMover: mover, onQuitar: quitar }}
                        />
                    )}
                </div>

                <div className="space-y-4">
                    <div className="rounded-xl2 bg-white p-4 shadow-sm ring-1 ring-slate-100">
                        <h3 className="flex items-center gap-1.5 text-sm font-bold text-brand-950">
                            {playlist.esPublica ? <Globe className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                            Enlace para compartir
                        </h3>
                        {enlacePublico ? (
                            <>
                                <p className="mt-1 text-xs text-slate-500">
                                    Cualquier estudiante con sesión institucional puede verla en modo solo lectura.
                                </p>
                                <div className="mt-3 flex items-center gap-2">
                                    <input
                                        readOnly
                                        value={enlacePublico}
                                        onFocus={(e) => e.target.select()}
                                        className="w-full rounded-lg border border-slate-200 p-2 text-xs text-slate-800 focus:border-brand-500 focus:outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={copiarEnlace}
                                        aria-label="Copiar enlace"
                                        className="rounded-lg bg-brand-900 p-2 text-white hover:bg-brand-800"
                                    >
                                        {copiado ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                    </button>
                                </div>
                            </>
                        ) : (
                            <p className="mt-1 text-xs text-slate-500">
                                Es privada: solo tú la ves. Edítala y márcala como pública para obtener un enlace.
                            </p>
                        )}
                    </div>
                </div>
            </div>

            {editando && (
                <PlaylistFormModal
                    modo="editar"
                    inicial={{ nombre: playlist.nombre, descripcion: playlist.descripcion, esPublica: playlist.esPublica }}
                    onClose={() => setEditando(false)}
                    onGuardar={(data) => playlistApi.actualizar(playlist.playlistId, data)}
                    onGuardado={() => {
                        setEditando(false);
                        void cargar();
                    }}
                />
            )}
        </AppLayout>
    );
}
