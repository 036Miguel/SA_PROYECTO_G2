import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, PlayCircle } from 'lucide-react';
import { BusquedaUnificadaResponseBody, catalogApi } from '../api/catalogApi';
import { formatClock } from '../utils/format';
import { OrigenBadge } from './OrigenBadge';

interface ResultadosClasesProps {
    busqueda: string;
    /** 'externa': solo grabaciones de grupos aliados (catalogo sin texto de busqueda). */
    fuente?: 'externa';
}

/**
 * Resultados de CLASES del buscador unificado: grabaciones locales (Facultad)
 * y del grupo federado, cada una con su etiqueta de origen. Se muestra solo
 * cuando hay un texto de busqueda.
 */
export function ResultadosClases({ busqueda, fuente }: ResultadosClasesProps) {
    const [pagina, setPagina] = useState(1);
    const [data, setData] = useState<BusquedaUnificadaResponseBody | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setPagina(1);
    }, [busqueda]);

    useEffect(() => {
        let cancelado = false;
        setLoading(true);
        catalogApi.buscarUnificado({ busqueda, pagina, fuente }).then((res) => {
            if (cancelado) return;
            setData(res.ok ? res.data : null);
            setLoading(false);
        });
        return () => {
            cancelado = true;
        };
    }, [busqueda, pagina, fuente]);

    const externaCaida = data && !data.fuentes.externa.disponible;

    return (
        <section className="mt-8">
            <h3 className="text-lg font-bold text-brand-950">
                {fuente === 'externa' ? 'Grabaciones de grupos aliados' : `Clases que coinciden con "${busqueda}"`}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
                {fuente === 'externa'
                    ? 'Clases publicadas por otros grupos (federación). Se reproducen aquí y tus notas se guardan en YoUSAC.'
                    : 'Incluye grabaciones de la Facultad y de grupos aliados (federación). Cada resultado indica su origen.'}
            </p>

            {loading && <p className="mt-3 text-sm text-slate-400">Buscando clases…</p>}

            {fuente !== 'externa' && externaCaida && !loading && (
                <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-100">
                    El catálogo del grupo aliado no está disponible ahora; se muestran solo las clases locales.
                </p>
            )}

            {fuente === 'externa' && externaCaida && !loading && (
                <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-100">
                    El catálogo del grupo aliado no está disponible o no está configurado en este entorno.
                </p>
            )}

            {data && !loading && data.items.length === 0 && !externaCaida && (
                <p className="mt-3 rounded-xl2 bg-white p-5 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
                    No se encontraron clases.
                </p>
            )}

            <ul className="mt-3 space-y-2">
                {data?.items.map((c) => (
                    <li key={`${c.origen.tipo}-${c.claseId}`}>
                        <Link
                            to={`/clase/${c.claseId}`}
                            className="flex items-start gap-3 rounded-xl2 bg-white p-4 shadow-sm ring-1 ring-slate-100 transition hover:shadow-md"
                        >
                            <PlayCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand-500" aria-hidden="true" />
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <OrigenBadge origen={c.origen} />
                                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                                        {c.codigoCurso} · {c.nombreCurso}
                                    </span>
                                </div>
                                <p className="mt-1 text-sm font-bold text-brand-950">{c.titulo}</p>
                                <p className="line-clamp-1 text-xs text-slate-500">
                                    {c.unidad} — {c.tema}
                                </p>
                            </div>
                            <span className="flex-shrink-0 text-xs text-slate-400">{formatClock(c.duracionSegundos)}</span>
                        </Link>
                    </li>
                ))}
            </ul>

            {data && data.totalPaginas > 1 && (
                <div className="mt-4 flex items-center justify-between text-sm">
                    <p className="text-slate-400">
                        Página {pagina} de {data.totalPaginas}
                    </p>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setPagina((p) => Math.max(1, p - 1))}
                            disabled={pagina <= 1}
                            className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <ChevronLeft className="h-3.5 w-3.5" />
                            Anterior
                        </button>
                        <button
                            onClick={() => setPagina((p) => Math.min(data.totalPaginas, p + 1))}
                            disabled={pagina >= data.totalPaginas}
                            className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Siguiente
                            <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
            )}
        </section>
    );
}
