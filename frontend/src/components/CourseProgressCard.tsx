import { Star, LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface CourseProgressCardData {
  claseId: number;
  codigo: string;
  duracion: string;
  progreso: number;
  titulo: string;
  detenidoEn: string;
  icon: LucideIcon;
  gradient: string;
  // TODO: profesor/rating/vistas requieren cruzar datos con
  // identity-service y analytics-service — todavia no se resuelven en
  // todas las vistas que usan esta tarjeta, por eso son opcionales.
  profesor?: string;
  rating?: number;
  vistas?: number;
  tags?: string[];
}

export function CourseProgressCard({ course }: { course: CourseProgressCardData }) {
  const Icon = course.icon;

  return (
    <Link
      to={`/clase/${course.claseId}`}
      className="block overflow-hidden rounded-xl2 bg-white shadow-sm ring-1 ring-slate-100 transition hover:shadow-md"
    >
      <div className={`relative flex h-32 items-center justify-center bg-gradient-to-br ${course.gradient}`}>
        <Icon className="h-10 w-10 text-white/40" aria-hidden="true" />
        <span className="absolute left-2 top-2 rounded-md bg-black/50 px-2 py-0.5 text-[11px] font-bold text-white">
          {course.codigo}
        </span>
        <span className="absolute right-2 top-2 rounded-md bg-black/50 px-2 py-0.5 text-[11px] font-medium text-white">
          {course.duracion}
        </span>
        <span className="absolute bottom-2 right-2 rounded-md bg-brand-300 px-2 py-0.5 text-[11px] font-bold text-brand-950">
          {course.progreso}%
        </span>
      </div>

      <div className="p-4">
        <h3 className="line-clamp-1 text-sm font-bold text-brand-950">{course.titulo}</h3>
        {course.profesor && <p className="mt-0.5 text-xs text-slate-500">{course.profesor}</p>}

        {(course.rating !== undefined || course.vistas !== undefined) && (
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
            {course.rating !== undefined && (
              <span className="flex items-center gap-1 font-semibold text-amber-500">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {course.rating.toFixed(1)}
              </span>
            )}
            {course.vistas !== undefined && <span>{course.vistas.toLocaleString('es-GT')} vistas</span>}
          </div>
        )}

        {course.tags && course.tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {course.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-medium text-brand-700">
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-brand-500" style={{ width: `${course.progreso}%` }} />
        </div>
        <p className="mt-2 text-[11px] text-slate-400">{course.detenidoEn}</p>
      </div>
    </Link>
  );
}
