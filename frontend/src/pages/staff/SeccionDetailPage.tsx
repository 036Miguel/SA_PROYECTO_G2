import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Pencil, Users, UserPlus, FolderCog } from 'lucide-react';
import { AppLayout } from '../../layout/AppLayout';
import { catalogApi, ClaseResumenBody } from '../../api/catalogApi';
import { catalogStaffApi, EstudianteInscritoBody, NuevaClaseInput, SeccionDocenteBody } from '../../api/catalogStaffApi';
import { authApi, UsuarioBasicoBody } from '../../api/authApi';
import { UserPicker, PickableUser } from '../../components/admin/UserPicker';
import { ClaseContentManager } from '../../components/ClaseContentManager';
import { formatFechaRelativa } from '../../utils/format';

type Vista = 'clases' | 'estudiantes';

const CLASE_VACIA: Omit<NuevaClaseInput, 'seccionId'> = {
    titulo: '',
    unidad: '',
    tema: '',
    fechaImpartida: '',
    urlVideo: '',
    silaboUrl: '',
    duracionSegundos: 0,
};

export function SeccionDetailPage() {
    const { seccionId } = useParams<{ seccionId: string }>();
    const [vista, setVista] = useState<Vista>('clases');

    // El rol se determina POR SECCION (un mismo usuario puede ser
    // Catedratico en una sección y Auxiliar en otra) — no basta con mirar
    // los roles globales del usuario. Solo el Catedratico titular puede
    // crear/editar clases; el Auxiliar puede gestionar (roster + matricular).
    const [miSeccion, setMiSeccion] = useState<SeccionDocenteBody | null>(null);
    const esCatedraticoDeEstaSeccion = miSeccion?.rolStaff === 'CATEDRATICO';

    const [clases, setClases] = useState<ClaseResumenBody[]>([]);
    const [loadingClases, setLoadingClases] = useState(true);
    const [estudiantes, setEstudiantes] = useState<EstudianteInscritoBody[]>([]);
    const [nombresEstudiantes, setNombresEstudiantes] = useState<Map<string, UsuarioBasicoBody>>(new Map());
    const [loadingEstudiantes, setLoadingEstudiantes] = useState(false);
    const [noAutorizado, setNoAutorizado] = useState(false);

    const [mostrandoForm, setMostrandoForm] = useState(false);
    const [claseEditando, setClaseEditando] = useState<string | null>(null);
    const [claseExpandidaId, setClaseExpandidaId] = useState<string | null>(null);
    const [form, setForm] = useState(CLASE_VACIA);
    const [mensajeForm, setMensajeForm] = useState<string | null>(null);

    const [estudianteAMatricular, setEstudianteAMatricular] = useState<PickableUser | null>(null);
    const [mensajeMatricula, setMensajeMatricula] = useState<string | null>(null);
    const [matriculando, setMatriculando] = useState(false);

    useEffect(() => {
        if (!seccionId) return;
        catalogStaffApi.listMisSecciones().then((res) => {
            if (res.ok) {
                const encontrada = res.data.items.find((s) => s.seccionId === seccionId);
                setMiSeccion(encontrada ?? null);
            }
        });
    }, [seccionId]);

    async function cargarClases() {
        if (!seccionId) return;
        setLoadingClases(true);
        const res = await catalogApi.listClases({ seccionId, limite: 50 });
        if (res.ok) setClases(res.data.items);
        setLoadingClases(false);
    }

    useEffect(() => {
        cargarClases();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [seccionId]);

    async function cargarEstudiantes() {
        if (!seccionId) return;
        setLoadingEstudiantes(true);
        const res = await catalogStaffApi.listEstudiantesSeccion(seccionId);
        if (res.ok) {
            setNoAutorizado(!res.data.authorized);
            setEstudiantes(res.data.items);

            const ids = [...new Set(res.data.items.map((e) => e.usuarioIdRef))];
            if (ids.length > 0) {
                const resolveRes = await authApi.resolveUsuarios(ids);
                if (resolveRes.ok) {
                    setNombresEstudiantes(new Map(resolveRes.data.items.map((u) => [u.usuarioId, u])));
                }
            }
        }
        setLoadingEstudiantes(false);
    }

    function abrirVistaEstudiantes() {
        setVista('estudiantes');
        if (estudiantes.length === 0) cargarEstudiantes();
    }

    function nuevaClase() {
        setClaseEditando(null);
        setForm(CLASE_VACIA);
        setMensajeForm(null);
        setMostrandoForm(true);
    }

    function editarClase(c: ClaseResumenBody) {
        setClaseEditando(c.claseId);
        setForm({
            titulo: c.titulo,
            unidad: c.unidad,
            tema: c.tema,
            fechaImpartida: '',
            urlVideo: `https://www.youtube.com/watch?v=${c.youtubeVideoId}`,
            silaboUrl: '',
            duracionSegundos: c.duracionSegundos,
        });
        setMensajeForm(null);
        setMostrandoForm(true);
    }

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        if (!seccionId) return;

        if (claseEditando) {
            const res = await catalogStaffApi.updateClase(claseEditando, form);
            setMensajeForm(res.data.message);
            if (res.data.success) {
                setMostrandoForm(false);
                cargarClases();
            }
        } else {
            const res = await catalogStaffApi.createClase({ seccionId, ...form });
            setMensajeForm(res.data.message);
            if (res.data.success) {
                setMostrandoForm(false);
                cargarClases();
            }
        }
    }

    async function handleMatricular(e: FormEvent) {
        e.preventDefault();
        if (!seccionId || !estudianteAMatricular) {
            setMensajeMatricula('Busca y selecciona un estudiante de la lista.');
            return;
        }
        setMatriculando(true);
        const res = await catalogStaffApi.matricularEstudiante(seccionId, estudianteAMatricular.usuarioId);
        setMensajeMatricula(res.data.message);
        if (res.data.success) {
            setEstudianteAMatricular(null);
            cargarEstudiantes();
        }
        setMatriculando(false);
    }

    return (
        <AppLayout title="Detalle de Sección">
            <Link to="/secciones" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
                <ArrowLeft className="h-4 w-4" />
                Volver a Mis Secciones
            </Link>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-brand-950">Sección #{seccionId}</h2>
                    {miSeccion && (
                        <p className="text-xs text-slate-400">
                            {miSeccion.codigoCurso} — {miSeccion.nombreCurso} · Tu rol aquí:{' '}
                            <span className="font-semibold text-brand-700">
                                {esCatedraticoDeEstaSeccion ? 'Catedrático' : 'Auxiliar'}
                            </span>
                        </p>
                    )}
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setVista('clases')}
                        className={`rounded-lg px-4 py-2 text-sm font-semibold ${vista === 'clases' ? 'bg-brand-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}
                    >
                        Clases
                    </button>
                    <button
                        onClick={abrirVistaEstudiantes}
                        className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold ${vista === 'estudiantes' ? 'bg-brand-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}
                    >
                        <Users className="h-4 w-4" />
                        Estudiantes
                    </button>
                </div>
            </div>

            {vista === 'clases' && (
                <>
                    {esCatedraticoDeEstaSeccion && (
                        <div className="mt-4 flex justify-end">
                            <button
                                onClick={nuevaClase}
                                className="flex items-center gap-1.5 rounded-lg bg-brand-900 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800"
                            >
                                <Plus className="h-4 w-4" />
                                Nueva clase
                            </button>
                        </div>
                    )}

                    {mostrandoForm && esCatedraticoDeEstaSeccion && (
                        <form onSubmit={handleSubmit} className="mt-4 space-y-3 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
                            <h3 className="text-sm font-bold text-brand-950">
                                {claseEditando ? 'Editar clase' : 'Nueva clase'}
                            </h3>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <input
                                    value={form.titulo}
                                    onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                                    placeholder="Título"
                                    required
                                    className="rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                                />
                                <input
                                    value={form.urlVideo}
                                    onChange={(e) => setForm({ ...form, urlVideo: e.target.value })}
                                    placeholder="Link de YouTube"
                                    required
                                    className="rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                                />
                                <input
                                    value={form.unidad}
                                    onChange={(e) => setForm({ ...form, unidad: e.target.value })}
                                    placeholder="Unidad (ej. Unidad 3)"
                                    className="rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                                />
                                <input
                                    value={form.tema}
                                    onChange={(e) => setForm({ ...form, tema: e.target.value })}
                                    placeholder="Tema"
                                    className="rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                                />
                                <input
                                    type="date"
                                    value={form.fechaImpartida}
                                    onChange={(e) => setForm({ ...form, fechaImpartida: e.target.value })}
                                    className="rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                                />
                                <input
                                    type="number"
                                    min={0}
                                    value={form.duracionSegundos}
                                    onChange={(e) => setForm({ ...form, duracionSegundos: Number(e.target.value) })}
                                    placeholder="Duración (segundos)"
                                    className="rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                                />
                                <input
                                    value={form.silaboUrl}
                                    onChange={(e) => setForm({ ...form, silaboUrl: e.target.value })}
                                    placeholder="Link del sílabo (opcional)"
                                    className="sm:col-span-2 rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm"
                                />
                            </div>
                            <div className="flex gap-2">
                                <button type="submit" className="rounded-lg bg-brand-900 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800">
                                    {claseEditando ? 'Guardar cambios' : 'Crear clase'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setMostrandoForm(false)}
                                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-500"
                                >
                                    Cancelar
                                </button>
                            </div>
                            {mensajeForm && <p className="text-xs text-brand-600">{mensajeForm}</p>}
                        </form>
                    )}

                    <div className="mt-4 divide-y divide-slate-100 rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
                        {loadingClases && <p className="p-5 text-sm text-slate-400">Cargando clases…</p>}
                        {!loadingClases && clases.length === 0 && (
                            <p className="p-5 text-sm text-slate-400">Esta sección aún no tiene clases grabadas.</p>
                        )}
                        {clases.map((c) => (
                            <div key={c.claseId}>
                                <div className="flex items-center justify-between px-5 py-3.5">
                                    <div>
                                        <p className="text-sm font-bold text-brand-950">{c.titulo}</p>
                                        <p className="text-xs text-slate-400">
                                            {c.unidad} — {c.tema}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => setClaseExpandidaId(claseExpandidaId === c.claseId ? null : c.claseId)}
                                            className="flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                        >
                                            <FolderCog className="h-3.5 w-3.5" />
                                            Contenido
                                        </button>
                                        {esCatedraticoDeEstaSeccion && (
                                            <button
                                                onClick={() => editarClase(c)}
                                                className="flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                            >
                                                <Pencil className="h-3.5 w-3.5" />
                                                Editar
                                            </button>
                                        )}
                                    </div>
                                </div>
                                {claseExpandidaId === c.claseId && <ClaseContentManager claseId={c.claseId} />}
                            </div>
                        ))}
                    </div>
                </>
            )}

            {vista === 'estudiantes' && (
                <>
                    <form
                        onSubmit={handleMatricular}
                        className="mt-4 flex flex-col gap-3 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100 sm:flex-row sm:items-end"
                    >
                        <div className="flex-1">
                            <label className="mb-1 block text-xs font-semibold text-slate-500">Matricular estudiante</label>
                            <UserPicker
                                onSelect={setEstudianteAMatricular}
                                placeholder="Buscar estudiante por correo o nombre..."
                                fetchUsuarios={(q, limite) => authApi.buscarUsuarios(q, limite)}
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={matriculando}
                            className="flex items-center gap-1.5 rounded-lg bg-brand-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
                        >
                            <UserPlus className="h-4 w-4" />
                            {matriculando ? 'Matriculando…' : 'Matricular'}
                        </button>
                    </form>
                    {mensajeMatricula && <p className="mt-1 text-xs text-brand-600">{mensajeMatricula}</p>}

                    <div className="mt-4 divide-y divide-slate-100 rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
                        {loadingEstudiantes && <p className="p-5 text-sm text-slate-400">Cargando estudiantes…</p>}
                        {noAutorizado && (
                            <p className="p-5 text-sm text-red-600">No tienes permiso para ver el roster de esta sección.</p>
                        )}
                        {!loadingEstudiantes && !noAutorizado && estudiantes.length === 0 && (
                            <p className="p-5 text-sm text-slate-400">Todavía no hay estudiantes inscritos.</p>
                        )}
                        {estudiantes.map((e) => {
                            const nombreResuelto = nombresEstudiantes.get(e.usuarioIdRef);
                            return (
                                <div key={e.usuarioIdRef} className="flex items-center justify-between px-5 py-3.5">
                                    <div>
                                        <p className="text-sm font-medium text-brand-950">
                                            {nombreResuelto ? `${nombreResuelto.nombre} ${nombreResuelto.apellido}` : `Usuario #${e.usuarioIdRef}`}
                                        </p>
                                        {nombreResuelto && <p className="text-xs text-slate-400">{nombreResuelto.correoInstitucional}</p>}
                                    </div>
                                    <div className="text-right">
                                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                            {e.estadoMatricula}
                                        </span>
                                        <p className="mt-0.5 text-[11px] text-slate-400">{formatFechaRelativa(e.fechaInscripcion)}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}
        </AppLayout>
    );
}
