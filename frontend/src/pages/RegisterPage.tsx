import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Layers, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { authApi } from '../api/authApi';

const MIN_PASSWORD_LENGTH = 8;

export function RegisterPage() {
const navigate = useNavigate();

const [nombre, setNombre] = useState('');
const [apellido, setApellido] = useState('');
const [correo, setCorreo] = useState('');
const [password, setPassword] = useState('');
const [confirmPassword, setConfirmPassword] = useState('');
const [showPassword, setShowPassword] = useState(false);
const [error, setError] = useState<string | null>(null);
const [submitting, setSubmitting] = useState(false);

async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < MIN_PASSWORD_LENGTH) {
    setError(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
    return;
    }
    if (password !== confirmPassword) {
    setError('Las contraseñas no coinciden.');
    return;
    }

    setSubmitting(true);
    try {
    const res = await authApi.register({
        correoInstitucional: correo,
        nombre,
        apellido,
        password,
    });

    if (res.data.success) {
        // El registro NO inicia sesion automaticamente (el backend no
        // emite cookies aqui) — se redirige a /login con un aviso.
        navigate('/login', {
        replace: true,
        state: { registerSuccess: true },
        });
    } else {
        setError(res.data.message);
    }
    } catch {
    setError('No se pudo contactar al servidor. Intenta de nuevo.');
    } finally {
    setSubmitting(false);
    }
}

return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 px-4 py-12">
    <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl"
    />
    <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-brand-300/10 blur-3xl"
    />

    <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-300 shadow-lg shadow-brand-950/30">
            <Layers className="h-8 w-8 text-brand-950" strokeWidth={2.2} />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-white">AcadémicaVOD</h1>
        <p className="mt-1 text-sm text-brand-100/80">Facultad de Ingeniería · USAC</p>
        </div>

        <div className="rounded-xl2 bg-white p-8 shadow-2xl shadow-brand-950/40">
        <h2 className="text-xl font-bold text-brand-950">Crear Cuenta</h2>
        <p className="mb-6 mt-1 text-sm text-slate-500">
            Regístrate con tu correo institucional
        </p>

        <form onSubmit={handleSubmit} noValidate>
            <div className="mb-4 grid grid-cols-2 gap-3">
            <div>
                <label htmlFor="nombre" className="mb-1 block text-sm font-semibold text-brand-950">
                Nombre
                </label>
                <input
                id="nombre"
                type="text"
                autoComplete="given-name"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Juan"
                className="w-full rounded-lg border border-brand-100 bg-brand-100/70 px-3 py-2.5 text-sm text-brand-950 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
            </div>
            <div>
                <label htmlFor="apellido" className="mb-1 block text-sm font-semibold text-brand-950">
                Apellido
                </label>
                <input
                id="apellido"
                type="text"
                autoComplete="family-name"
                required
                value={apellido}
                onChange={(e) => setApellido(e.target.value)}
                placeholder="Pérez"
                className="w-full rounded-lg border border-brand-100 bg-brand-100/70 px-3 py-2.5 text-sm text-brand-950 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
            </div>
            </div>

            <label htmlFor="correo" className="mb-1 block text-sm font-semibold text-brand-950">
            Correo Institucional
            </label>
            <input
            id="correo"
            type="email"
            autoComplete="email"
            required
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            placeholder="usuario@ingenieria.usac.edu.gt"
            className="mb-4 w-full rounded-lg border border-brand-100 bg-brand-100/70 px-4 py-2.5 text-sm text-brand-950 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
            />

            <label htmlFor="password" className="mb-1 block text-sm font-semibold text-brand-950">
            Contraseña
            </label>
            <div className="relative mb-4">
            <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="w-full rounded-lg border border-brand-100 bg-brand-100/70 px-4 py-2.5 pr-10 text-sm text-brand-950 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
            <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-brand-700"
            >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
            </div>

            <label htmlFor="confirmPassword" className="mb-1 block text-sm font-semibold text-brand-950">
            Confirmar Contraseña
            </label>
            <input
            id="confirmPassword"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Repite tu contraseña"
            className="mb-5 w-full rounded-lg border border-brand-100 bg-brand-100/70 px-4 py-2.5 text-sm text-brand-950 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
            />

            {error && (
            <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
                {error}
            </div>
            )}

            <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-brand-900 py-3 text-sm font-bold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
            {submitting ? 'Creando cuenta…' : 'Crear cuenta'}
            </button>
        </form>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-slate-400">
            <CheckCircle2 className="h-3.5 w-3.5 text-brand-500" />
            Tu cuenta se crea con rol <strong className="text-slate-500">Estudiante</strong>. Roles
            adicionales los asigna un administrador.
        </p>

        <p className="mt-4 text-center text-sm text-slate-500">
            ¿Ya tienes cuenta?{' '}
            <Link to="/login" className="font-semibold text-brand-700 hover:underline">
            Inicia sesión
            </Link>
        </p>

        <p className="mt-3 text-center text-xs text-slate-400">
            Acceso restringido a dominio{' '}
            <span className="font-semibold text-slate-500">@ingenieria.usac.edu.gt</span> /{' '}
            <span className="font-semibold text-slate-500">@ing.usac.edu.gt</span>
        </p>
        </div>
    </div>
    </div>
);
}
