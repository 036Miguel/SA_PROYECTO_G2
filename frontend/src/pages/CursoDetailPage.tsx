import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Star, Check, GraduationCap } from 'lucide-react';
import { AppLayout } from '../layout/AppLayout';
import { catalogApi, ClaseResumenBody } from '../api/catalogApi';
import { analyticsApi } from '../api/analyticsApi';
import { useHistorialReciente } from '../hooks/useHistorialReciente';
import { formatDurationShort } from '../utils/format';
import { getVisualStyle } from '../utils/visualStyle';
import { TalleresAcademix } from '../components/academix/TalleresAcademix';

interface GrupoUnidad {
    unidad: string;
    clases: ClaseResumenBody[];
}

export function CursoDetailPage() {
    const { cursoId } = useParams<{ cursoId: string }>();
    const [curso, setCurso] = useState<{
        codigoCurso: string;
        nombreCurso: string;
        escuela: string;
        creditos: number;
    } | null>(null);
    const [clases, setClases] = useState<ClaseResumenBody[]>([]);
    const [loading, setLoading] = useState(true);
    const [noEncontrado, setNoEncontrado] = useState(false);

    const { items: historial } = useHistorialReciente(100);

    const [ranking, setRanking] = useState<Map<number, { vistas: number; rating: number }>>(new Map());
    useEffect(() => {
        analyticsApi.getRanking(200).then((res) => {
            if (!res.ok) return;
            const map = new Map<number, { vistas: number; rating: number }>();
            res.data.items.forEach((r) => {
                map.set(Number(r.claseId), { vistas: Number(r.vistasTotales), rating: r.promedioValoracion });
            });
            setRanking(map);
        });
    }, []);

    useEffect(() => {
        if (!cursoId) return;
        setLoading(true);
        catalogApi.getClasesPorCurso(Number(cursoId)).then((res) => {
            if (res.ok && res.data.found) {
                setCurso({
                    codigoCurso: res.data.codigoCurso,
                    nombreCurso: res.data.nombreCurso,
                    escuela: res.data.escuela,
                    creditos: res.data.creditos,
                });
                setClases(res.data.items);
            } else {
                setNoEncontrado(true);
            }
            setLoading(false);
        });
    }, [cursoId]);

    // Agrupa las clases por el campo "unidad" (texto libre) — asi se
    // muestran las unidades del curso, no una lista plana de clases
    // sueltas. Las clases sin unidad quedan bajo "Sin unidad asignada".
    const grupos: GrupoUnidad[] = useMemo(() => {
        const mapa = new Map<string, ClaseResumenBody[]>();
        for (const c of clases) {
            const clave = c.unidad?.trim() || 'Sin unidad asignada';
            if (!mapa.has(clave)) mapa.set(clave, []);
            mapa.get(clave)!.push(c);
        }
        return Array.from(mapa.entries()).map(([unidad, clases]) => ({ unidad, clases }));
    }, [clases]);

    if (noEncontrado) {
        return (
            <AppLayout title="Curso no encontrado">
                <Link to="/catalogo" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
                    <ArrowLeft className="h-4 w-4" />
                    Volver al catálogo
                </Link>
                <p className="rounded-xl2 bg-white p-6 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
                    Este curso no existe o fue eliminado.
                </p>
            </AppLayout>
        );
    }

    return (
        <AppLayout title={curso?.nombreCurso ?? 'Curso'}>
            <Link to="/catalogo" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
                <ArrowLeft className="h-4 w-4" />
                Volver al catálogo
            </Link>

            {loading && <p className="text-sm text-slate-400">Cargando curso…</p>}

            {!loading && curso && (
                <>
                    <div className="rounded-xl2 bg-gradient-to-br from-brand-800 to-brand-950 p-6 text-white">
                        <span className="rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-bold">{curso.codigoCurso}</span>
                        <h2 className="mt-2 text-xl font-extrabold">{curso.nombreCurso}</h2>
                        <div className="mt-2 flex items-center gap-4 text-sm text-brand-100/80">
                            <span>{curso.escuela}</span>
                            <span className="flex items-center gap-1">
                                <GraduationCap className="h-4 w-4" />
                                {curso.creditos} créditos
                            </span>
                            <span>{clases.length} clase{clases.length !== 1 ? 's' : ''} en {grupos.length} unidad{grupos.length !== 1 ? 'es' : ''}</span>
                        </div>
                    </div>

                    <TalleresAcademix cursoCodigo={curso.codigoCurso} />

                    {grupos.length === 0 && (
                        <p className="mt-6 rounded-xl2 bg-white p-6 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
                            Este curso todavía no tiene clases grabadas.
                        </p>
                    )}

                    <div className="mt-6 space-y-8">
                        {grupos.map((grupo) => (
                            <section key={grupo.unidad}>
                                <h3 className="mb-3 text-base font-bold text-brand-950">{grupo.unidad}</h3>
                                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                    {grupo.clases.map((clase) => {
                                        const { icon: Icon, gradient } = getVisualStyle(clase.claseId);
                                        const progresoReal = historial.find((h) => h.claseId === Number(clase.claseId));
                                        const metricas = ranking.get(Number(clase.claseId));
                                        const visto = (progresoReal?.porcentajeCompletado ?? 0) >= 95;

                                        return (
                                            <Link
                                                key={clase.claseId}
                                                to={`/clase/${clase.claseId}`}
                                                className="overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100 transition hover:shadow-md"
                                            >
                                                <div className={`relative flex h-32 items-center justify-center bg-gradient-to-br ${gradient}`}>
                                                    <Icon className="h-9 w-9 text-white/40" aria-hidden="true" />
                                                    <span className="absolute right-2 top-2 rounded-md bg-black/50 px-2 py-0.5 text-[11px] font-medium text-white">
                                                        {formatDurationShort(clase.duracionSegundos)}
                                                    </span>
                                                    {visto ? (
                                                        <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-md bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-white">
                                                            <Check className="h-3 w-3" /> Visto
                                                        </span>
                                                    ) : progresoReal ? (
                                                        <span className="absolute bottom-2 right-2 rounded-md bg-brand-300 px-2 py-0.5 text-[11px] font-bold text-brand-950">
                                                            {Math.round(progresoReal.porcentajeCompletado)}%
                                                        </span>
                                                    ) : null}
                                                </div>

                                                <div className="p-4">
                                                    <h4 className="line-clamp-1 text-sm font-bold text-brand-950">{clase.titulo}</h4>
                                                    {clase.tema && <p className="mt-0.5 text-xs text-slate-500">{clase.tema}</p>}

                                                    {metricas && (
                                                        <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                                                            <span className="flex items-center gap-1 font-semibold text-amber-500">
                                                                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                                                                {metricas.rating.toFixed(1)}
                                                            </span>
                                                            <span>{metricas.vistas.toLocaleString('es-GT')} vistas</span>
                                                        </div>
                                                    )}

                                                    {clase.tags.length > 0 && (
                                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                                            {clase.tags.map((tag) => (
                                                                <span key={tag} className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-medium text-brand-700">
                                                                    {tag}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {progresoReal && (
                                                        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                                            <div
                                                                className="h-full rounded-full bg-brand-500"
                                                                style={{ width: `${Math.min(100, progresoReal.porcentajeCompletado)}%` }}
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            </Link>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}
                    </div>
                </>
            )}
        </AppLayout>
    );
}
