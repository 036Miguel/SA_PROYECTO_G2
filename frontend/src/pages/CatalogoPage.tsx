import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ChevronLeft, ChevronRight, GraduationCap, Layers } from 'lucide-react';
import { AppLayout } from '../layout/AppLayout';
import { catalogApi, CursoCatalogoBody } from '../api/catalogApi';
import { getVisualStyle } from '../utils/visualStyle';
import { ResultadosClases } from '../components/ResultadosClases';

export function CatalogoPage() {
    const [busquedaInput, setBusquedaInput] = useState('');
    const [busqueda, setBusqueda] = useState('');
    const [pagina, setPagina] = useState(1);

    const [cursos, setCursos] = useState<CursoCatalogoBody[]>([]);
    const [total, setTotal] = useState(0);
    const [totalPaginas, setTotalPaginas] = useState(1);
    const [loading, setLoading] = useState(true);

    // Debounce simple: espera 400ms de inactividad antes de buscar en el backend.
    useEffect(() => {
        const t = setTimeout(() => setBusqueda(busquedaInput), 400);
        return () => clearTimeout(t);
    }, [busquedaInput]);

    // Cualquier cambio de busqueda regresa a la pagina 1 — si no, se
    // podria quedar "atascado" en una pagina que ya no existe tras
    // aplicar un filtro mas estrecho.
    useEffect(() => {
        setPagina(1);
    }, [busqueda]);

    useEffect(() => {
        setLoading(true);
        catalogApi.listCursosCatalogo({ busqueda, pagina }).then((res) => {
            if (res.ok) {
                setCursos(res.data.items);
                setTotal(res.data.total);
                setTotalPaginas(res.data.totalPaginas);
            }
            setLoading(false);
        });
    }, [busqueda, pagina]);

    return (
        <AppLayout title="Catálogo de Cursos">
            <h2 className="text-xl font-bold text-brand-950">Catálogo de Cursos</h2>
            <p className="mt-1 text-sm text-slate-500">
                Explora todos los cursos disponibles — entra a uno para ver sus clases grabadas por unidad
            </p>

            <div className="mt-5 rounded-xl2 bg-white p-4 shadow-sm ring-1 ring-slate-100">
                <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                        value={busquedaInput}
                        onChange={(e) => setBusquedaInput(e.target.value)}
                        placeholder="Buscar por nombre o código de curso..."
                        className="w-full rounded-lg border border-brand-100 bg-brand-100/40 py-2 pl-9 pr-3 text-sm text-brand-950 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                    />
                </div>
            </div>

            {loading && <p className="mt-4 text-sm text-slate-400">Cargando cursos…</p>}
            {!loading && <p className="mb-3 mt-4 text-sm text-slate-400">{total} curso{total !== 1 ? 's' : ''}</p>}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {cursos.map((curso) => {
                    const { icon: Icon, gradient } = getVisualStyle(curso.cursoId);
                    return (
                        <Link
                            key={curso.cursoId}
                            to={`/catalogo/curso/${curso.cursoId}`}
                            className="overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100 transition hover:shadow-md"
                        >
                            <div className={`relative flex h-28 items-center justify-center bg-gradient-to-br ${gradient}`}>
                                <Icon className="h-10 w-10 text-white/40" aria-hidden="true" />
                                <span className="absolute left-2 top-2 rounded-md bg-black/50 px-2 py-0.5 text-[11px] font-bold text-white">
                                    {curso.codigo}
                                </span>
                            </div>

                            <div className="p-4">
                                <h3 className="line-clamp-2 text-sm font-bold text-brand-950">{curso.nombre}</h3>
                                <p className="mt-0.5 text-xs text-slate-500">{curso.escuela}</p>

                                <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                                    <span className="flex items-center gap-1">
                                        <GraduationCap className="h-3.5 w-3.5" />
                                        {curso.creditos} créditos
                                    </span>
                                    <span className="flex items-center gap-1">
                                        <Layers className="h-3.5 w-3.5" />
                                        {curso.totalClases} clase{curso.totalClases !== 1 ? 's' : ''}
                                    </span>
                                </div>
                            </div>
                        </Link>
                    );
                })}
            </div>

            {!loading && cursos.length === 0 && (
                <p className="mt-6 rounded-xl2 bg-white p-6 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
                    No se encontraron cursos para "{busqueda}".
                </p>
            )}

            {total > 0 && (
                <div className="mt-5 flex items-center justify-between text-sm">
                    <p className="text-slate-400">
                        Página {pagina} de {totalPaginas}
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
                            onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                            disabled={pagina >= totalPaginas}
                            className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Siguiente
                            <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
            )}

            {busqueda.trim().length >= 2 ? (
                <ResultadosClases busqueda={busqueda.trim()} />
            ) : (
                <ResultadosClases busqueda="" fuente="externa" />
            )}
        </AppLayout>
    );
}
