import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Flame } from 'lucide-react';
import { AppLayout } from '../layout/AppLayout';
import { useCatalogo } from '../hooks/useCatalogo';
import { analyticsApi } from '../api/analyticsApi';

interface RankingRow {
claseId: number;
titulo: string;
vistas: number;
}

interface RecomendacionRow {
claseId: number;
titulo: string;
score: number;
}

interface SemanaRow {
etiqueta: string;
totalVistas: number;
}

interface TendenciaClaseRow {
claseId: number;
titulo: string;
score: number;
vistas: number;
}

export function AnaliticaPage() {
const { items: catalogo } = useCatalogo(undefined, 100);

const [ranking, setRanking] = useState<RankingRow[]>([]);
const [recomendaciones, setRecomendaciones] = useState<RecomendacionRow[]>([]);
const [vistasPorSemana, setVistasPorSemana] = useState<SemanaRow[]>([]);
const [tendenciasClases, setTendenciasClases] = useState<TendenciaClaseRow[]>([]);
const [cargando, setCargando] = useState(true);

useEffect(() => {
    if (catalogo.length === 0) return;

    const catalogById = new Map(catalogo.map((c) => [c.claseId, c]));

    Promise.all([
    analyticsApi.getRanking(5),
    analyticsApi.getRecomendaciones(3),
    analyticsApi.getVistasPorSemana(8),
    analyticsApi.getTendenciasClases(5),
    ]).then(([rankingRes, recRes, vistasRes, tendClasesRes]) => {
    if (rankingRes.ok) {
        setRanking(
        rankingRes.data.items
            .map((r) => {
            const clase = catalogById.get(Number(r.claseId));
            return clase ? { claseId: clase.claseId, titulo: clase.titulo, vistas: Number(r.vistasTotales) } : null;
            })
            .filter((x): x is RankingRow => x !== null)
        );
    }

    if (recRes.ok) {
        setRecomendaciones(
        recRes.data.items
            .map((r) => {
            const clase = catalogById.get(Number(r.claseId));
            return clase ? { claseId: clase.claseId, titulo: clase.titulo, score: r.score } : null;
            })
            .filter((x): x is RecomendacionRow => x !== null)
        );
    }

    if (vistasRes.ok) {
        setVistasPorSemana(
        vistasRes.data.items.map((v) => ({
            etiqueta: `Sem. ${v.semana}`,
            totalVistas: Number(v.totalVistas),
        }))
        );
    }

    if (tendClasesRes.ok) {
        setTendenciasClases(
        tendClasesRes.data.items
            .map((t) => {
            const clase = catalogById.get(Number(t.claseId));
            return clase
                ? { claseId: clase.claseId, titulo: clase.titulo, score: t.score, vistas: Number(t.vistasSemanaActual) }
                : null;
            })
            .filter((x): x is TendenciaClaseRow => x !== null)
        );
    }

    setCargando(false);
    });
}, [catalogo]);

const maxVistasRanking = Math.max(...ranking.map((r) => r.vistas), 1);
const maxVistasSemana = Math.max(...vistasPorSemana.map((v) => v.totalVistas), 1);

return (
    <AppLayout title="Analítica Académica">
    <h2 className="text-xl font-bold text-brand-950">Analítica Académica</h2>
    <p className="mt-1 text-sm text-slate-500">Tendencias, estadísticas de visualización y recomendaciones</p>

    {cargando && <p className="mt-4 text-sm text-slate-400">Cargando analítica…</p>}

    <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h3 className="text-sm font-bold text-brand-950">Vistas por semana</h3>
        <p className="mb-4 text-xs text-slate-400">
            Suma de visualizaciones de todas las clases, últimas {vistasPorSemana.length} semanas
        </p>

        {!cargando && vistasPorSemana.every((v) => v.totalVistas === 0) && (
            <p className="text-sm text-slate-400">
            Todavía no hay visualizaciones registradas esta temporada. Reproduce alguna clase desde el
            catálogo para empezar a alimentar esta gráfica.
            </p>
        )}

        <div className="flex h-40 items-end justify-between gap-2">
            {vistasPorSemana.map((v) => (
            <div key={v.etiqueta} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-500">{v.totalVistas}</span>
                <div className="flex w-full flex-1 items-end">
                <div
                    className="w-full rounded-t-md bg-brand-500"
                    style={{ height: `${(v.totalVistas / maxVistasSemana) * 100}%` }}
                />
                </div>
                <span className="text-xs text-slate-400">{v.etiqueta}</span>
            </div>
            ))}
        </div>
        </div>

        <div className="rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h3 className="text-sm font-bold text-brand-950">Clases más vistas</h3>
        <p className="mb-4 text-xs text-slate-400">Ranking por visualizaciones (cacheado en Redis)</p>

        {!cargando && ranking.length === 0 && (
            <p className="text-sm text-slate-400">Todavía no hay visualizaciones registradas.</p>
        )}

        <ul className="space-y-3">
            {ranking.map((r, i) => (
            <li key={r.claseId}>
                <Link to={`/clase/${r.claseId}`} className="flex items-center gap-3 hover:opacity-80">
                <span className="w-6 flex-shrink-0 text-sm font-bold text-slate-300">#{i + 1}</span>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-brand-950">{r.titulo}</p>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                        className="h-full rounded-full bg-brand-500"
                        style={{ width: `${(r.vistas / maxVistasRanking) * 100}%` }}
                    />
                    </div>
                </div>
                <span className="flex-shrink-0 text-sm font-semibold text-slate-500">
                    {r.vistas.toLocaleString('es-GT')}
                </span>
                </Link>
            </li>
            ))}
        </ul>
        </div>
    </div>

    <div className="mt-5 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h3 className="flex items-center gap-2 text-sm font-bold text-brand-950">
        <Sparkles className="h-4 w-4 text-brand-500" />
        Recomendaciones para ti
        </h3>
        <p className="mb-4 text-xs text-slate-400">
        Basado en tu historial (excluye clases que ya viste — playback-service + analytics-service via gRPC)
        </p>

        {!cargando && recomendaciones.length === 0 && (
        <p className="text-sm text-slate-400">Aún no hay suficientes datos para generar recomendaciones.</p>
        )}

        <div className="flex flex-wrap gap-3">
        {recomendaciones.map((r) => (
            <Link
            key={r.claseId}
            to={`/clase/${r.claseId}`}
            className="flex items-center gap-3 rounded-xl2 bg-brand-100/60 p-3 pr-6 hover:bg-brand-100"
            >
            <div className="flex h-12 w-16 items-center justify-center rounded-lg bg-gradient-to-br from-teal-900 to-slate-950 text-white/60">
                <Sparkles className="h-5 w-5" />
            </div>
            <div>
                <p className="text-sm font-bold text-brand-950">{r.titulo}</p>
                <p className="text-xs font-semibold text-brand-700">{r.score.toFixed(0)}% relevancia</p>
            </div>
            </Link>
        ))}
        </div>
    </div>

    <div className="mb-6 mt-5 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h3 className="flex items-center gap-2 text-sm font-bold text-brand-950">
        <Flame className="h-4 w-4 text-orange-500" />
        Clases en tendencia esta semana
        </h3>
        <p className="mb-3 mt-1 text-xs text-slate-400">
        Clases con un salto de visualizaciones esta semana respecto a su histórico
        </p>

        {!cargando && tendenciasClases.length === 0 && (
        <p className="text-sm text-slate-400">
            Ninguna clase tuvo visualizaciones nuevas esta semana todavía.
        </p>
        )}

        <div className="space-y-3">
        {tendenciasClases.map((t) => (
            <Link
            key={t.claseId}
            to={`/clase/${t.claseId}`}
            className="flex items-center justify-between rounded-lg px-2 py-2 hover:bg-brand-100/40"
            >
            <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-900 text-xs font-bold text-white">
                <Flame className="h-3.5 w-3.5" />
                </span>
                <div>
                <p className="text-sm font-semibold text-brand-950">{t.titulo}</p>
                <p className="text-xs text-slate-400">{t.vistas} vistas esta semana</p>
                </div>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-600">
                {Math.round(t.score * 100)}%
            </span>
            </Link>
        ))}
        </div>
    </div>
    </AppLayout>
);
}
