import { Link } from 'react-router-dom';
import { AlertTriangle, CreditCard } from 'lucide-react';
import type { AcademixError } from '../../api/academixApi';
import { mensajeAcademix } from '../../utils/academixUi';

interface AvisoAcademixProps {
    error: Pick<AcademixError, 'kind'>;
    onReintentar?: () => void;
}

/** Aviso amable para un error de Academix: carné faltante, degradación u otro. */
export function AvisoAcademix({ error, onReintentar }: AvisoAcademixProps) {
    const m = mensajeAcademix(error);
    const Icono = m.tipo === 'carne' ? CreditCard : AlertTriangle;
    return (
        <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl2 bg-amber-50 p-5 text-sm text-amber-800 ring-1 ring-amber-200"
        >
            <span className="flex items-center gap-2 font-medium">
                <Icono className="h-4 w-4 flex-shrink-0" />
                {m.texto}
            </span>
            {m.tipo === 'carne' ? (
                <Link
                    to="/cuenta"
                    className="rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800"
                >
                    Ir a mi cuenta
                </Link>
            ) : (
                onReintentar && (
                    <button
                        type="button"
                        onClick={onReintentar}
                        className="rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800"
                    >
                        Reintentar
                    </button>
                )
            )}
        </div>
    );
}
