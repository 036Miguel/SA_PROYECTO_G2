import { FormEvent, useState } from 'react';
import { Globe, Lock } from 'lucide-react';
import { ModalBase } from './ModalBase';
import { PlaylistAckBody, PlaylistFormData } from '../../api/playlistApi';
import { ApiResult } from '../../api/httpClient';

const MAX_NOMBRE = 120;
const MAX_DESCRIPCION = 500;

interface PlaylistFormModalProps {
    modo: 'crear' | 'editar';
    inicial?: PlaylistFormData;
    onClose: () => void;
    onGuardar: (data: PlaylistFormData) => Promise<ApiResult<PlaylistAckBody>>;
    onGuardado: (ack: PlaylistAckBody) => void;
}

export function PlaylistFormModal({ modo, inicial, onClose, onGuardar, onGuardado }: PlaylistFormModalProps) {
    const [nombre, setNombre] = useState(inicial?.nombre ?? '');
    const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? '');
    const [esPublica, setEsPublica] = useState(inicial?.esPublica ?? false);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        if (nombre.trim().length === 0) return;
        setGuardando(true);
        setError(null);
        const res = await onGuardar({ nombre: nombre.trim(), descripcion: descripcion.trim(), esPublica });
        setGuardando(false);

        if (res.ok && res.data.success) {
            onGuardado(res.data);
        } else {
            setError(res.data?.message ?? 'No se pudo guardar la playlist.');
        }
    }

    const opcionVisibilidad = (activa: boolean) =>
        `flex flex-1 items-center gap-2 rounded-lg border p-2.5 text-left transition ${activa ? 'border-brand-700 bg-brand-100/60' : 'border-slate-200 hover:bg-slate-50'
        }`;

    return (
        <ModalBase
            titulo={modo === 'crear' ? 'Crear nueva playlist' : 'Editar playlist'}
            subtitulo="Agrupa clases para estudiar o compartir"
            onClose={onClose}
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600">
                        Nombre de la playlist <span className="text-red-500">*</span>
                    </span>
                    <input
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        maxLength={MAX_NOMBRE}
                        placeholder="Ej. Repaso Examen Parcial 1"
                        autoFocus
                        className="w-full rounded-lg border border-slate-200 p-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none"
                    />
                </label>

                <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600">
                        Descripción <span className="font-normal text-slate-400">(opcional)</span>
                    </span>
                    <textarea
                        value={descripcion}
                        onChange={(e) => setDescripcion(e.target.value)}
                        maxLength={MAX_DESCRIPCION}
                        rows={3}
                        placeholder="¿Para qué es esta playlist? ¿Quién debería verla?"
                        className="w-full resize-y rounded-lg border border-slate-200 p-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none"
                    />
                </label>

                <fieldset>
                    <legend className="mb-1 text-xs font-semibold text-slate-600">Visibilidad</legend>
                    <div className="flex gap-2">
                        <button type="button" onClick={() => setEsPublica(false)} className={opcionVisibilidad(!esPublica)}>
                            <Lock className="h-4 w-4 flex-shrink-0 text-brand-700" />
                            <span>
                                <span className="block text-xs font-bold text-brand-950">Privada</span>
                                <span className="block text-[11px] text-slate-500">Solo tú la ves</span>
                            </span>
                        </button>
                        <button type="button" onClick={() => setEsPublica(true)} className={opcionVisibilidad(esPublica)}>
                            <Globe className="h-4 w-4 flex-shrink-0 text-brand-700" />
                            <span>
                                <span className="block text-xs font-bold text-brand-950">Pública</span>
                                <span className="block text-[11px] text-slate-500">Con enlace</span>
                            </span>
                        </button>
                    </div>
                </fieldset>

                {error && <p className="text-xs text-red-600">{error}</p>}

                <div className="flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                        Cancelar
                    </button>
                    <button
                        type="submit"
                        disabled={guardando || nombre.trim().length === 0}
                        className="rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
                    >
                        {guardando ? 'Guardando…' : modo === 'crear' ? 'Crear playlist' : 'Guardar cambios'}
                    </button>
                </div>
            </form>
        </ModalBase>
    );
}
