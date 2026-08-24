import { FormEvent, useCallback, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Layers } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GoogleSignInButton } from '../components/GoogleSignInButton';

export function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const cameFromRegister = Boolean((location.state as { registerSuccess?: boolean } | null)?.registerSuccess);

  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleCredential = useCallback(
    async (idToken: string) => {
      setError(null);
      const result = await loginWithGoogle(idToken);
      if (result.success) {
        navigate('/', { replace: true });
      } else {
        setError(result.message);
      }
    },
    [loginWithGoogle, navigate]
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await login(correo, password);
      if (result.success) {
        navigate('/', { replace: true });
      } else {
        setError(result.message);
      }
    } catch {
      setError('No se pudo contactar al servidor. Intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 px-4 py-12">
      {/* Decoracion ambiental, sutil, no interactiva */}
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
          <h2 className="text-xl font-bold text-brand-950">Iniciar Sesión</h2>
          <p className="mb-6 mt-1 text-sm text-slate-500">Accede con tu correo institucional</p>

          {cameFromRegister && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              Cuenta creada exitosamente. Ya puedes iniciar sesión.
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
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
            <div className="relative mb-3">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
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

            <div className="mb-5 flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 text-slate-600">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500"
                />
                Recordarme
              </label>
              <a href="#" className="font-medium text-brand-700 hover:underline">
                ¿Olvidaste tu contraseña?
              </a>
            </div>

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
              {submitting ? 'Ingresando…' : 'Ingresar al sistema'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200" />
            o continúa con
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <GoogleSignInButton onCredential={handleGoogleCredential} />

          <p className="mt-5 text-center text-sm text-slate-500">
            ¿No tienes cuenta?{' '}
            <Link to="/register" className="font-semibold text-brand-700 hover:underline">
              Regístrate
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
