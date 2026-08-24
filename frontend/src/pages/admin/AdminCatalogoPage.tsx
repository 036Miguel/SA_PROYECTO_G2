import { FormEvent, useEffect, useState } from 'react';
import { School, BookOpen, Layers, CalendarRange } from 'lucide-react';
import { AppLayout } from '../../layout/AppLayout';
import { catalogAdminApi, CursoAdminBody, EscuelaBody, SemestreBody, SeccionAdminBody } from '../../api/catalogAdminApi';
import { authApi, UsuarioBasicoBody } from '../../api/authApi';
import { UserPicker, PickableUser } from '../../components/admin/UserPicker';

type Tab = 'escuelas' | 'cursos' | 'semestres' | 'secciones';

export function AdminCatalogoPage() {
    const [tab, setTab] = useState<Tab>('escuelas');

    const [escuelas, setEscuelas] = useState<EscuelaBody[]>([]);
    const [cursos, setCursos] = useState<CursoAdminBody[]>([]);
    const [semestres, setSemestres] = useState<SemestreBody[]>([]);
    const [secciones, setSecciones] = useState<SeccionAdminBody[]>([]);

    async function cargarTodo() {
        const [e, c, s, sec] = await Promise.all([
            catalogAdminApi.listEscuelas(),
            catalogAdminApi.listCursos(),
            catalogAdminApi.listSemestres(),
            catalogAdminApi.listSecciones(),
        ]);
        if (e.ok) setEscuelas(e.data.items);
        if (c.ok) setCursos(c.data.items);
        if (s.ok) setSemestres(s.data.items);
        if (sec.ok) setSecciones(sec.data.items);
    }

    useEffect(() => {
        cargarTodo();
    }, []);

    return (
        <AppLayout title="Catálogo Académico">
            <h2 className="text-xl font-bold text-brand-950">Catálogo Académico</h2>
            <p className="mt-1 text-sm text-slate-500">Escuelas, cursos, semestres y secciones del sistema</p>

            <div className="mt-5 flex flex-wrap gap-2">
                <TabButton active={tab === 'escuelas'} onClick={() => setTab('escuelas')} icon={School} label="Escuelas" />
                <TabButton active={tab === 'cursos'} onClick={() => setTab('cursos')} icon={BookOpen} label="Cursos" />
                <TabButton active={tab === 'semestres'} onClick={() => setTab('semestres')} icon={CalendarRange} label="Semestres" />
                <TabButton active={tab === 'secciones'} onClick={() => setTab('secciones')} icon={Layers} label="Secciones" />
            </div>

            {tab === 'escuelas' && <EscuelasTab escuelas={escuelas} onCreated={cargarTodo} />}
            {tab === 'cursos' && <CursosTab cursos={cursos} escuelas={escuelas} onCreated={cargarTodo} />}
            {tab === 'semestres' && <SemestresTab semestres={semestres} onCreated={cargarTodo} />}
            {tab === 'secciones' && (
                <SeccionesTab cursos={cursos} semestres={semestres} secciones={secciones} onCreated={cargarTodo} />
            )}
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
    icon: typeof School;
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

function EscuelasTab({ escuelas, onCreated }: { escuelas: EscuelaBody[]; onCreated: () => void }) {
    const [nombre, setNombre] = useState('');
    const [mensaje, setMensaje] = useState<string | null>(null);

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        const res = await catalogAdminApi.createEscuela(nombre);
        setMensaje(res.data.message);
        if (res.data.success) {
            setNombre('');
            onCreated();
        }
    }

    return (
        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
            <div className="overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
                        <tr>
                            <th className="px-4 py-3 font-semibold">ID</th>
                            <th className="px-4 py-3 font-semibold">Nombre</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {escuelas.map((e) => (
                            <tr key={e.escuelaId}>
                                <td className="px-4 py-3 text-slate-400">#{e.escuelaId}</td>
                                <td className="px-4 py-3 font-medium text-brand-950">{e.nombre}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <form onSubmit={handleSubmit} className="h-fit rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
                <h3 className="mb-3 text-sm font-bold text-brand-950">Nueva Escuela</h3>
                <input
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Nombre de la escuela"
                    required
                    className="mb-3 w-full rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
                <button type="submit" className="w-full rounded-lg bg-brand-900 py-2 text-sm font-bold text-white hover:bg-brand-800">
                    Crear
                </button>
                {mensaje && <p className="mt-2 text-xs text-brand-600">{mensaje}</p>}
            </form>
        </div>
    );
}

function CursosTab({
    cursos,
    escuelas,
    onCreated,
}: {
    cursos: CursoAdminBody[];
    escuelas: EscuelaBody[];
    onCreated: () => void;
}) {
    const [nombre, setNombre] = useState('');
    const [codigo, setCodigo] = useState('');
    const [creditos, setCreditos] = useState(3);
    const [escuelaId, setEscuelaId] = useState('');
    const [mensaje, setMensaje] = useState<string | null>(null);

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        const res = await catalogAdminApi.createCurso({ nombre, codigo, creditos, escuelaId });
        setMensaje(res.data.message);
        if (res.data.success) {
            setNombre('');
            setCodigo('');
            onCreated();
        }
    }

    return (
        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
            <div className="overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
                        <tr>
                            <th className="px-4 py-3 font-semibold">Código</th>
                            <th className="px-4 py-3 font-semibold">Nombre</th>
                            <th className="px-4 py-3 font-semibold">Créditos</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {cursos.map((c) => (
                            <tr key={c.cursoId}>
                                <td className="px-4 py-3">
                                    <span className="rounded-md bg-brand-950 px-2 py-0.5 text-[11px] font-bold text-white">{c.codigo}</span>
                                </td>
                                <td className="px-4 py-3 font-medium text-brand-950">{c.nombre}</td>
                                <td className="px-4 py-3 text-slate-500">{c.creditos}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <form onSubmit={handleSubmit} className="h-fit space-y-3 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
                <h3 className="text-sm font-bold text-brand-950">Nuevo Curso</h3>
                <input
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Nombre del curso"
                    required
                    className="w-full rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
                <input
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                    placeholder="Código (ej. MADISC)"
                    required
                    className="w-full rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
                <input
                    type="number"
                    min={1}
                    max={10}
                    value={creditos}
                    onChange={(e) => setCreditos(Number(e.target.value))}
                    placeholder="Créditos"
                    className="w-full rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
                <select
                    value={escuelaId}
                    onChange={(e) => setEscuelaId(e.target.value)}
                    required
                    className="w-full rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                >
                    <option value="">Selecciona escuela…</option>
                    {escuelas.map((e) => (
                        <option key={e.escuelaId} value={e.escuelaId}>
                            {e.nombre}
                        </option>
                    ))}
                </select>
                <button type="submit" className="w-full rounded-lg bg-brand-900 py-2 text-sm font-bold text-white hover:bg-brand-800">
                    Crear
                </button>
                {mensaje && <p className="text-xs text-brand-600">{mensaje}</p>}
            </form>
        </div>
    );
}

function SemestresTab({ semestres, onCreated }: { semestres: SemestreBody[]; onCreated: () => void }) {
    const [anio, setAnio] = useState(new Date().getFullYear());
    const [ciclo, setCiclo] = useState('1');
    const [mensaje, setMensaje] = useState<string | null>(null);

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        const res = await catalogAdminApi.createSemestre(anio, ciclo);
        setMensaje(res.data.message);
        if (res.data.success) onCreated();
    }

    return (
        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
            <div className="overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
                        <tr>
                            <th className="px-4 py-3 font-semibold">ID</th>
                            <th className="px-4 py-3 font-semibold">Año</th>
                            <th className="px-4 py-3 font-semibold">Ciclo</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {semestres.map((s) => (
                            <tr key={s.semestreId}>
                                <td className="px-4 py-3 text-slate-400">#{s.semestreId}</td>
                                <td className="px-4 py-3 font-medium text-brand-950">{s.anio}</td>
                                <td className="px-4 py-3 text-slate-500">{s.ciclo}° ciclo</td>
                            </tr>
                        ))}
                        {semestres.length === 0 && (
                            <tr>
                                <td colSpan={3} className="px-4 py-5 text-center text-sm text-slate-400">
                                    Sin semestres registrados.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <form onSubmit={handleSubmit} className="h-fit space-y-3 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
                <h3 className="text-sm font-bold text-brand-950">Nuevo Semestre</h3>
                <input
                    type="number"
                    value={anio}
                    onChange={(e) => setAnio(Number(e.target.value))}
                    placeholder="Año"
                    required
                    className="w-full rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                />
                <select
                    value={ciclo}
                    onChange={(e) => setCiclo(e.target.value)}
                    className="w-full rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                >
                    <option value="1">1er Semestre</option>
                    <option value="2">2do Semestre</option>
                </select>
                <button type="submit" className="w-full rounded-lg bg-brand-900 py-2 text-sm font-bold text-white hover:bg-brand-800">
                    Crear
                </button>
                {mensaje && <p className="text-xs text-brand-600">{mensaje}</p>}
            </form>
        </div>
    );
}

function SeccionesTab({
    cursos,
    semestres,
    secciones,
    onCreated,
}: {
    cursos: CursoAdminBody[];
    semestres: SemestreBody[];
    secciones: SeccionAdminBody[];
    onCreated: () => void;
}) {
    const [cursoId, setCursoId] = useState('');
    const [semestreId, setSemestreId] = useState('');
    const [seccion, setSeccion] = useState('A');
    const [horario, setHorario] = useState('');
    const [catedratico, setCatedratico] = useState<PickableUser | null>(null);
    const [mensaje, setMensaje] = useState<string | null>(null);

    const [seccionIdAuxiliar, setSeccionIdAuxiliar] = useState('');
    const [auxiliar, setAuxiliar] = useState<PickableUser | null>(null);
    const [mensajeAuxiliar, setMensajeAuxiliar] = useState<string | null>(null);

    const [nombresCatedraticos, setNombresCatedraticos] = useState<Map<string, UsuarioBasicoBody>>(new Map());

    useEffect(() => {
        const ids = [...new Set(secciones.map((s) => s.catedraticoIdRef))];
        if (ids.length === 0) return;
        authApi.resolveUsuarios(ids).then((res) => {
            if (res.ok) {
                setNombresCatedraticos(new Map(res.data.items.map((u) => [u.usuarioId, u])));
            }
        });
    }, [secciones]);

    async function handleCrearSeccion(e: FormEvent) {
        e.preventDefault();
        if (!catedratico) {
            setMensaje('Selecciona un catedrático de la lista.');
            return;
        }
        const res = await catalogAdminApi.createSeccion({
            cursoId,
            semestreId,
            catedraticoIdRef: catedratico.usuarioId,
            seccion,
            horario,
        });
        setMensaje(res.data.success ? `Sección creada (ID ${res.data.seccionId}).` : res.data.message);
        if (res.data.success) onCreated();
    }

    async function handleAsignarAuxiliar(e: FormEvent) {
        e.preventDefault();
        if (!auxiliar) {
            setMensajeAuxiliar('Selecciona un usuario de la lista.');
            return;
        }
        const res = await catalogAdminApi.assignAuxiliar(seccionIdAuxiliar, auxiliar.usuarioId);
        setMensajeAuxiliar(res.data.message);
    }

    return (
        <div className="mt-4 space-y-5">
            <div className="overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
                        <tr>
                            <th className="px-4 py-3 font-semibold">ID</th>
                            <th className="px-4 py-3 font-semibold">Curso</th>
                            <th className="px-4 py-3 font-semibold">Sección</th>
                            <th className="px-4 py-3 font-semibold">Semestre</th>
                            <th className="px-4 py-3 font-semibold">Catedrático</th>
                            <th className="px-4 py-3 font-semibold">Horario</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {secciones.map((s) => {
                            const catedraticoResuelto = nombresCatedraticos.get(s.catedraticoIdRef);
                            return (
                                <tr key={s.seccionId}>
                                    <td className="px-4 py-3 text-slate-400">#{s.seccionId}</td>
                                    <td className="px-4 py-3">
                                        <span className="rounded-md bg-brand-950 px-2 py-0.5 text-[11px] font-bold text-white">
                                            {s.codigoCurso}
                                        </span>
                                        <span className="ml-2 font-medium text-brand-950">{s.nombreCurso}</span>
                                    </td>
                                    <td className="px-4 py-3 text-slate-500">{s.seccion}</td>
                                    <td className="px-4 py-3 text-slate-500">
                                        {s.ciclo}° Sem. {s.anio}
                                    </td>
                                    <td className="px-4 py-3 text-slate-500">
                                        {catedraticoResuelto ? `${catedraticoResuelto.nombre} ${catedraticoResuelto.apellido}` : `Usuario #${s.catedraticoIdRef}`}
                                    </td>
                                    <td className="px-4 py-3 text-slate-500">{s.horario || '—'}</td>
                                </tr>
                            );
                        })}
                        {secciones.length === 0 && (
                            <tr>
                                <td colSpan={6} className="px-4 py-5 text-center text-sm text-slate-400">
                                    Sin secciones registradas.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <form onSubmit={handleCrearSeccion} className="h-fit space-y-3 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
                    <h3 className="text-sm font-bold text-brand-950">Nueva Sección</h3>

                    <select
                        value={cursoId}
                        onChange={(e) => setCursoId(e.target.value)}
                        required
                        className="w-full rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                    >
                        <option value="">Selecciona curso…</option>
                        {cursos.map((c) => (
                            <option key={c.cursoId} value={c.cursoId}>
                                {c.codigo} — {c.nombre}
                            </option>
                        ))}
                    </select>

                    <select
                        value={semestreId}
                        onChange={(e) => setSemestreId(e.target.value)}
                        required
                        className="w-full rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                    >
                        <option value="">Selecciona semestre…</option>
                        {semestres.map((s) => (
                            <option key={s.semestreId} value={s.semestreId}>
                                {s.ciclo}° Semestre {s.anio}
                            </option>
                        ))}
                    </select>

                    <div className="grid grid-cols-2 gap-3">
                        <input
                            value={seccion}
                            onChange={(e) => setSeccion(e.target.value.toUpperCase())}
                            placeholder="Sección (A, B...)"
                            maxLength={2}
                            className="rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                        />
                        <input
                            value={horario}
                            onChange={(e) => setHorario(e.target.value)}
                            placeholder="Horario (ej. Lun 07:00)"
                            className="rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-500">Catedrático titular</label>
                        <UserPicker onSelect={setCatedratico} placeholder="Buscar catedrático..." />
                    </div>

                    <button type="submit" className="w-full rounded-lg bg-brand-900 py-2 text-sm font-bold text-white hover:bg-brand-800">
                        Crear sección
                    </button>
                    {mensaje && <p className="text-xs text-brand-600">{mensaje}</p>}
                </form>

                <form onSubmit={handleAsignarAuxiliar} className="h-fit space-y-3 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
                    <h3 className="text-sm font-bold text-brand-950">Asignar Auxiliar a una Sección</h3>
                    <select
                        value={seccionIdAuxiliar}
                        onChange={(e) => setSeccionIdAuxiliar(e.target.value)}
                        required
                        className="w-full rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                    >
                        <option value="">Selecciona sección…</option>
                        {secciones.map((s) => (
                            <option key={s.seccionId} value={s.seccionId}>
                                #{s.seccionId} — {s.codigoCurso} sección {s.seccion} ({s.ciclo}° Sem. {s.anio})
                            </option>
                        ))}
                    </select>
                    <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-500">Auxiliar</label>
                        <UserPicker onSelect={setAuxiliar} placeholder="Buscar usuario..." />
                    </div>
                    <button type="submit" className="w-full rounded-lg bg-brand-900 py-2 text-sm font-bold text-white hover:bg-brand-800">
                        Asignar
                    </button>
                    {mensajeAuxiliar && <p className="text-xs text-brand-600">{mensajeAuxiliar}</p>}
                </form>
            </div>
        </div>
    );
}

