import { Ticket } from 'lucide-react';
import { BotonCopiar } from './BotonCopiar';

/** Los dos valores que el personal escribe en el check-in del taller. */
export function TicketCheckin({ ticketId, codigoValidacion }: { ticketId: string; codigoValidacion: string }) {
    return (
        <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900">
            <p className="flex items-center gap-1.5 text-sm font-bold">
                <Ticket className="h-4 w-4" /> Tu ticket para el check-in
            </p>
            <dl className="mt-2 space-y-2">
                <Fila titulo="Ticket" valor={ticketId} />
                <Fila titulo="Código de validación" valor={codigoValidacion} />
            </dl>
            <p className="mt-2 text-emerald-800">Muéstralo al personal el día del taller.</p>
        </div>
    );
}

function Fila({ titulo, valor }: { titulo: string; valor: string }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
                <dt className="text-[11px] font-medium text-emerald-700">{titulo}</dt>
                <dd className="break-all font-mono text-sm font-semibold">{valor}</dd>
            </div>
            <BotonCopiar valor={valor} etiqueta={titulo.toLowerCase()} />
        </div>
    );
}
