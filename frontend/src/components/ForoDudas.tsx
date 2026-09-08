import { useCallback, useEffect, useMemo, useState } from 'react';
import { BadgeCheck, CheckCircle2, MessageCircleQuestion, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { playbackApi, DudaForoBody } from '../api/playbackApi';
import { formatClock } from '../utils/format';

interface ForoDudasProps {
    claseId: number;
    duracionSegundos: number;
    getCurrentTime: () => number;
    onSeek: (segundos: number) => void;
}

const ROLES_STAFF = ['Catedratico', 'Auxiliar', 'Admin'];

type Estado = { tipo: 'ok' | 'error'; texto: string } | null;

export function ForoDudas({ claseId, duracionSegundos, getCurrentTime, onSeek }: ForoDudasProps) {
    const { user } = useAuth();
    const esStaff = useMemo(
        () => (user?.roles ?? []).some((r) => ROLES_STAFF.includes(r)),
        [user],
    );

    const [dudas, setDudas] = useState<DudaForoBody[]>([]);
    const [cargando, setCargando] = useState(true);
    const [estado, setEstado] = useState<Estado>(null);

    // Formulario de nueva duda.
    const [segundoNueva, setSegundoNueva] = useState<number | null>(null);
    const [cuerpoNueva, setCuerpoNueva] = useState('');
    const [enviandoNueva, setEnviandoNueva] = useState(false);

    // Caja de respuesta abierta (dudaId) y su texto.
    const [respondiendo, setRespondiendo] = useState<string | null>(null);
    const [cuerpoRespuesta, setCuerpoRespuesta] = useState('');

    const recargar = useCallback(async () => {
        const res = await playbackApi.listarDudas(claseId);
        if (res.ok) {
            setDudas(res.data.items ?? []);
        }
        setCargando(false);
    }, [claseId]);

    useEffect(() => {
        void recargar();
    }, [recargar]);

    function anclarEnMinutoActual() {
        setSegundoNueva(Math.floor(getCurrentTime()));
    }

    async function crearDuda() {
        if (cuerpoNueva.trim().length === 0 || segundoNueva === null) return;
        setEnviandoNueva(true);
        setEstado(null);
        const res = await playbackApi.crearDuda(claseId, segundoNueva, cuerpoNueva.trim());
        setEnviandoNueva(false);

        if (res.ok && res.data.success) {
            setCuerpoNueva('');
            setSegundoNueva(null);
            await recargar();
        } else {
            // No se descarta el texto redactado; se muestra el motivo del backend.
            setEstado({ tipo: 'error', texto: res.data?.message ?? 'No se pudo publicar la duda.' });
        }
    }

    async function responder(dudaId: string) {
        if (cuerpoRespuesta.trim().length === 0) return;
        const res = await playbackApi.responderDuda(dudaId, cuerpoRespuesta.trim());
        if (res.ok && res.data.success) {
            setCuerpoRespuesta('');
            setRespondiendo(null);
            await recargar();
        } else {
            setEstado({ tipo: 'error', texto: res.data?.message ?? 'No se pudo enviar la respuesta.' });
        }
    }

    async function verificar(respuestaId: string, verificada: boolean) {
        const res = await playbackApi.verificarRespuesta(respuestaId, verificada);
        if (res.ok && res.data.success) {
            await recargar();
        } else {
            setEstado({ tipo: 'error', texto: res.data?.message ?? 'No se pudo actualizar la respuesta.' });
        }
    }

    async function eliminarDuda(dudaId: string) {
        if (!window.confirm('¿Eliminar esta duda y todas sus respuestas?')) return;
        const res = await playbackApi.eliminarDuda(dudaId);
        if (res.ok && res.data.success) {
            await recargar();
        } else {
            setEstado({ tipo: 'error', texto: res.data?.message ?? 'No se pudo eliminar la duda.' });
        }
    }

    return (
        <section className="mt-6 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <header className="mb-4 flex items-center gap-2">
                <MessageCircleQuestion className="h-5 w-5 text-brand-700" />
                <h3 className="text-base font-bold text-brand-950">Foro de dudas</h3>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                    {dudas.length}
                </span>
            </header>

            {/* Nueva duda */}
            <div className="mb-5 rounded-lg border border-slate-200 p-3">
                <div className="mb-2 flex items-center gap-2">
                    <button
                        type="button"
                        onClick={anclarEnMinutoActual}
                        className="rounded-lg bg-brand-100 px-2.5 py-1 font-mono text-xs font-semibold text-brand-700 hover:bg-brand-300"
                    >
                        {segundoNueva === null
                            ? 'Preguntar en este minuto'
                            : `Anclada en ${formatClock(segundoNueva)}`}
                    </button>
                    {segundoNueva !== null && (
                        <button
                            type="button"
                            onClick={() => setSegundoNueva(null)}
                            className="text-xs text-slate-400 hover:text-slate-600"
                        >
                            quitar marca
                        </button>
                    )}
                </div>
                <textarea
                    value={cuerpoNueva}
                    onChange={(e) => setCuerpoNueva(e.target.value)}
                    placeholder="Escribe tu duda sobre este punto de la clase…"
                    rows={2}
                    className="w-full resize-y rounded-lg border border-slate-200 p-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none"
                />
                <div className="mt-2 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={crearDuda}
                        disabled={enviandoNueva || cuerpoNueva.trim().length === 0 || segundoNueva === null}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
                    >
                        <Send className="h-3.5 w-3.5" />
                        {enviandoNueva ? 'Publicando…' : 'Publicar duda'}
                    </button>
                </div>
            </div>

            {estado && (
                <p
                    className={`mb-3 text-xs ${estado.tipo === 'error' ? 'text-red-600' : 'text-brand-600'}`}
                >
                    {estado.texto}
                </p>
            )}

            {/* Lista de dudas */}
            {cargando ? (
                <p className="text-sm text-slate-400">Cargando dudas…</p>
            ) : dudas.length === 0 ? (
                <p className="text-sm text-slate-400">
                    Todavía no hay dudas en esta clase. Sé quien haga la primera.
                </p>
            ) : (
                <ul className="space-y-3">
                    {dudas.map((d) => (
                        <li key={d.dudaId} className="rounded-lg border border-slate-200 p-3">
                            <div className="flex items-start gap-2">
                                <button
                                    type="button"
                                    onClick={() => onSeek(d.segundoVideo)}
                                    title="Saltar el video a este punto"
                                    className="mt-0.5 rounded bg-brand-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-brand-700 hover:bg-brand-300"
                                >
                                    {formatClock(d.segundoVideo)}
                                </button>
                                <p className="flex-1 whitespace-pre-wrap text-sm text-slate-800">{d.cuerpo}</p>
                                {d.resuelta && (
                                    <span
                                        title="Tiene una respuesta verificada"
                                        className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700"
                                    >
                                        <CheckCircle2 className="h-3 w-3" /> resuelta
                                    </span>
                                )}
                                {user?.usuarioId === d.autorUsuarioId && (
                                    <button
                                        type="button"
                                        onClick={() => eliminarDuda(d.dudaId)}
                                        title="Eliminar mi duda"
                                        className="text-slate-300 hover:text-red-500"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                )}
                            </div>

                            {/* Respuestas */}
                            {d.respuestas.length > 0 && (
                                <ul className="mt-2 space-y-1.5 border-l-2 border-slate-100 pl-3">
                                    {d.respuestas.map((r) => (
                                        <li
                                            key={r.respuestaId}
                                            className={`rounded-md px-2 py-1.5 text-sm ${
                                                r.esRespuestaVerificada
                                                    ? 'bg-green-50 text-slate-800 ring-1 ring-green-200'
                                                    : 'text-slate-700'
                                            }`}
                                        >
                                            <p className="whitespace-pre-wrap">{r.cuerpo}</p>
                                            <div className="mt-1 flex items-center gap-2">
                                                {r.esRespuestaVerificada && (
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-700">
                                                        <BadgeCheck className="h-3 w-3" /> Respuesta verificada
                                                    </span>
                                                )}
                                                {esStaff && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            verificar(r.respuestaId, !r.esRespuestaVerificada)
                                                        }
                                                        className="text-[11px] font-medium text-brand-600 hover:underline"
                                                    >
                                                        {r.esRespuestaVerificada
                                                            ? 'Quitar verificación'
                                                            : 'Marcar como verificada'}
                                                    </button>
                                                )}
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}

                            {/* Caja de respuesta */}
                            {respondiendo === d.dudaId ? (
                                <div className="mt-2">
                                    <textarea
                                        value={cuerpoRespuesta}
                                        onChange={(e) => setCuerpoRespuesta(e.target.value)}
                                        placeholder="Tu respuesta…"
                                        rows={2}
                                        className="w-full resize-y rounded-lg border border-slate-200 p-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none"
                                    />
                                    <div className="mt-1.5 flex items-center justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setRespondiendo(null);
                                                setCuerpoRespuesta('');
                                            }}
                                            className="text-xs text-slate-400 hover:text-slate-600"
                                        >
                                            Cancelar
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => responder(d.dudaId)}
                                            disabled={cuerpoRespuesta.trim().length === 0}
                                            className="rounded-lg bg-brand-900 px-3 py-1 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
                                        >
                                            Responder
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setRespondiendo(d.dudaId);
                                        setCuerpoRespuesta('');
                                    }}
                                    className="mt-2 text-xs font-medium text-brand-600 hover:underline"
                                >
                                    Responder
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {duracionSegundos > 0 && (
                <p className="mt-3 text-[11px] text-slate-400">
                    Las marcas deben caer dentro de la duración de la clase ({formatClock(duracionSegundos)}).
                </p>
            )}
        </section>
    );
}
