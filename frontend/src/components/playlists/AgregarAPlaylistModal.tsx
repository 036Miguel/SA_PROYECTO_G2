import { useEffect, useState } from 'react';
import { Check, Globe, Lock, Plus } from 'lucide-react';
import { ModalBase } from './ModalBase';
import { playlistApi, PlaylistResumenBody } from '../../api/playlistApi';

interface AgregarAPlaylistModalProps {
    claseId: number;
    tituloClase: string;
    onClose: () => void;
}

export function AgregarAPlaylistModal({ claseId, tituloClase, onClose }: AgregarAPlaylistModalProps) {
    const [playlists, setPlaylists] = useState<PlaylistResumenBody[]>([]);
    const [original, setOriginal] = useState<Set<string>>(new Set());
    const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [nuevaAbierta, setNuevaAbierta] = useState(false);
    const [nombreNueva, setNombreNueva] = useState('');
    const [creando, setCreando] = useState(false);

    async function cargar(reiniciar: boolean, marcar?: string) {
        const res = await playlistApi.listar(claseId);
        setCargando(false);
        if (!res.ok) {
            setError('No se pudieron cargar tus playlists.');
            return;
        }
        const items = res.data.items ?? [];
        setPlaylists(items);
        const yaContienen = new Set(items.filter((p) => p.contieneClase).map((p) => p.playlistId));
        setOriginal(yaContienen);
        setSeleccion((prev) => {
            const siguiente = new Set(reiniciar ? yaContienen : prev);
            if (marcar) siguiente.add(marcar);
            return siguiente;
        });
    }

    useEffect(() => {
        cargar(true);
    }, [claseId]);

    function alternar(playlistId: string) {
        setSeleccion((prev) => {
            const siguiente = new Set(prev);
            if (siguiente.has(playlistId)) siguiente.delete(playlistId);
            else siguiente.add(playlistId);
            return siguiente;
        });
    }

    async function crearNueva() {
        if (nombreNueva.trim().length === 0) return;
        setCreando(true);
        setError(null);
        const res = await playlistApi.crear({ nombre: nombreNueva.trim(), descripcion: '', esPublica: false });
        setCreando(false);
        if (res.ok && res.data.success && res.data.playlistId) {
            setNombreNueva('');
            setNuevaAbierta(false);
            await cargar(false, res.data.playlistId);
        } else {
            setError(res.data?.message ?? 'No se pudo crear la playlist.');
        }
    }

    const aAgregar = [...seleccion].filter((id) => !original.has(id));
    const aQuitar = [...original].filter((id) => !seleccion.has(id));
    const hayCambios = aAgregar.length > 0 || aQuitar.length > 0;

    async function guardar() {
        setGuardando(true);
        setError(null);
        const resultados = await Promise.all([
            ...aAgregar.map((id) => playlistApi.agregarClase(id, claseId)),
            ...aQuitar.map((id) => playlistApi.quitarClase(id, claseId)),
        ]);
        setGuardando(false);

        const fallo = resultados.find((r) => !r.ok || !r.data.success);
        if (fallo) {
            setError(fallo.data?.message ?? 'Algunos cambios no se pudieron guardar.');
            await cargar(true);
            return;
        }
        onClose();
    }

    return (
        <ModalBase titulo="Agregar a playlist" subtitulo={tituloClase} onClose={onClose}>
            {original.size > 0 && (
                <p className="mb-3 flex items-center gap-1.5 rounded-lg bg-green-50 px-3 py-1.5 text-xs font-medium text-green-700">
                    <Check className="h-3.5 w-3.5" />
                    Ya agregada a {original.size} playlist{original.size !== 1 ? 's' : ''}
                </p>
            )}

            {cargando ? (
                <p className="text-sm text-slate-400">Cargando tus playlists…</p>
            ) : playlists.length === 0 ? (
                <p className="text-sm text-slate-400">Todavía no tienes playlists. Crea la primera.</p>
            ) : (
                <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                    {playlists.map((p) => {
                        const marcada = seleccion.has(p.playlistId);
                        return (
                            <li key={p.playlistId}>
                                <label
                                    className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition ${marcada ? 'border-brand-700 bg-brand-100/60' : 'border-slate-200 hover:bg-slate-50'
                                        }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={marcada}
                                        onChange={() => alternar(p.playlistId)}
                                        className="h-4 w-4 accent-brand-900"
                                    />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-semibold text-brand-950">{p.nombre}</span>
                                        <span className="flex items-center gap-1 text-[11px] text-slate-500">
                                            {p.esPublica ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                                            {p.esPublica ? 'Pública' : 'Privada'} · {p.totalClases} clase{p.totalClases !== 1 ? 's' : ''}
                                        </span>
                                    </span>
                                </label>
                            </li>
                        );
                    })}
                </ul>
            )}

            <div className="mt-3 border-t border-slate-100 pt-3">
                {nuevaAbierta ? (
                    <div className="flex items-center gap-2">
                        <input
                            value={nombreNueva}
                            onChange={(e) => setNombreNueva(e.target.value)}
                            maxLength={120}
                            placeholder="Nombre de la nueva playlist"
                            autoFocus
                            className="w-full rounded-lg border border-slate-200 p-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none"
                        />
                        <button
                            type="button"
                            onClick={crearNueva}
                            disabled={creando || nombreNueva.trim().length === 0}
                            className="rounded-lg bg-brand-900 px-3 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
                        >
                            {creando ? '…' : 'Crear'}
                        </button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => setNuevaAbierta(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 hover:underline"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        Crear nueva playlist
                    </button>
                )}
            </div>

            {error && <p className="mt-3 text-xs text-red-600">{error}</p>}

            <div className="mt-4 flex items-center justify-end gap-2">
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                    Cancelar
                </button>
                <button
                    type="button"
                    onClick={guardar}
                    disabled={guardando || !hayCambios}
                    className="rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
                >
                    {guardando ? 'Guardando…' : `Guardar (${seleccion.size} playlist${seleccion.size !== 1 ? 's' : ''})`}
                </button>
            </div>
        </ModalBase>
    );
}
