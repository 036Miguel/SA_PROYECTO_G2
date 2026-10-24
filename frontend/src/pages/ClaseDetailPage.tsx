import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, Save, Star } from 'lucide-react';
import { AppLayout } from '../layout/AppLayout';
import { useAuth } from '../context/AuthContext';
import { catalogApi, CapituloBody, ClaseDetalleResponseBody, MaterialAdjuntoBody } from '../api/catalogApi';
import { playbackApi } from '../api/playbackApi';
import { analyticsApi } from '../api/analyticsApi';
import { formatClock } from '../utils/format';
import { getVisualStyle } from '../utils/visualStyle';
import { YouTubePlayer, YouTubePlayerHandle } from '../components/YouTubePlayer';
import { ChapterMarkers } from '../components/ChapterMarkers';
import { AttachmentList } from '../components/AttachmentList';
import { NotesEditor } from '../components/NotesEditor';
import { ForoDudas } from '../components/ForoDudas';
import { ForoTimeline } from '../components/ForoTimeline';
import { useForoDudas } from '../hooks/useForoDudas';
import { OrigenBadge } from '../components/OrigenBadge';
import { PlaylistClaseCard } from '../components/playlists/PlaylistClaseCard';
import { TalleresAcademix } from '../components/academix/TalleresAcademix';
import { mostrarTalleresAcademix } from '../utils/academixVisibilidad';

const AUTOSAVE_INTERVAL_MS = 15_000;

export function ClaseDetailPage() {
    const { claseId: claseIdParam } = useParams<{ claseId: string }>();
    const claseId = Number(claseIdParam);
    const { user } = useAuth();
    const esEstudiante = user?.roles?.includes('Estudiante') ?? false;
    const foro = useForoDudas(claseId);

    const [detalle, setDetalle] = useState<ClaseDetalleResponseBody | null>(null);
    const [loadingDetalle, setLoadingDetalle] = useState(true);

    const playerRef = useRef<YouTubePlayerHandle>(null);
    const [resumeFrom, setResumeFrom] = useState<number | null>(null);
    const [loadingCheckpoint, setLoadingCheckpoint] = useState(true);
    const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
    const [puntuacion, setPuntuacion] = useState(0);
    const [valoracionMsg, setValoracionMsg] = useState<string | null>(null);
    const [inscribiendo, setInscribiendo] = useState(false);
    const [mensajeInscripcion, setMensajeInscripcion] = useState<string | null>(null);
    const autosaveTimer = useRef<ReturnType<typeof setInterval> | null>(null);

    const [capitulos, setCapitulos] = useState<CapituloBody[]>([]);
    const [materiales, setMateriales] = useState<MaterialAdjuntoBody[]>([]);

    useEffect(() => {
        if (!claseId) return;
        catalogApi.getClaseDetalle(claseId).then((res) => {
            setDetalle(res.ok && res.data.found ? res.data : null);
            setLoadingDetalle(false);
        });
        catalogApi.getCapitulos(claseId).then((res) => {
            if (res.ok) setCapitulos(res.data.items);
        });
        catalogApi.getMateriales(claseId).then((res) => {
            if (res.ok) setMateriales(res.data.items);
        });
    }, [claseId]);

    useEffect(() => {
        if (!claseId) return;
        let cancelled = false;
        playbackApi.getCheckpoint(claseId).then((res) => {
            if (cancelled) return;
            if (res.ok && res.data.found) setResumeFrom(res.data.segundoExacto);
            setLoadingCheckpoint(false);
        });
        return () => {
            cancelled = true;
        };
    }, [claseId]);

    async function persistCheckpoint(segundoActual: number) {
        if (!detalle) return;
        const duracion = detalle.resumen.duracionSegundos || 1;
        const porcentaje = Math.min(100, (segundoActual / duracion) * 100);

        await playbackApi.saveCheckpoint({
            claseId,
            unidad: detalle.resumen.unidad,
            tema: detalle.resumen.tema,
            segundoExacto: Math.floor(segundoActual),
            porcentajeCompletado: porcentaje,
        });
        setLastSavedAt(new Date());
    }

    function handlePlay() {
        if (!playerRef.current) return;
        playbackApi.registerEvent(claseId, 'PLAY', Math.floor(playerRef.current.getCurrentTime()));

        if (autosaveTimer.current) clearInterval(autosaveTimer.current);
        autosaveTimer.current = setInterval(() => {
            if (playerRef.current) persistCheckpoint(playerRef.current.getCurrentTime());
        }, AUTOSAVE_INTERVAL_MS);
    }

    function handlePause() {
        if (!playerRef.current) return;
        const t = playerRef.current.getCurrentTime();
        playbackApi.registerEvent(claseId, 'PAUSE', Math.floor(t));
        persistCheckpoint(t);
        if (autosaveTimer.current) {
            clearInterval(autosaveTimer.current);
            autosaveTimer.current = null;
        }
    }

    function handleEnded() {
        if (!detalle) return;
        playbackApi.registerEvent(claseId, 'STOP', detalle.resumen.duracionSegundos);
        persistCheckpoint(detalle.resumen.duracionSegundos);
        if (autosaveTimer.current) clearInterval(autosaveTimer.current);
    }

    async function handleManualSave() {
        if (!playerRef.current) return;
        await persistCheckpoint(playerRef.current.getCurrentTime());
    }

    async function handleValorar(valor: number) {
        setPuntuacion(valor);
        const res = await analyticsApi.registrarValoracion(claseId, valor, '');
        setValoracionMsg(res.data.message ?? (res.ok ? '¡Gracias por tu valoración!' : 'No se pudo guardar la valoración.'));
    }

    async function handleInscribirme() {
        if (!detalle) return;
        setInscribiendo(true);
        const res = await catalogApi.inscribirCurso(Number(detalle.resumen.seccionId));
        setMensajeInscripcion(res.data.message);
        setInscribiendo(false);
    }

    useEffect(() => {
        return () => {
            if (autosaveTimer.current) clearInterval(autosaveTimer.current);
            if (playerRef.current) persistCheckpoint(playerRef.current.getCurrentTime());
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [detalle]);

    if (loadingDetalle) {
        return (
            <AppLayout title="Cargando…">
                <p className="text-slate-400">Cargando clase…</p>
            </AppLayout>
        );
    }

    if (!detalle) {
        return (
            <AppLayout title="Clase no encontrada">
                <p className="text-slate-500">
                    No se encontró esa clase.{' '}
                    <Link to="/catalogo" className="font-semibold text-brand-700 hover:underline">
                        Volver al catálogo
                    </Link>
                </p>
            </AppLayout>
        );
    }

    const { icon: Icon, gradient } = getVisualStyle(detalle.resumen.claseId);
    const esExterna = detalle.origen?.tipo === 'EXTERNA';

    return (
        <AppLayout title={detalle.resumen.titulo}>
            <Link
                to="/catalogo"
                className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700"
            >
                <ArrowLeft className="h-4 w-4" />
                Volver al catálogo
            </Link>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
                <div>
                    <div className="overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
                        {!loadingCheckpoint && (
                            <>
                                {resumeFrom !== null && resumeFrom > 0 && (
                                    <div className={`flex items-center gap-2 bg-gradient-to-r ${gradient} px-4 py-2 text-xs font-semibold text-white`}>
                                        <Icon className="h-3.5 w-3.5" />
                                        Reanudando desde {formatClock(resumeFrom)}
                                    </div>
                                )}
                                <YouTubePlayer
                                    ref={playerRef}
                                    videoId={detalle.resumen.youtubeVideoId}
                                    startSeconds={resumeFrom ?? 0}
                                    onPlay={handlePlay}
                                    onPause={handlePause}
                                    onEnded={handleEnded}
                                />
                            </>
                        )}

                        <div className="p-5">
                            <div className="mb-2 flex flex-wrap gap-1.5">
                                {detalle.origen && <OrigenBadge origen={detalle.origen} />}
                                <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-bold text-brand-700">
                                    {detalle.resumen.codigoCurso}
                                </span>
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                                    {detalle.semestre}
                                </span>
                                {detalle.resumen.tags.map((tag) => (
                                    <span key={tag} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                                        {tag}
                                    </span>
                                ))}
                            </div>

                            <h2 className="text-lg font-bold text-brand-950">{detalle.resumen.titulo}</h2>
                            <p className="mt-1 text-sm text-slate-500">
                                {detalle.fechaImpartida} · {detalle.escuela} · {detalle.resumen.unidad} — {detalle.resumen.tema}
                            </p>

                            <div className="mt-3 flex items-center gap-1.5">
                                <span className="text-xs text-slate-500">Valorar esta clase:</span>
                                {[1, 2, 3, 4, 5].map((v) => (
                                    <button key={v} type="button" onClick={() => handleValorar(v)} aria-label={`${v} estrellas`}>
                                        <Star
                                            className={`h-4 w-4 ${v <= puntuacion ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
                                        />
                                    </button>
                                ))}
                                {valoracionMsg && <span className="ml-2 text-xs text-brand-600">{valoracionMsg}</span>}
                            </div>

                            {esEstudiante && !esExterna && (
                                <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-4">
                                    <button
                                        onClick={handleInscribirme}
                                        disabled={inscribiendo}
                                        className="rounded-lg bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-60"
                                    >
                                        {inscribiendo ? 'Inscribiendo…' : 'Inscribirme a este curso'}
                                    </button>
                                    {mensajeInscripcion && <span className="text-xs text-brand-600">{mensajeInscripcion}</span>}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between rounded-xl2 bg-white p-4 shadow-sm ring-1 ring-slate-100">
                        <p className="flex items-center gap-2 text-xs text-slate-500">
                            <Save className="h-3.5 w-3.5 text-brand-500" />
                            {lastSavedAt
                                ? `Checkpoint guardado automáticamente · ${lastSavedAt.toLocaleTimeString('es-GT')}`
                                : 'Aún no se ha guardado ningún checkpoint en esta sesión.'}
                        </p>
                        <button
                            onClick={handleManualSave}
                            className="rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800"
                        >
                            Guardar ahora
                        </button>
                    </div>

                    <ForoTimeline
                        dudas={foro.dudas}
                        duracionSegundos={detalle.resumen.duracionSegundos}
                        onSeek={(segundos) => playerRef.current?.seekTo(segundos)}
                    />
                </div>

                <div className="space-y-4">
                    <PlaylistClaseCard claseId={claseId} tituloClase={detalle.resumen.titulo} />

                    <ChapterMarkers
                        capitulos={capitulos}
                        duracionSegundos={detalle.resumen.duracionSegundos}
                        onSeek={(segundos) => playerRef.current?.seekTo(segundos)}
                    />

                    <AttachmentList materiales={materiales} />

                    {detalle.silaboUrl && (
                        <div className="rounded-xl2 bg-white p-4 shadow-sm ring-1 ring-slate-100">
                            <a
                                href={detalle.silaboUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-brand-700 hover:bg-brand-100/60"
                            >
                                <FileText className="h-4 w-4 flex-shrink-0" />
                                Sílabo del curso
                            </a>
                        </div>
                    )}

                    <div className="rounded-xl2 bg-brand-100/50 p-4 text-xs text-slate-500">
                        {esExterna ? (
                            <p>
                                Esta clase es una <strong>grabación externa</strong> publicada por {detalle.origen?.nombre}. Tus
                                apuntes, marcadores y avance se guardan en YoUSAC.
                            </p>
                        ) : (
                            <p>
                                Esta clase pertenece a la sección <strong>{detalle.resumen.codigoCurso}</strong> de{' '}
                                {detalle.escuela}.
                            </p>
                        )}
                    </div>
                </div>
            </div>

            {mostrarTalleresAcademix(detalle.origen) && <TalleresAcademix cursoCodigo={detalle.resumen.codigoCurso} />}

            <NotesEditor
                claseId={claseId}
                tituloClase={detalle.resumen.titulo}
                getCurrentTime={() => playerRef.current?.getCurrentTime() ?? 0}
                onSeek={(segundos) => playerRef.current?.seekTo(segundos)}
            />

            <ForoDudas
                claseId={claseId}
                duracionSegundos={detalle.resumen.duracionSegundos}
                dudas={foro.dudas}
                cargando={foro.cargando}
                recargar={foro.recargar}
                getCurrentTime={() => playerRef.current?.getCurrentTime() ?? 0}
                onSeek={(segundos) => playerRef.current?.seekTo(segundos)}
            />
        </AppLayout>
    );
}
