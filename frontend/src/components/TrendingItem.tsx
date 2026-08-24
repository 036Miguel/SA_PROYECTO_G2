import { TrendingTopic } from '../data/mockHome';

export function TrendingItem({ item }: { item: TrendingTopic }) {
  return (
    <div className="flex items-center justify-between px-5 py-3.5">
      <div className="flex items-center gap-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
          {item.posicion}
        </span>
        <div>
          <p className="text-sm font-semibold text-brand-950">{item.titulo}</p>
          <p className="text-xs text-slate-400">
            {item.curso} · {item.vistas.toLocaleString('es-GT')} vistas
          </p>
        </div>
      </div>
      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-600">
        {item.variacion}
      </span>
    </div>
  );
}
