import { Link } from 'react-router-dom';
import { Flame } from 'lucide-react';
import { AppLayout } from '../layout/AppLayout';
import { StatCard } from '../components/StatCard';
import { CourseProgressCard } from '../components/CourseProgressCard';
import { TrendingItem } from '../components/TrendingItem';
import { statCards, tendencias } from '../data/mockHome';
import { useAuth } from '../context/AuthContext';
import { useHistorialReciente } from '../hooks/useHistorialReciente';

export function HomePage() {
  const { user, perfil } = useAuth();
  const { items: continuarViendo, loading } = useHistorialReciente(4);
  const nombreMostrado = perfil?.nombre || `Usuario #${user?.usuarioId ?? ''}`;

  return (
    <AppLayout title="Inicio">
      <section className="relative overflow-hidden rounded-xl2 bg-gradient-to-br from-brand-800 to-brand-950 p-8 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/5"
        />
        <p className="text-xs font-bold uppercase tracking-wider text-brand-300">
          Bienvenido de vuelta
        </p>
        <h2 className="mt-1 text-2xl font-extrabold">Hola, {nombreMostrado} 👋</h2>
        <p className="mt-1 text-sm text-brand-100/80">
          Tienes {continuarViendo.length} clases en progreso · 2do Semestre 2024
        </p>

        <div className="relative mt-5 flex gap-3">
          <Link
            to="/catalogo"
            className="rounded-lg bg-brand-300 px-5 py-2.5 text-sm font-bold text-brand-950 hover:bg-brand-100"
          >
            Explorar Catálogo
          </Link>
          <Link
            to="/asignaciones"
            className="rounded-lg bg-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/20"
          >
            Mis Asignaciones
          </Link>
        </div>
      </section>

      <section className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {statCards.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </section>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-brand-950">Continuar Viendo</h3>
          <Link to="/asignaciones" className="text-sm font-semibold text-brand-700 hover:underline">
            Ver todos →
          </Link>
        </div>

        {loading && <p className="text-sm text-slate-400">Cargando…</p>}

        {!loading && continuarViendo.length === 0 && (
          <p className="rounded-xl2 bg-white p-6 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
            Aún no has empezado a ver ninguna clase.{' '}
            <Link to="/catalogo" className="font-semibold text-brand-700 hover:underline">
              Explora el catálogo
            </Link>
            .
          </p>
        )}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {continuarViendo.map((item) => (
            <CourseProgressCard
              key={item.claseId}
              course={{
                claseId: item.claseId,
                codigo: item.codigoCurso,
                duracion: `${Math.round(item.duracionSegundos / 60)}m`,
                progreso: Math.round(item.porcentajeCompletado),
                titulo: item.titulo,
                tags: item.tags,
                detenidoEn: `Detenido en ${item.unidadVista} — ${item.temaVisto}`,
                icon: item.icon,
                gradient: item.gradient,
              }}
            />
          ))}
        </div>
      </section>

      <section className="mb-6 mt-8">
        <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-brand-950">
          <Flame className="h-5 w-5 text-orange-500" />
          Tendencias esta semana
        </h3>
        <div className="divide-y divide-slate-100 rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100">
          {tendencias.map((item) => (
            <TrendingItem key={item.posicion} item={item} />
          ))}
        </div>
      </section>
    </AppLayout>
  );
}
