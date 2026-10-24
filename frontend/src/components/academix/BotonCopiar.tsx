import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copiarTexto } from '../../utils/academixUi';

/** Botón "Copiar" con confirmación breve; no registra el valor en consola. */
export function BotonCopiar({ valor, etiqueta }: { valor: string; etiqueta: string }) {
    const [estado, setEstado] = useState<'idle' | 'copiado' | 'fallo'>('idle');
    const timer = useRef<ReturnType<typeof setTimeout>>();

    useEffect(() => () => clearTimeout(timer.current), []);

    async function copiar() {
        const ok = await copiarTexto(valor);
        setEstado(ok ? 'copiado' : 'fallo');
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setEstado('idle'), 2000);
    }

    return (
        <button
            type="button"
            onClick={() => void copiar()}
            aria-label={`Copiar ${etiqueta}`}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-slate-50"
        >
            {estado === 'copiado' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {estado === 'copiado' ? 'Copiado' : estado === 'fallo' ? 'Selecciónalo' : 'Copiar'}
        </button>
    );
}
