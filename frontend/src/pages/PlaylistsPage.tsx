import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe, Layers, ListVideo, Lock, Plus } from 'lucide-react';
import { AppLayout } from '../layout/AppLayout';
import { playlistApi, PlaylistResumenBody } from '../api/playlistApi';
import { PlaylistFormModal } from '../components/playlists/PlaylistFormModal';
import { formatFechaRelativa } from '../utils/format';
import { getVisualStyle } from '../utils/visualStyle';

export function PlaylistsPage() {
    const navigate = useNavigate();
    const [playlists, setPlaylists] = useState<PlaylistResumenBody[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [creando, setCreando] = useState(false);

    useEffect(() => {
        playlistApi.listar().then((res) => {
            if (res.ok) setPlaylists(res.data.items ?? []);
            else setError('No se pudieron cargar tus playlists.');
            setLoading(false);
        });
    }, []);

    const total = playlists.length;

    return (
        <AppLayout title="Mis Playlists">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-brand-950">Playlists de Repaso</h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Agrupa clases de distintos cursos para estudiar a tu ritmo o compartirlas con tus compañeros
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setCreando(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800"
                >
                    <Plus className="h-3.5 w-3.5" />
                    Nueva playlist
                </button>
            </div>

            {loading && <p className="mt-4 text-sm text-slate-400">Cargando playlists…</p>}
            {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
            {!loading && !error && (
                <p className="mb-3 mt-4 text-sm text-slate-400">
                    {total} playlist{total !== 1 ? 's' : ''}
                </p>
            )}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {playlists.map((p) => {
                    const { gradient } = getVisualStyle(p.playlistId);
                    return (
                        <Link
                            key={p.playlistId}
                            to={`/playlists/${p.playlistId}`}
                            className="overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100 transition hover:shadow-md"
                        >
                            <div className={`relative flex h-28 items-center justify-center bg-gradient-to-br ${gradient}`}>
                                <ListVideo className="h-10 w-10 text-white/40" aria-hidden="true" />
                                <span className="absolute left-2 top-2 flex items-center gap-1 rounded-md bg-black/50 px-2 py-0.5 text-[11px] font-bold text-white">
                                    {p.esPublica ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                                    {p.esPublica ? 'Pública' : 'Privada'}
                                </span>
                            </div>

                            <div className="p-4">
                                <h3 className="line-clamp-2 text-sm font-bold text-brand-950">{p.nombre}</h3>
                                {p.descripcion && <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{p.descripcion}</p>}

                                <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                                    <span className="flex items-center gap-1">
                                        <Layers className="h-3.5 w-3.5" />
                                        {p.totalClases} clase{p.totalClases !== 1 ? 's' : ''}
                                    </span>
                                    {formatFechaRelativa(p.fechaActualizacion) && (
                                        <span>Actualizada {formatFechaRelativa(p.fechaActualizacion)}</span>
                                    )}
                                </div>
                            </div>
                        </Link>
                    );
                })}
            </div>

            {!loading && !error && total === 0 && (
                <div className="mt-2 rounded-xl2 bg-white p-6 text-center shadow-sm ring-1 ring-slate-100">
                    <p className="text-sm text-slate-400">
                        Aún no tienes playlists. Crea una aquí o usa “Agregar a playlist” desde cualquier clase.
                    </p>
                </div>
            )}

            {creando && (
                <PlaylistFormModal
                    modo="crear"
                    onClose={() => setCreando(false)}
                    onGuardar={(data) => playlistApi.crear(data)}
                    onGuardado={(ack) => {
                        setCreando(false);
                        if (ack.playlistId) navigate(`/playlists/${ack.playlistId}`);
                    }}
                />
            )}
        </AppLayout>
    );
}
