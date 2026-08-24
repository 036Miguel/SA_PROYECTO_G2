import { useEffect, useState, FormEvent } from 'react';
import { Search, ShieldCheck, Ban, CheckCircle2, Megaphone, Send } from 'lucide-react';
import { AppLayout } from '../../layout/AppLayout';
import { adminApi, UsuarioAdminBody } from '../../api/adminApi';

const TODOS_LOS_ROLES = ['Estudiante', 'Catedratico', 'Auxiliar', 'Admin'];

export function AdminUsuariosPage() {
    const [busquedaInput, setBusquedaInput] = useState('');
    const [busqueda, setBusqueda] = useState('');
    const [usuarios, setUsuarios] = useState<UsuarioAdminBody[]>([]);
    const [loading, setLoading] = useState(true);
    const [editandoId, setEditandoId] = useState<string | null>(null);
    const [rolesEnEdicion, setRolesEnEdicion] = useState<string[]>([]);
    const [mensaje, setMensaje] = useState<string | null>(null);

    useEffect(() => {
        const t = setTimeout(() => setBusqueda(busquedaInput), 400);
        return () => clearTimeout(t);
    }, [busquedaInput]);

    async function cargar() {
        setLoading(true);
        const res = await adminApi.listUsuarios(busqueda, 50);
        if (res.ok) setUsuarios(res.data.items);
        setLoading(false);
    }

    useEffect(() => {
        cargar();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [busqueda]);

    function abrirEdicionRoles(u: UsuarioAdminBody) {
        setEditandoId(u.usuarioId);
        setRolesEnEdicion(u.roles);
        setMensaje(null);
    }

    function toggleRolEnEdicion(rol: string) {
        setRolesEnEdicion((prev) => (prev.includes(rol) ? prev.filter((r) => r !== rol) : [...prev, rol]));
    }

    async function guardarRoles(usuarioId: string) {
        const res = await adminApi.updateRoles(usuarioId, rolesEnEdicion);
        setMensaje(res.data.message);
        if (res.data.success) {
            setEditandoId(null);
            cargar();
        }
    }

    async function toggleEstado(u: UsuarioAdminBody) {
        const nuevoEstado = u.estadoCuenta === 'ACTIVO' ? 'SUSPENDIDO' : 'ACTIVO';
        await adminApi.updateEstado(u.usuarioId, nuevoEstado);
        cargar();
    }

    return (
        <AppLayout title="Gestión de Usuarios">
            <h2 className="text-xl font-bold text-brand-950">Gestión de Usuarios</h2>
            <p className="mt-1 text-sm text-slate-500">Busca usuarios, cambia sus roles o suspende su cuenta</p>

            <AvisoSistemaPanel />

            <div className="relative mt-5 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                    value={busquedaInput}
                    onChange={(e) => setBusquedaInput(e.target.value)}
                    placeholder="Buscar por correo o nombre..."
                    className="w-full rounded-lg border border-brand-100 bg-brand-100/40 py-2 pl-9 pr-3 text-sm text-brand-950 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
            </div>

            <div className="mt-4 overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
                {loading && <p className="p-5 text-sm text-slate-400">Cargando usuarios…</p>}
                {!loading && usuarios.length === 0 && <p className="p-5 text-sm text-slate-400">Sin resultados.</p>}

                {usuarios.length > 0 && (
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
                            <tr>
                                <th className="px-4 py-3 font-semibold">Usuario</th>
                                <th className="px-4 py-3 font-semibold">Correo</th>
                                <th className="px-4 py-3 font-semibold">Roles</th>
                                <th className="px-4 py-3 font-semibold">Estado</th>
                                <th className="px-4 py-3 font-semibold">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {usuarios.map((u) => (
                                <tr key={u.usuarioId} className="align-top">
                                    <td className="px-4 py-3 font-medium text-brand-950">
                                        {u.nombre} {u.apellido}
                                        <p className="text-xs font-normal text-slate-400">#{u.usuarioId}</p>
                                    </td>
                                    <td className="px-4 py-3 text-slate-500">{u.correoInstitucional}</td>
                                    <td className="px-4 py-3">
                                        {editandoId === u.usuarioId ? (
                                            <div>
                                                <div className="flex flex-wrap gap-2">
                                                    {TODOS_LOS_ROLES.map((rol) => (
                                                        <label key={rol} className="flex items-center gap-1.5 text-xs text-slate-600">
                                                            <input
                                                                type="checkbox"
                                                                checked={rolesEnEdicion.includes(rol)}
                                                                onChange={() => toggleRolEnEdicion(rol)}
                                                                className="h-3.5 w-3.5 rounded border-slate-300 text-brand-700 focus:ring-brand-500"
                                                            />
                                                            {rol}
                                                        </label>
                                                    ))}
                                                </div>
                                                <div className="mt-2 flex gap-2">
                                                    <button
                                                        onClick={() => guardarRoles(u.usuarioId)}
                                                        className="rounded-md bg-brand-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-brand-800"
                                                    >
                                                        Guardar
                                                    </button>
                                                    <button
                                                        onClick={() => setEditandoId(null)}
                                                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-500"
                                                    >
                                                        Cancelar
                                                    </button>
                                                </div>
                                                {mensaje && <p className="mt-1 text-xs text-brand-600">{mensaje}</p>}
                                            </div>
                                        ) : (
                                            <div className="flex flex-wrap gap-1">
                                                {u.roles.map((r) => (
                                                    <span key={r} className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                                                        {r}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${u.estadoCuenta === 'ACTIVO' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                                                }`}
                                        >
                                            {u.estadoCuenta}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => abrirEdicionRoles(u)}
                                                title="Editar roles"
                                                className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
                                            >
                                                <ShieldCheck className="h-4 w-4" />
                                            </button>
                                            <button
                                                onClick={() => toggleEstado(u)}
                                                title={u.estadoCuenta === 'ACTIVO' ? 'Suspender' : 'Activar'}
                                                className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
                                            >
                                                {u.estadoCuenta === 'ACTIVO' ? <Ban className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </AppLayout>
    );
}

function AvisoSistemaPanel() {
    const [abierto, setAbierto] = useState(false);
    const [asunto, setAsunto] = useState('');
    const [mensaje, setMensaje] = useState('');
    const [enviando, setEnviando] = useState(false);
    const [resultado, setResultado] = useState<string | null>(null);

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        setEnviando(true);
        setResultado(null);
        const res = await adminApi.enviarAvisoSistema(asunto, mensaje);
        setResultado(res.data.message);
        if (res.data.success) {
            setAsunto('');
            setMensaje('');
        }
        setEnviando(false);
    }

    return (
        <div className="mt-5 overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
            <button
                type="button"
                onClick={() => setAbierto((v) => !v)}
                className="flex w-full items-center gap-2 px-5 py-4 text-left"
            >
                <Megaphone className="h-4 w-4 text-brand-500" />
                <span className="text-sm font-bold text-brand-950">Enviar aviso del sistema</span>
                <span className="ml-auto text-xs text-slate-400">
                    {abierto ? 'Ocultar' : 'A todos los usuarios que no lo desactivaron'}
                </span>
            </button>

            {abierto && (
                <form onSubmit={handleSubmit} className="space-y-3 border-t border-slate-100 p-5">
                    <input
                        value={asunto}
                        onChange={(e) => setAsunto(e.target.value)}
                        placeholder="Asunto (ej. Mantenimiento programado este sábado)"
                        required
                        className="w-full rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                    />
                    <textarea
                        value={mensaje}
                        onChange={(e) => setMensaje(e.target.value)}
                        placeholder="Mensaje..."
                        required
                        rows={4}
                        className="w-full rounded-lg border border-brand-100 bg-brand-100/40 px-3 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                    />
                    <div className="flex items-center gap-3">
                        <button
                            type="submit"
                            disabled={enviando}
                            className="flex items-center gap-1.5 rounded-lg bg-brand-900 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
                        >
                            <Send className="h-3.5 w-3.5" />
                            {enviando ? 'Enviando…' : 'Enviar a todos'}
                        </button>
                        {resultado && <p className="text-xs text-brand-600">{resultado}</p>}
                    </div>
                </form>
            )}
        </div>
    );
}

