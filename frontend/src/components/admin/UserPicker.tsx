import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { ApiResult } from '../../api/httpClient';

export interface PickableUser {
    usuarioId: string;
    nombre: string;
    apellido: string;
    correoInstitucional: string;
    roles?: string[];
}

export function UserPicker({
    onSelect,
    placeholder = 'Buscar por correo o nombre...',
    fetchUsuarios,
}: {
    onSelect: (usuario: PickableUser) => void;
    placeholder?: string;
    /** Por defecto busca en /api/admin/usuarios (solo Admin). Pasa una
     * funcion distinta (ej. authApi.buscarUsuarios) para reutilizar este
     * componente desde paneles de Catedratico/Auxiliar. */
    fetchUsuarios?: (query: string, limite: number) => Promise<ApiResult<{ items: PickableUser[] }>>;
}) {
    const [query, setQuery] = useState('');
    const [resultados, setResultados] = useState<PickableUser[]>([]);
    const [seleccionado, setSeleccionado] = useState<PickableUser | null>(null);

    const buscar = fetchUsuarios ?? ((q: string, limite: number) => adminApi.listUsuarios(q, limite));

    useEffect(() => {
        if (!query || seleccionado) {
            setResultados([]);
            return;
        }
        const t = setTimeout(() => {
            buscar(query, 8).then((res) => {
                if (res.ok) setResultados(res.data.items);
            });
        }, 300);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query, seleccionado]);

    function handlePick(u: PickableUser) {
        setSeleccionado(u);
        setQuery(`${u.nombre} ${u.apellido} — ${u.correoInstitucional}`);
        setResultados([]);
        onSelect(u);
    }

    return (
        <div className="relative">
            <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setSeleccionado(null);
                    }}
                    placeholder={placeholder}
                    className="w-full rounded-lg border border-brand-100 bg-brand-100/40 py-2 pl-9 pr-3 text-sm text-brand-950 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
            </div>

            {resultados.length > 0 && (
                <ul className="absolute z-10 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg">
                    {resultados.map((u) => (
                        <li key={u.usuarioId}>
                            <button
                                type="button"
                                onClick={() => handlePick(u)}
                                className="flex w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-brand-100/60"
                            >
                                <span className="font-medium text-brand-950">
                                    {u.nombre} {u.apellido}
                                </span>
                                <span className="text-xs text-slate-400">
                                    {u.correoInstitucional} {u.roles ? `· ${u.roles.join(', ') || 'sin roles'}` : ''}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
