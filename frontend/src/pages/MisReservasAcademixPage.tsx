import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Ticket } from 'lucide-react';
import { AppLayout } from '../layout/AppLayout';
import { academixApi, EstadoReservaAcademix, ReservaAcademix } from '../api/academixApi';

const ESTILO_ESTADO: Record<EstadoReservaAcademix, { texto: string; clase: string }> = {
    pendiente: { texto: 'Pendiente', clase: 'bg-amber-100 text-amber-700' },
    confirmada: { texto: 'Confirmada', clase: 'bg-emerald-100 text-emerald-700' },
    rechazada: { texto: 'Rechazada', clase: 'bg-red-100 text-red-700' },
    asistida: { texto: 'Asistida', clase: 'bg-brand-100 text-brand-700' },
};

function formatFecha(iso: string): string {
    if (!iso) return '';
    const fecha = new Date(iso);
    return Number.isNaN(fecha.getTime()) ? iso : fecha.toLocaleString('es-GT');
}

/** Reservas de talleres de Academix del estudiante con su estado (RF-068). */
export function MisReservasAcademixPage() {
    const [items, setItems] = useState<ReservaAcademix[]>([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const cargar = useCallback(async () => {
        setCargando(true);
        setError(null);
        const r = await academixApi.listarMisReservas();
        if (r.ok) {
            setItems(r.data.items);
        } else {
            setItems([]);
            setError(
                r.error.kind === 'no_disponible' || r.error.kind === 'error'
                    ? 'No se pudieron cargar tus reservas: Academix no está disponible en este momento.'
                    : r.error.message
            );
        }
        setCargando(false);
    }, []);

    useEffect(() => {
        void cargar();
    }, [cargar]);

    return (
        <AppLayout title="Mis reservas de Academix">
            <Link to="/cuenta" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
                <ArrowLeft className="h-4 w-4" />
                Volver a mi cuenta
            </Link>

            <h2 className="text-xl font-bold text-brand-950">Mis reservas de Academix</h2>
            <p className="mt-1 text-sm text-slate-500">Talleres y eventos que reservaste desde YoUSAC</p>

            <div className="mt-5 max-w-3xl space-y-3">
                {cargando && <p className="text-sm text-slate-400">Cargando reservas…</p>}

                {!cargando && error && (
                    <div className="flex items-center justify-between gap-3 rounded-xl2 bg-white p-5 text-sm text-red-600 shadow-sm ring-1 ring-slate-100">
                        <span>{error}</span>
                        <button
                            type="button"
                            onClick={() => void cargar()}
                            className="rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800"
                        >
                            Reintentar
                        </button>
                    </div>
                )}

                {!cargando && !error && items.length === 0 && (
                    <p className="rounded-xl2 bg-white p-6 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
                        Aún no tienes reservas. Puedes reservar talleres desde la vista de un curso o de una clase.
                    </p>
                )}

                {!cargando &&
                    items.map((r) => {
                        const estilo = ESTILO_ESTADO[r.estado] ?? { texto: r.estado, clase: 'bg-slate-100 text-slate-500' };
                        const conTicket = (r.estado === 'confirmada' || r.estado === 'asistida') && r.ticketId;
                        return (
                            <div key={r.trackingId} className="rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-sm font-bold text-brand-950">
                                        Evento <span className="font-mono text-xs font-medium text-slate-500">{r.eventoId}</span>
                                    </p>
                                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${estilo.clase}`}>
                                        {estilo.texto}
                                    </span>
                                </div>
                                <p className="mt-1 text-xs text-slate-400">
                                    Solicitada: {formatFecha(r.fechaCreacion) || '—'}
                                    {r.fechaProcesado && ` · Procesada: ${formatFecha(r.fechaProcesado)}`}
                                </p>

                                {conTicket && (
                                    <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">
                                        <p className="flex items-center gap-1.5 font-bold">
                                            <Ticket className="h-3.5 w-3.5" /> Ticket {r.ticketId}
                                        </p>
                                        <p className="mt-1">
                                            Código de validación:{' '}
                                            <span className="font-mono font-semibold">{r.codigoValidacion}</span>
                                        </p>
                                    </div>
                                )}

                                {r.estado === 'rechazada' && r.motivoRechazo && (
                                    <p className="mt-3 text-xs text-red-600">Motivo: {r.motivoRechazo}</p>
                                )}
                            </div>
                        );
                    })}
            </div>
        </AppLayout>
    );
}
