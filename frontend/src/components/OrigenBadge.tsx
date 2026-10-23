import { Building2, Globe2 } from 'lucide-react';
import { OrigenBody } from '../api/catalogApi';

interface OrigenBadgeProps {
    origen: OrigenBody;
}

/** Etiqueta visual del origen: "Grabación Local - Facultad" vs "Grabación Externa - Grupo aliado". */
export function OrigenBadge({ origen }: OrigenBadgeProps) {
    const externa = origen.tipo === 'EXTERNA';
    const Icon = externa ? Globe2 : Building2;
    return (
        <span
            title={origen.nombre}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                externa ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
            }`}
        >
            <Icon className="h-3 w-3" aria-hidden="true" />
            {origen.etiqueta}
        </span>
    );
}
