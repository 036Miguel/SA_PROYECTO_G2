import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, History } from 'lucide-react';
import { AppLayout } from '../layout/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useHistorialReciente } from '../hooks/useHistorialReciente';
import { catalogApi, SeccionInscritaBody } from '../api/catalogApi';
import { formatFechaRelativa } from '../utils/format';

type Tab = 'cursos' | 'historial';

const estadoBadgeClasses: Record<string, string> = {
ACTIVO: 'bg-emerald-100 text-emerald-700',
INSCRITO: 'bg-emerald-100 text-emerald-700',
PENDIENTE: 'bg-amber-100 text-amber-700',
};

export function AsignacionesPage() {
const { user, perfil } = useAuth();
const [tab, setTab] = useState<Tab>('cursos');
const { items: historial, loading: cargandoHistorial } = useHistorialReciente(20);
const nombreCompleto = perfil ? `${perfil.nombre} ${perfil.apellido}`.trim() : `Usuario #${user?.usuarioId}`;
const iniciales = perfil ? `${perfil.nombre[0] ?? ''}${perfil.apellido[0] ?? ''}`.toUpperCase() || 'US' : 'US';

const [cursos, setCursos] = useState<SeccionInscritaBody[]>([]);
const [cargandoCursos, setCargandoCursos] = useState(true);

useEffect(() => {
    catalogApi.listAsignaciones().then((res) => {
    if (res.ok) setCursos(res.data.items);
    setCargandoCursos(false);
    });
}, []);

const totalCreditos = cursos.reduce((acc, c) => acc + c.creditos, 0);

return (
    <AppLayout title="Panel de Asignaciones">
    <h2 className="text-xl font-bold text-brand-950">Panel de Asignaciones</h2>
    <p className="mt-1 text-sm text-slate-500">Cursos inscritos · {nombreCompleto}</p>

    <div className="mt-5 flex flex-col justify-between gap-4 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-950 text-lg font-bold text-white">
            {iniciales}
        </div>
        <div>
            <p className="font-bold text-brand-950">{nombreCompleto}</p>
            <p className="text-xs text-slate-500">
            {perfil?.carrera || 'Carrera no configurada'}
            {perfil?.semestreActual ? ` · ${perfil.semestreActual}° Semestre` : ''}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                {user?.roles?.[0] ?? 'Estudiante'} Activo
            </span>
            <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                {totalCreditos} créditos inscritos
            </span>
            </div>
        </div>
        </div>
        <div className="text-right">
        <p className="text-xs text-slate-400">Estado académico</p>
        <p className="text-base font-bold text-emerald-600">Matriculado ✓</p>
        </div>
    </div>

    <div className="mt-5 flex gap-2">
        <button
        onClick={() => setTab('cursos')}
        className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === 'cursos' ? 'bg-brand-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50'
        }`}
        >
        <GraduationCap className="h-4 w-4" />
        Cursos Inscritos
        </button>
        <button
        onClick={() => setTab('historial')}
        className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === 'historial' ? 'bg-brand-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50'
        }`}
        >
        <History className="h-4 w-4" />
        Historial
        </button>
    </div>

    {tab === 'cursos' && (
        <div className="mt-4 overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
        {cargandoCursos && <p className="p-5 text-sm text-slate-400">Cargando cursos…</p>}
        {!cargandoCursos && cursos.length === 0 && (
            <p className="p-5 text-sm text-slate-400">
            Aún no estás inscrito en ningún curso.{' '}
            <Link to="/catalogo" className="font-semibold text-brand-700 hover:underline">
                Explora el catálogo
            </Link>
            .
            </p>
        )}
        {cursos.length > 0 && (
            <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
                <tr>
                <th className="px-4 py-3 font-semibold">Código</th>
                <th className="px-4 py-3 font-semibold">Curso</th>
                <th className="px-4 py-3 font-semibold">Créditos</th>
                <th className="px-4 py-3 font-semibold">Sección</th>
                <th className="px-4 py-3 font-semibold">Horario</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
                {cursos.map((c) => (
                <tr key={c.seccionId}>
                    <td className="px-4 py-3">
                    <span className="rounded-md bg-brand-950 px-2 py-0.5 text-[11px] font-bold text-white">
                        {c.codigoCurso}
                    </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-brand-950">{c.nombreCurso}</td>
                    <td className="px-4 py-3 text-slate-500">{c.creditos}</td>
                    <td className="px-4 py-3 text-slate-500">{c.seccion}</td>
                    <td className="px-4 py-3 text-slate-500">{c.horario || '—'}</td>
                    <td className="px-4 py-3">
                    <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        estadoBadgeClasses[c.estadoMatricula] ?? 'bg-slate-100 text-slate-500'
                        }`}
                    >
                        {c.estadoMatricula}
                    </span>
                    </td>
                </tr>
                ))}
            </tbody>
            </table>
        )}
        </div>
    )}

    {tab === 'historial' && (
        <div className="mt-4 divide-y divide-slate-100 rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
        {cargandoHistorial && <p className="p-5 text-sm text-slate-400">Cargando historial…</p>}

        {!cargandoHistorial && historial.length === 0 && (
            <p className="p-5 text-sm text-slate-400">
            Aún no has visto ninguna clase.{' '}
            <Link to="/catalogo" className="font-semibold text-brand-700 hover:underline">
                Explora el catálogo
            </Link>
            .
            </p>
        )}

        {historial.map((item) => {
            const Icon = item.icon;
            return (
            <Link
                key={item.claseId}
                to={`/clase/${item.claseId}`}
                className="flex items-center gap-4 px-5 py-4 hover:bg-brand-100/40"
            >
                <div className={`flex h-14 w-20 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${item.gradient}`}>
                <Icon className="h-6 w-6 text-white/50" />
                </div>
                <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-brand-950">{item.titulo}</p>
                <p className="text-xs text-slate-400">
                    {item.unidadVista} — {item.temaVisto}
                </p>
                <div className="mt-1.5 h-1.5 w-48 max-w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                    className="h-full rounded-full bg-brand-500"
                    style={{ width: `${Math.min(100, item.porcentajeCompletado)}%` }}
                    />
                </div>
                </div>
                <div className="flex-shrink-0 text-right">
                <p
                    className={`text-sm font-bold ${
                    item.porcentajeCompletado >= 100 ? 'text-emerald-600' : 'text-brand-950'
                    }`}
                >
                    {Math.round(item.porcentajeCompletado)}%
                </p>
                <p className="text-xs text-slate-400">{formatFechaRelativa(item.fechaUltimaVisualizacion)}</p>
                </div>
            </Link>
            );
        })}
        </div>
    )}
    </AppLayout>
);
}
