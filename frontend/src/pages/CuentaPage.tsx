import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UserRound, Lock, Bell, Info, BookOpen, Ticket, Award } from 'lucide-react';
import { AppLayout } from '../layout/AppLayout';
import { puedeReservarAcademix } from '../utils/academixVisibilidad';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api/authApi';
import { catalogApi, SeccionInscritaBody } from '../api/catalogApi';

export function CuentaPage() {
    const { user, perfil, refetchPerfil } = useAuth();

    const [nombre, setNombre] = useState('');
    const [apellido, setApellido] = useState('');
    const [carnet, setCarnet] = useState('');
    const [carrera, setCarrera] = useState('');
    const [semestreActual, setSemestreActual] = useState(0);
    const [perfilMsg, setPerfilMsg] = useState<string | null>(null);
    const [guardandoPerfil, setGuardandoPerfil] = useState(false);

    useEffect(() => {
        if (perfil) {
            setNombre(perfil.nombre);
            setApellido(perfil.apellido);
            setCarnet(perfil.carnet);
            setCarrera(perfil.carrera);
            setSemestreActual(perfil.semestreActual);
        }
    }, [perfil]);

    const [passwordActual, setPasswordActual] = useState('');
    const [passwordNueva, setPasswordNueva] = useState('');
    const [passwordConfirmar, setPasswordConfirmar] = useState('');
    const [seguridadMsg, setSeguridadMsg] = useState<string | null>(null);
    const [cambiandoPassword, setCambiandoPassword] = useState(false);

    // --- Notificaciones: reales, no mock ---
    const [cursos, setCursos] = useState<SeccionInscritaBody[]>([]);
    const [suscripciones, setSuscripciones] = useState<Map<string, boolean>>(new Map());
    const [avisosSistema, setAvisosSistema] = useState(true);
    const [cargandoNotif, setCargandoNotif] = useState(true);
    const [guardandoCursoId, setGuardandoCursoId] = useState<string | null>(null);
    const [guardandoAvisos, setGuardandoAvisos] = useState(false);

    useEffect(() => {
        catalogApi.listAsignaciones().then(async (res) => {
            if (!res.ok) {
                setCargandoNotif(false);
                return;
            }
            setCursos(res.data.items);

            const cursoIds = res.data.items.map((c) => c.cursoId);
            const prefRes = await authApi.getPreferenciasNotificacion(cursoIds);
            if (prefRes.ok) {
                setAvisosSistema(prefRes.data.avisosSistema);
                setSuscripciones(new Map(prefRes.data.suscripciones.map((s) => [s.cursoId, s.activo])));
            }
            setCargandoNotif(false);
        });
    }, []);

    async function handleGuardarPerfil(e: FormEvent) {
        e.preventDefault();
        setGuardandoPerfil(true);
        setPerfilMsg(null);
        const res = await authApi.updateMe({ nombre, apellido, carnet, carrera, semestreActual });
        setPerfilMsg(res.data.message);
        if (res.data.success) await refetchPerfil();
        setGuardandoPerfil(false);
    }

    async function handleCambiarPassword(e: FormEvent) {
        e.preventDefault();
        setSeguridadMsg(null);

        if (passwordNueva !== passwordConfirmar) {
            setSeguridadMsg('La nueva contraseña y su confirmación no coinciden.');
            return;
        }

        setCambiandoPassword(true);
        const res = await authApi.changePassword(passwordActual, passwordNueva);
        setSeguridadMsg(res.data.message);
        if (res.data.success) {
            setPasswordActual('');
            setPasswordNueva('');
            setPasswordConfirmar('');
        }
        setCambiandoPassword(false);
    }

    async function toggleSuscripcionCurso(cursoId: string) {
        const nuevoValor = !(suscripciones.get(cursoId) ?? true);
        setGuardandoCursoId(cursoId);
        const res = await authApi.setSuscripcionCurso(cursoId, nuevoValor);
        if (res.data.success) {
            setSuscripciones((prev) => new Map(prev).set(cursoId, nuevoValor));
        }
        setGuardandoCursoId(null);
    }

    async function toggleAvisosSistema() {
        const nuevoValor = !avisosSistema;
        setGuardandoAvisos(true);
        const res = await authApi.setAvisosSistema(nuevoValor);
        if (res.data.success) setAvisosSistema(nuevoValor);
        setGuardandoAvisos(false);
    }

    return (
        <AppLayout title="Configuración de Cuenta">
            <h2 className="text-xl font-bold text-brand-950">Configuración de Cuenta</h2>
            <p className="mt-1 text-sm text-slate-500">Administra tu perfil, seguridad y notificaciones</p>

            <div className="mt-5 max-w-2xl space-y-5">
                <div className="rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-brand-950">
                        <UserRound className="h-4 w-4 text-brand-500" />
                        Perfil de Usuario
                    </h3>

                    <div className="mt-4 flex items-center gap-4">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-950 text-lg font-bold text-white">
                            {(nombre[0] ?? 'U').toUpperCase()}
                            {(apellido[0] ?? '').toUpperCase()}
                        </div>
                        <div className="flex-1">
                            <p className="font-bold text-brand-950">
                                {nombre || apellido ? `${nombre} ${apellido}`.trim() : `Usuario #${user?.usuarioId}`}
                            </p>
                            <p className="text-xs text-slate-400">{perfil?.correoInstitucional ?? 'Cargando…'}</p>
                            <span className="mt-1 inline-block rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
                                {user?.roles?.[0] ?? 'Estudiante'}
                            </span>
                        </div>
                    </div>

                    <form onSubmit={handleGuardarPerfil} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field label="Nombres" value={nombre} onChange={setNombre} placeholder="Juan Carlos" />
                        <Field label="Apellidos" value={apellido} onChange={setApellido} placeholder="Méndez López" />
                        <Field label="Carné" value={carnet} onChange={setCarnet} placeholder="202012345" />
                        <Field label="Carrera" value={carrera} onChange={setCarrera} placeholder="Ingeniería en Ciencias y Sistemas" />
                        <div>
                            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                                Semestre actual
                            </label>
                            <input
                                type="number"
                                min={0}
                                max={12}
                                value={semestreActual || ''}
                                onChange={(e) => setSemestreActual(Number(e.target.value))}
                                className="w-full rounded-lg border border-brand-100 bg-brand-100/50 px-3 py-2 text-sm text-brand-950 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                                Correo Institucional
                            </label>
                            <input
                                disabled
                                value={perfil?.correoInstitucional ?? '—'}
                                className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-400"
                            />
                            <p className="mt-1 flex items-center gap-1 text-xs text-emerald-600">
                                <Info className="h-3 w-3" /> El correo institucional no puede modificarse
                            </p>
                        </div>

                        <div className="sm:col-span-2 flex items-center gap-3">
                            <button
                                type="submit"
                                disabled={guardandoPerfil}
                                className="rounded-lg bg-brand-900 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
                            >
                                {guardandoPerfil ? 'Guardando…' : 'Guardar cambios'}
                            </button>
                            {perfilMsg && <p className="text-xs text-brand-600">{perfilMsg}</p>}
                        </div>
                    </form>
                </div>

                {puedeReservarAcademix(user?.roles) && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Link
                            to="/academix/reservas"
                            className="flex items-center gap-3 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100 hover:ring-brand-300"
                        >
                            <Ticket className="h-4 w-4 flex-shrink-0 text-brand-500" />
                            <div>
                                <p className="text-sm font-bold text-brand-950">Mis reservas de Academix</p>
                                <p className="text-xs text-slate-500">Estado de tus reservas de talleres y tus tickets</p>
                            </div>
                        </Link>
                        <Link
                            to="/academix/certificaciones"
                            className="flex items-center gap-3 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100 hover:ring-brand-300"
                        >
                            <Award className="h-4 w-4 flex-shrink-0 text-brand-500" />
                            <div>
                                <p className="text-sm font-bold text-brand-950">Mis certificaciones</p>
                                <p className="text-xs text-slate-500">Diplomas y certificados emitidos en Academix</p>
                            </div>
                        </Link>
                    </div>
                )}

                <div className="rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-brand-950">
                        <Lock className="h-4 w-4 text-brand-500" />
                        Seguridad
                    </h3>

                    <form onSubmit={handleCambiarPassword} className="mt-4 space-y-4">
                        <Field
                            label="Contraseña Actual"
                            type="password"
                            value={passwordActual}
                            onChange={setPasswordActual}
                            placeholder="••••••••"
                        />
                        <Field
                            label="Nueva Contraseña"
                            type="password"
                            value={passwordNueva}
                            onChange={setPasswordNueva}
                            placeholder="Mínimo 8 caracteres"
                        />
                        <Field
                            label="Confirmar Contraseña"
                            type="password"
                            value={passwordConfirmar}
                            onChange={setPasswordConfirmar}
                            placeholder="••••••••"
                        />

                        {seguridadMsg && <p className="text-xs text-amber-600">{seguridadMsg}</p>}

                        <button
                            type="submit"
                            disabled={cambiandoPassword}
                            className="rounded-lg bg-brand-900 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
                        >
                            {cambiandoPassword ? 'Actualizando…' : 'Actualizar contraseña'}
                        </button>
                    </form>
                </div>

                <div className="rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-brand-950">
                        <Bell className="h-4 w-4 text-brand-500" />
                        Notificaciones por Correo
                    </h3>
                    <p className="mb-3 mt-1 text-xs text-slate-400">Las notificaciones se envían a tu correo institucional</p>

                    {cargandoNotif && <p className="text-sm text-slate-400">Cargando preferencias…</p>}

                    {!cargandoNotif && (
                        <>
                            {cursos.length > 0 && (
                                <div className="mb-2">
                                    <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-400">
                                        <BookOpen className="h-3.5 w-3.5" />
                                        Nuevas clases por curso
                                    </p>
                                    {cursos.map((c) => (
                                        <ToggleRow
                                            key={c.cursoId}
                                            title={`${c.codigoCurso} — ${c.nombreCurso}`}
                                            subtitle="Aviso cuando el catedrático publique una nueva grabación"
                                            checked={suscripciones.get(c.cursoId) ?? true}
                                            onChange={() => toggleSuscripcionCurso(c.cursoId)}
                                            loading={guardandoCursoId === c.cursoId}
                                        />
                                    ))}
                                </div>
                            )}
                            {cursos.length === 0 && (
                                <p className="mb-2 text-sm text-slate-400">
                                    Aún no estás inscrito en ningún curso — no hay notificaciones de clases que configurar todavía.
                                </p>
                            )}

                            <ToggleRow
                                title="Avisos del sistema"
                                subtitle="Mantenimientos, actualizaciones y anuncios generales de la plataforma"
                                checked={avisosSistema}
                                onChange={toggleAvisosSistema}
                                loading={guardandoAvisos}
                                last
                            />
                        </>
                    )}
                </div>

                <p className="text-center text-[11px] text-slate-300">
                    La confirmación de registro siempre se envía (es un correo transaccional de creación de cuenta) — no
                    tiene un interruptor de apagado.
                </p>
            </div>
        </AppLayout>
    );
}

function Field({
    label,
    value,
    onChange,
    placeholder,
    type = 'text',
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    type?: string;
}) {
    return (
        <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-400">{label}</label>
            <input
                type={type}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="w-full rounded-lg border border-brand-100 bg-brand-100/50 px-3 py-2 text-sm text-brand-950 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
        </div>
    );
}

function ToggleRow({
    title,
    subtitle,
    checked,
    onChange,
    loading = false,
    last = false,
}: {
    title: string;
    subtitle: string;
    checked: boolean;
    onChange: () => void;
    loading?: boolean;
    last?: boolean;
}) {
    return (
        <div className={`flex items-center justify-between py-3 ${last ? '' : 'border-b border-slate-100'}`}>
            <div className="pr-4">
                <p className="text-sm font-semibold text-brand-950">{title}</p>
                <p className="text-xs text-slate-400">{subtitle}</p>
            </div>
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={title}
                disabled={loading}
                onClick={onChange}
                className={`relative h-6 w-11 flex-shrink-0 rounded-full transition disabled:opacity-50 ${checked ? 'bg-brand-700' : 'bg-slate-200'
                    }`}
            >
                <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${checked ? 'left-5' : 'left-0.5'
                        }`}
                />
            </button>
        </div>
    );
}
