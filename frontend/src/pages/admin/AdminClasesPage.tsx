import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layers, Upload, ChevronLeft, ChevronRight, Download, FileText } from 'lucide-react';
import { AppLayout } from '../../layout/AppLayout';
import { catalogApi, ClaseResumenBody } from '../../api/catalogApi';
import { catalogAdminApi, EscuelaBody, CursoAdminBody, SemestreBody } from '../../api/catalogAdminApi';
import { authApi, UsuarioBasicoBody } from '../../api/authApi';
import { formatClock } from '../../utils/format';

type Tab = 'catalogo' | 'carga';

const CSV_PLANTILLA = `seccion_id,titulo,unidad,tema,fecha_impartida,url_video,silabo_url,duracion_segundos
12,Introducción a Grafos,Unidad 3,Recorridos BFS/DFS,2023-08-14,https://www.youtube.com/watch?v=dQw4w9WgXcQ,,3200
12,Árboles Balanceados,Unidad 4,AVL y Rojo-Negro,2023-08-21,https://www.youtube.com/watch?v=dQw4w9WgXcQ,https://miuniversidad.edu/silabo.pdf,2890
`;

export function AdminClasesPage() {
    const [tab, setTab] = useState<Tab>('catalogo');

    return (
        <AppLayout title="Catálogo de Clases">
            <h2 className="text-xl font-bold text-brand-950">Catálogo de Clases</h2>
            <p className="mt-1 text-sm text-slate-500">
                Explora todas las clases del sistema con filtros combinados, o carga grabaciones de semestres anteriores en lote
            </p>

            <div className="mt-5 flex gap-2">
                <TabButton active={tab === 'catalogo'} onClick={() => setTab('catalogo')} icon={Layers} label="Catálogo paginado" />
                <TabButton active={tab === 'carga'} onClick={() => setTab('carga')} icon={Upload} label="Carga masiva CSV" />
            </div>

            {tab === 'catalogo' && <CatalogoTab />}
            {tab === 'carga' && <CargaCsvTab />}
        </AppLayout>
    );
}

function TabButton({
    active,
    onClick,
    icon: Icon,
    label,
}: {
    active: boolean;
    onClick: () => void;
    icon: typeof Layers;
    label: string;
}) {
    return (
        <button
            onClick={onClick}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${active ? 'bg-brand-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
        >
            <Icon className="h-4 w-4" />
            {label}
        </button>
    );
}

// ============================================================
// Pestaña 1: catálogo paginado con filtros combinados
// (Semestre + Escuela + Curso + Docente), máximo 10 por página
// — el tope real de 10 lo aplica catalog-service sin importar
// lo que pida el cliente; aquí solo se refleja para el usuario.
// ============================================================

function CatalogoTab() {
    const [semestres, setSemestres] = useState<SemestreBody[]>([]);
    const [escuelas, setEscuelas] = useState<EscuelaBody[]>([]);
    const [cursos, setCursos] = useState<CursoAdminBody[]>([]);
    const [docentes, setDocentes] = useState<UsuarioBasicoBody[]>([]);

    const [semestreId, setSemestreId] = useState('');
    const [escuelaId, setEscuelaId] = useState('');
    const [cursoId, setCursoId] = useState('');
    const [catedraticoId, setCatedraticoId] = useState('');
    const [pagina, setPagina] = useState(1);

    const [clases, setClases] = useState<ClaseResumenBody[]>([]);
    const [total, setTotal] = useState(0);
    const [totalPaginas, setTotalPaginas] = useState(1);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        Promise.all([
            catalogAdminApi.listSemestres(),
            catalogAdminApi.listEscuelas(),
            catalogAdminApi.listCursos(),
            catalogAdminApi.listDocentesActivos(),
        ]).then(async ([s, e, c, d]) => {
            if (s.ok) setSemestres(s.data.items);
            if (e.ok) setEscuelas(e.data.items);
            if (c.ok) setCursos(c.data.items);
            if (d.ok && d.data.catedraticoIds.length > 0) {
                const resolved = await authApi.resolveUsuarios(d.data.catedraticoIds);
                if (resolved.ok) setDocentes(resolved.data.items);
            }
        });
    }, []);

    const cursosFiltrados = useMemo(
        () => (escuelaId ? cursos.filter((c) => c.escuelaId === escuelaId) : cursos),
        [cursos, escuelaId]
    );

    useEffect(() => {
        setPagina(1);
    }, [semestreId, escuelaId, cursoId, catedraticoId]);

    useEffect(() => {
        setLoading(true);
        catalogApi
            .listClases({ semestreId, escuelaId, cursoId, catedraticoId, pagina, limite: 10 })
            .then((res) => {
                if (res.ok) {
                    setClases(res.data.items);
                    setTotal(res.data.total);
                    setTotalPaginas(res.data.totalPaginas);
                }
                setLoading(false);
            });
    }, [semestreId, escuelaId, cursoId, catedraticoId, pagina]);

    return (
        <div className="mt-4">
            <div className="grid grid-cols-1 gap-3 rounded-xl2 bg-white p-4 shadow-sm ring-1 ring-slate-100 sm:grid-cols-2 lg:grid-cols-4">
                <select
                    value={semestreId}
                    onChange={(e) => setSemestreId(e.target.value)}
                    className="rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                >
                    <option value="">Todos los semestres</option>
                    {semestres.map((s) => (
                        <option key={s.semestreId} value={s.semestreId}>
                            {s.ciclo}° Semestre {s.anio}
                        </option>
                    ))}
                </select>

                <select
                    value={escuelaId}
                    onChange={(e) => {
                        setEscuelaId(e.target.value);
                        setCursoId('');
                    }}
                    className="rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                >
                    <option value="">Todas las escuelas</option>
                    {escuelas.map((e) => (
                        <option key={e.escuelaId} value={e.escuelaId}>
                            {e.nombre}
                        </option>
                    ))}
                </select>

                <select
                    value={cursoId}
                    onChange={(e) => setCursoId(e.target.value)}
                    className="rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                >
                    <option value="">Todos los cursos</option>
                    {cursosFiltrados.map((c) => (
                        <option key={c.cursoId} value={c.cursoId}>
                            {c.codigo} — {c.nombre}
                        </option>
                    ))}
                </select>

                <select
                    value={catedraticoId}
                    onChange={(e) => setCatedraticoId(e.target.value)}
                    className="rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                >
                    <option value="">Todos los docentes</option>
                    {docentes.map((d) => (
                        <option key={d.usuarioId} value={d.usuarioId}>
                            {d.nombre} {d.apellido}
                        </option>
                    ))}
                </select>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
                {loading && <p className="p-5 text-sm text-slate-400">Cargando clases…</p>}
                {!loading && clases.length === 0 && (
                    <p className="p-5 text-sm text-slate-400">Ninguna clase coincide con estos filtros.</p>
                )}
                {clases.length > 0 && (
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
                            <tr>
                                <th className="px-4 py-3 font-semibold">Curso</th>
                                <th className="px-4 py-3 font-semibold">Título</th>
                                <th className="px-4 py-3 font-semibold">Unidad — Tema</th>
                                <th className="px-4 py-3 font-semibold">Duración</th>
                                <th className="px-4 py-3 font-semibold" />
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {clases.map((c) => (
                                <tr key={c.claseId}>
                                    <td className="px-4 py-3">
                                        <span className="rounded-md bg-brand-950 px-2 py-0.5 text-[11px] font-bold text-white">
                                            {c.codigoCurso}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 font-medium text-brand-950">{c.titulo}</td>
                                    <td className="px-4 py-3 text-slate-500">
                                        {c.unidad || '—'} {c.tema && `— ${c.tema}`}
                                    </td>
                                    <td className="px-4 py-3 text-slate-500">{formatClock(c.duracionSegundos)}</td>
                                    <td className="px-4 py-3 text-right">
                                        <Link to={`/clase/${c.claseId}`} className="text-xs font-semibold text-brand-700 hover:underline">
                                            Ver →
                                        </Link>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {total > 0 && (
                <div className="mt-3 flex items-center justify-between text-sm">
                    <p className="text-slate-400">
                        {total} clase{total !== 1 ? 's' : ''} en total · página {pagina} de {totalPaginas}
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
        </div>
    );
}

// ============================================================
// Pestaña 2: carga masiva de clases vía CSV
// ============================================================

interface ResultadoCarga {
    success: boolean;
    message: string;
    creadas: number;
    errores: { fila: number; motivo: string }[];
}

function CargaCsvTab() {
    const [archivo, setArchivo] = useState<File | null>(null);
    const [cargando, setCargando] = useState(false);
    const [resultado, setResultado] = useState<ResultadoCarga | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    function descargarPlantilla() {
        const blob = new Blob([CSV_PLANTILLA], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'plantilla_carga_clases.csv';
        a.click();
        URL.revokeObjectURL(url);
    }

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        if (!archivo) return;

        setCargando(true);
        setResultado(null);

        const contenido = await archivo.text();
        const res = await catalogAdminApi.importarClasesCsv(contenido);
        setResultado(res.data);
        setCargando(false);

        if (res.data.success) {
            setArchivo(null);
            if (inputRef.current) inputRef.current.value = '';
        }
    }

    return (
        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-[1fr_360px]">
            <form onSubmit={handleSubmit} className="rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
                <h3 className="mb-1 text-sm font-bold text-brand-950">Cargar clases desde CSV</h3>
                <p className="mb-4 text-xs text-slate-400">
                    Ideal para registrar en lote las grabaciones de semestres anteriores. Cada fila necesita el{' '}
                    <code className="rounded bg-slate-100 px-1 py-0.5">seccion_id</code> de una sección ya existente — revísalos
                    en la pestaña "Secciones" de Catálogo Académico.
                </p>

                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl2 border-2 border-dashed border-brand-200 bg-brand-100/30 px-4 py-10 text-center hover:bg-brand-100/50">
                    <Upload className="h-8 w-8 text-brand-500" />
                    <span className="text-sm font-semibold text-brand-950">
                        {archivo ? archivo.name : 'Selecciona un archivo .csv'}
                    </span>
                    <span className="text-xs text-slate-400">o arrástralo aquí</span>
                    <input
                        ref={inputRef}
                        type="file"
                        accept=".csv,text/csv"
                        className="hidden"
                        onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                    />
                </label>

                <button
                    type="submit"
                    disabled={!archivo || cargando}
                    className="mt-4 w-full rounded-lg bg-brand-900 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-50"
                >
                    {cargando ? 'Procesando…' : 'Cargar archivo'}
                </button>

                {resultado && (
                    <div className="mt-4 rounded-lg bg-slate-50 p-4">
                        <p className={`text-sm font-bold ${resultado.creadas > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                            {resultado.message}
                        </p>
                        {resultado.errores.length > 0 && (
                            <div className="mt-2 max-h-56 overflow-y-auto rounded-md border border-red-100 bg-red-50/50">
                                <table className="w-full text-left text-xs">
                                    <thead className="text-red-400">
                                        <tr>
                                            <th className="px-2 py-1.5 font-semibold">Fila</th>
                                            <th className="px-2 py-1.5 font-semibold">Motivo</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-red-100">
                                        {resultado.errores.map((e, i) => (
                                            <tr key={i}>
                                                <td className="px-2 py-1.5 text-red-500">#{e.fila}</td>
                                                <td className="px-2 py-1.5 text-red-600">{e.motivo}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}
            </form>

            <div className="h-fit rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-brand-950">
                    <FileText className="h-4 w-4 text-brand-500" />
                    Formato esperado
                </h3>
                <p className="mb-3 text-xs text-slate-400">
                    Encabezado obligatorio, orden de columnas libre. Solo{' '}
                    <code className="rounded bg-slate-100 px-1 py-0.5">seccion_id</code>,{' '}
                    <code className="rounded bg-slate-100 px-1 py-0.5">titulo</code> y{' '}
                    <code className="rounded bg-slate-100 px-1 py-0.5">url_video</code> son obligatorias.
                </p>
                <pre className="overflow-x-auto rounded-md bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-200">
                    seccion_id,titulo,unidad,tema,
                    fecha_impartida,url_video,
                    silabo_url,duracion_segundos
                </pre>
                <button
                    onClick={descargarPlantilla}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                    <Download className="h-3.5 w-3.5" />
                    Descargar plantilla de ejemplo
                </button>

                <p className="mt-4 text-[11px] text-slate-400">
                    Cada fila se inserta invocando <code className="rounded bg-slate-100 px-1 py-0.5">sp_registrar_clase</code>{' '}
                    (nunca un INSERT directo). Las filas con errores no detienen el resto del archivo — se reportan al final.
                </p>
            </div>
        </div>
    );
}

