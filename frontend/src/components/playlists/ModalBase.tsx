import { ReactNode, useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalBaseProps {
    titulo: string;
    subtitulo?: string;
    onClose: () => void;
    children: ReactNode;
}

export function ModalBase({ titulo, subtitulo, onClose, children }: ModalBaseProps) {
    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (e.key === 'Escape') onClose();
        }
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/40 p-4"
            onClick={onClose}
            role="presentation"
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={titulo}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100"
            >
                <header className="mb-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h3 className="text-base font-bold text-brand-950">{titulo}</h3>
                        {subtitulo && <p className="mt-0.5 truncate text-xs text-slate-500">{subtitulo}</p>}
                    </div>
                    <button type="button" onClick={onClose} aria-label="Cerrar" className="text-slate-400 hover:text-slate-600">
                        <X className="h-4 w-4" />
                    </button>
                </header>
                {children}
            </div>
        </div>
    );
}
