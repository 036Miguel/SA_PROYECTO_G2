import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarDays, MapPin, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { academixApi, TallerAcademix } from '../../api/academixApi';
import { useReservaAcademix } from '../../hooks/useReservaAcademix';
import { puedeReservarAcademix } from '../../utils/academixVisibilidad';
import { mensajeAcademix, motivoRechazoHumano, textoCupos } from '../../utils/academixUi';

interface TalleresAcademixProps {
    cursoCodigo: string;
}

type Carga =
    | { estado: 'cargando' }
    | { estado: 'listo'; items: TallerAcademix[]; stale: boolean }
    | { estado: 'fallo' };

/**
 * Talleres de Academix asociados al curso (RF-063, RF-064). Falla aislado:
 * si Academix no responde o la lista viene de cache (stale) solo se muestra
 * un aviso, el resto de la pagina sigue funcionando (RNF-37).
 */
export function TalleresAcademix({ cursoCodigo }: TalleresAcademixProps) {
    const { user } = useAuth();
    const puedeReservar = puedeReservarAcademix(user?.roles);
    const [carga, setCarga] = useState<Carga>({ estado: 'cargando' });

    useEffect(() => {
        let vigente = true;
        setCarga({ estado: 'cargando' });
        academixApi.listarTalleres(cursoCodigo).then((r) => {
            if (!vigente) return;
            setCarga(r.ok ? { estado: 'listo', items: r.data.items, stale: r.data.stale } : { estado: 'fallo' });
        });
        return () => {
            vigente = false;
        };
    }, [cursoCodigo]);

    const items = carga.estado === 'listo' ? carga.items : [];
    const noDisponibles = carga.estado === 'fallo' || (carga.estado === 'listo' && carga.stale);

    return (
        <section className="mt-6 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-brand-950">Talleres de Academix</h3>
                {puedeReservar && (
                    <Link to="/academix/reservas" className="text-xs font-semibold text-brand-700 hover:underline">
                        Mis reservas
                    </Link>
                )}
            </div>

            {carga.estado === 'cargando' && <p className="mt-3 text-sm text-slate-400">Cargando talleres…</p>}

            {noDisponibles && (
                <p className="mt-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
                    Academix no está disponible en este momento. Intenta más tarde.
                    {items.length > 0 && ' Mostramos la última información que tenemos.'}
                </p>
            )}

            {carga.estado === 'listo' && items.length === 0 && !carga.stale && (
                <p className="mt-3 text-sm text-slate-400">No hay talleres programados para este curso.</p>
            )}

            {items.length > 0 && (
                <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                    {items.map((taller) => (
                        <TallerItem key={taller.eventoId} taller={taller} puedeReservar={puedeReservar} />
                    ))}
                </ul>
            )}
        </section>
    );
}

function TallerItem({ taller, puedeReservar }: { taller: TallerAcademix; puedeReservar: boolean }) {
    const { estado, reservar, reintentar } = useReservaAcademix();
    const sinCupos = taller.cuposDisponibles <= 0;
    const ocupado = estado.fase === 'enviando' || estado.fase === 'pendiente';
    const reservado = estado.fase === 'confirmada';
    const cuando = [taller.fecha, taller.hora].filter(Boolean).join(' · ');

    return (
        <li className="rounded-xl2 border border-slate-100 p-4">
            <h4 className="text-sm font-bold text-brand-950">{taller.titulo}</h4>

            <dl className="mt-3 space-y-1.5 text-xs text-slate-500">
                <Dato icon={CalendarDays} texto={cuando} />
                <Dato icon={MapPin} texto={taller.ubicacion} />
                <Dato icon={Users} texto={textoCupos(taller.cuposDisponibles)} destacado={sinCupos} />
            </dl>

            {puedeReservar && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                    {!reservado && (
                        <button
                            type="button"
                            onClick={() => reservar(taller.eventoId)}
                            disabled={sinCupos || ocupado}
                            className="rounded-lg bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-60"
                        >
                            {sinCupos ? 'Sin cupos' : ocupado ? 'Reservando…' : 'Reservar'}
                        </button>
                    )}
                    <EstadoReserva estado={estado} onReintentar={reintentar} />
                </div>
            )}
        </li>
    );
}

function Dato({
    icon: Icon,
    texto,
    destacado = false,
}: {
    icon: typeof MapPin;
    texto: string;
    destacado?: boolean;
}) {
    if (!texto) return null;
    return (
        <div className={`flex items-center gap-1.5 ${destacado ? 'font-semibold text-slate-700' : ''}`}>
            <Icon className="h-3.5 w-3.5 flex-shrink-0 text-brand-500" />
            <span>{texto}</span>
        </div>
    );
}

const ENLACE = 'font-semibold text-brand-700 hover:underline';

function EstadoReserva({
    estado,
    onReintentar,
}: {
    estado: ReturnType<typeof useReservaAcademix>['estado'];
    onReintentar: () => boolean;
}) {
    switch (estado.fase) {
        case 'inactiva':
        case 'enviando':
            return null;
        case 'pendiente':
            return <p className="mt-2 text-xs text-brand-600">Reservando…</p>;
        case 'confirmada':
            return (
                <p className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">
                    ¡Listo! Tu reserva está confirmada.{' '}
                    <Link to="/academix/reservas" className={ENLACE}>
                        Ve tu ticket en Mis reservas
                    </Link>
                </p>
            );
        case 'rechazada':
            return (
                <p className="mt-2 text-xs text-slate-600">
                    No pudimos confirmar tu reserva. {motivoRechazoHumano(estado.motivo)}
                </p>
            );
        case 'tiempo_agotado':
            return (
                <p className="mt-2 text-xs text-slate-500">
                    Tu reserva sigue en proceso. Revisa cómo va en{' '}
                    <Link to="/academix/reservas" className={ENLACE}>
                        Mis reservas
                    </Link>
                    .
                </p>
            );
        case 'fallida': {
            const m = mensajeAcademix(estado.error);
            if (m.tipo === 'carne') {
                return (
                    <p className="mt-2 text-xs text-amber-700">
                        {m.texto}.{' '}
                        <Link to="/cuenta" className={ENLACE}>
                            Ir a mi cuenta
                        </Link>
                    </p>
                );
            }
            if (m.tipo === 'info') {
                return (
                    <p className="mt-2 text-xs text-amber-700">
                        {m.texto}{' '}
                        <Link to="/academix/reservas" className={ENLACE}>
                            Ver mis reservas
                        </Link>
                    </p>
                );
            }
            const reintentable = estado.error.kind === 'no_disponible' || estado.error.kind === 'error';
            return (
                <p className="mt-2 text-xs text-amber-700">
                    {m.texto}
                    {reintentable && (
                        <button type="button" onClick={onReintentar} className={`ml-2 ${ENLACE}`}>
                            Reintentar
                        </button>
                    )}
                </p>
            );
        }
    }
}
