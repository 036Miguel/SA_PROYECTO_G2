import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AppLayout } from '../layout/AppLayout';
import { academixApi, AcademixError, ReservaAcademix, titulosTalleresConocidos } from '../api/academixApi';
import { AvisoAcademix } from '../components/academix/AvisoAcademix';
import { TicketCheckin } from '../components/academix/TicketCheckin';
import {
    etiquetaEstadoReserva,
    formatearFechaHora,
    motivoRechazoHumano,
    tituloReserva,
} from '../utils/academixUi';

/** Reservas de talleres de Academix del estudiante con su estado (RF-068). */
export function MisReservasAcademixPage() {
    const [items, setItems] = useState<ReservaAcademix[]>([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<AcademixError | null>(null);

    const cargar = useCallback(async () => {
        setCargando(true);
        setError(null);
        const r = await academixApi.listarMisReservas();
        if (r.ok) {
            setItems(r.data.items);
        } else {
            setItems([]);
            setError(r.error);
        }
        setCargando(false);
    }, []);

    useEffect(() => {
        void cargar();
    }, [cargar]);

    const titulos = titulosTalleresConocidos();

    return (
        <AppLayout title="Mis reservas">
            <Link to="/cuenta" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
                <ArrowLeft className="h-4 w-4" />
                Volver a mi cuenta
            </Link>

            <h2 className="text-xl font-bold text-brand-950">Mis reservas</h2>
            <p className="mt-1 text-sm text-slate-500">Los talleres que reservaste en YoUSAC</p>

            <div className="mt-5 max-w-3xl space-y-3">
                {cargando && <p className="text-sm text-slate-400">Cargando reservas…</p>}

                {!cargando && error && <AvisoAcademix error={error} onReintentar={() => void cargar()} />}

                {!cargando && !error && items.length === 0 && (
                    <p className="rounded-xl2 bg-white p-6 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
                        Aún no tienes reservas. Reserva un taller desde la página de un curso.
                    </p>
                )}

                {!cargando &&
                    items.map((r) => {
                        const estilo = etiquetaEstadoReserva(r.estado);
                        const fecha = formatearFechaHora(r.fechaCreacion);
                        const conTicket = r.estado === 'confirmada' && r.ticketId && r.codigoValidacion;
                        return (
                            <div key={r.trackingId} className="rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-sm font-bold text-brand-950">{tituloReserva(r, titulos)}</p>
                                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${estilo.clase}`}>
                                        {estilo.texto}
                                    </span>
                                </div>
                                {fecha && <p className="mt-1 text-xs text-slate-400">Reservado el {fecha}</p>}

                                {r.estado === 'pendiente' && (
                                    <p className="mt-3 text-xs text-slate-500">
                                        Estamos procesando tu reserva. Vuelve en unos minutos.
                                    </p>
                                )}

                                {conTicket && (
                                    <TicketCheckin ticketId={r.ticketId} codigoValidacion={r.codigoValidacion} />
                                )}

                                {r.estado === 'rechazada' && (
                                    <p className="mt-3 text-xs text-slate-600">{motivoRechazoHumano(r.motivoRechazo)}</p>
                                )}
                            </div>
                        );
                    })}
            </div>
        </AppLayout>
    );
}
