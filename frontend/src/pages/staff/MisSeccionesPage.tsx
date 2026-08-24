import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Clock } from 'lucide-react';
import { AppLayout } from '../../layout/AppLayout';
import { catalogStaffApi, SeccionDocenteBody } from '../../api/catalogStaffApi';

export function MisSeccionesPage() {
const [secciones, setSecciones] = useState<SeccionDocenteBody[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
    catalogStaffApi.listMisSecciones().then((res) => {
    if (res.ok) setSecciones(res.data.items);
    setLoading(false);
    });
}, []);

return (
    <AppLayout title="Mis Secciones">
    <h2 className="text-xl font-bold text-brand-950">Mis Secciones</h2>
    <p className="mt-1 text-sm text-slate-500">Secciones donde eres catedrático o auxiliar</p>

    {loading && <p className="mt-4 text-sm text-slate-400">Cargando secciones…</p>}

    {!loading && secciones.length === 0 && (
        <p className="mt-6 rounded-xl2 bg-white p-6 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
        No tienes secciones asignadas todavía. Pide a un Administrador que te asigne como catedrático o
        auxiliar de una sección.
        </p>
    )}

    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {secciones.map((s) => (
        <Link
            key={s.seccionId}
            to={`/secciones/${s.seccionId}`}
            className="rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100 transition hover:shadow-md"
        >
            <div className="mb-2 flex items-center justify-between">
            <span className="rounded-md bg-brand-950 px-2 py-0.5 text-[11px] font-bold text-white">
                {s.codigoCurso}
            </span>
            <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                {s.rolStaff === 'CATEDRATICO' ? 'Catedrático' : 'Auxiliar'}
            </span>
            </div>
            <h3 className="text-sm font-bold text-brand-950">{s.nombreCurso}</h3>
            <p className="mt-1 text-xs text-slate-400">Sección {s.seccion}</p>

            <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {s.totalEstudiantes} estudiantes
            </span>
            {s.horario && (
                <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {s.horario}
                </span>
            )}
            </div>
        </Link>
        ))}
    </div>
    </AppLayout>
);
}
