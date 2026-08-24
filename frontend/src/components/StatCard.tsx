import { LucideIcon } from 'lucide-react';

export function StatCard({
  icon: Icon,
  value,
  label,
}: {
  icon: LucideIcon;
  value: string;
  label: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl2 bg-white p-4 shadow-sm ring-1 ring-slate-100">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-xl font-extrabold text-brand-950">{value}</p>
        <p className="text-xs text-slate-500">{label}</p>
      </div>
    </div>
  );
}
