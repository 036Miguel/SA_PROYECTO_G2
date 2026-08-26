import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { catalogApi, CapituloBody, MaterialAdjuntoBody } from '../api/catalogApi';
import { catalogStaffApi } from '../api/catalogStaffApi';
import { formatClock } from '../utils/format';

interface ClaseContentManagerProps {
claseId: string;
}

const CAPITULO_VACIO = { titulo: '', tiempoInicioSegundos: 0, orden: 0 };

/**
 * Panel de gestion (Catedratico/Auxiliar, ver docenteService en el
 * backend) para los dos modulos de Fase 2 anclados a una clase:
 * capitulos con marca de tiempo y material adjunto versionado. Se
 * incrusta dentro de SeccionDetailPage al expandir una clase.
 */
export function ClaseContentManager({ claseId }: ClaseContentManagerProps) {
const [capitulos, setCapitulos] = useState<CapituloBody[]>([]);
const [materiales, setMateriales] = useState<MaterialAdjuntoBody[]>([]);
const [formCapitulo, setFormCapitulo] = useState(CAPITULO_VACIO);
const [mensajeCapitulo, setMensajeCapitulo] = useState<string | null>(null);
const [mensajeMaterial, setMensajeMaterial] = useState<string | null>(null);
const [subiendo, setSubiendo] = useState(false);
// null mientras carga; 0 significa "duracion no registrada" (sin tope superior).
const [duracionSegundos, setDuracionSegundos] = useState<number | null>(null);

async function cargarCapitulos() {
    const res = await catalogApi.getCapitulos(Number(claseId));
    if (res.ok) setCapitulos(res.data.items);
}

async function cargarMateriales() {
    const res = await catalogApi.getMateriales(Number(claseId));
    if (res.ok) setMateriales(res.data.items);
}

useEffect(() => {
    cargarCapitulos();
    cargarMateriales();
    catalogApi.getClaseDetalle(Number(claseId)).then((res) => {
        if (res.ok && res.data.found) setDuracionSegundos(res.data.resumen.duracionSegundos);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
}, [claseId]);

const excedeDuracion =
    duracionSegundos !== null && duracionSegundos > 0 && formCapitulo.tiempoInicioSegundos >= duracionSegundos;

async function handleCrearCapitulo(e: FormEvent) {
    e.preventDefault();
    if (excedeDuracion) {
        setMensajeCapitulo('El tiempo de inicio debe ser menor a la duración de la clase (ver arriba).');
        return;
    }
    const res = await catalogStaffApi.crearCapitulo(claseId, {
        ...formCapitulo,
        orden: capitulos.length,
    });
    setMensajeCapitulo(res.data.message);
    if (res.data.success) {
        setFormCapitulo(CAPITULO_VACIO);
        cargarCapitulos();
    }
}

async function handleEliminarCapitulo(capituloId: string) {
    const res = await catalogStaffApi.eliminarCapitulo(capituloId);
    if (res.data.success) cargarCapitulos();
}

async function handleSubirMaterial(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    setSubiendo(true);
    const res = await catalogStaffApi.subirMaterial(claseId, archivo);
    setMensajeMaterial(res.data.message);
    if (res.data.success) cargarMateriales();
    setSubiendo(false);
    e.target.value = '';
}

async function handleEliminarMaterial(adjuntoId: string) {
    const res = await catalogStaffApi.eliminarMaterial(adjuntoId);
    if (res.data.success) cargarMateriales();
}

return (
    <div className="grid grid-cols-1 gap-4 border-t border-slate-100 bg-brand-100/20 p-4 sm:grid-cols-2">
        <div>
            <h4 className="mb-0.5 text-xs font-bold uppercase tracking-wide text-brand-700">Capítulos</h4>
            <p className="mb-2 text-[11px] text-slate-400">
                {duracionSegundos === null
                    ? 'Cargando duración de la clase…'
                    : duracionSegundos > 0
                      ? `Duración de la clase: ${formatClock(duracionSegundos)} (${duracionSegundos} s) — el tiempo de inicio debe ser menor a este valor.`
                      : 'Esta clase no tiene duración registrada; no se limita el tiempo de inicio.'}
            </p>
            <ul className="mb-3 space-y-1">
                {capitulos.length === 0 && <li className="text-xs text-slate-400">Sin capítulos todavía.</li>}
                {capitulos.map((c) => (
                    <li key={c.capituloId} className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs shadow-sm">
                        <span>
                            <span className="mr-2 rounded bg-brand-100 px-1.5 py-0.5 font-mono font-semibold text-brand-700">
                                {formatClock(c.tiempoInicioSegundos)}
                            </span>
                            {c.titulo}
                        </span>
                        <button onClick={() => handleEliminarCapitulo(c.capituloId)} aria-label="Eliminar capítulo">
                            <Trash2 className="h-3.5 w-3.5 text-slate-400 hover:text-red-600" />
                        </button>
                    </li>
                ))}
            </ul>
            <form onSubmit={handleCrearCapitulo} className="flex flex-wrap gap-2">
                <input
                    value={formCapitulo.titulo}
                    onChange={(e) => setFormCapitulo({ ...formCapitulo, titulo: e.target.value })}
                    placeholder="Título del capítulo"
                    required
                    className="min-w-[140px] flex-1 rounded-lg border border-brand-100 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                    type="number"
                    min={0}
                    max={duracionSegundos && duracionSegundos > 0 ? duracionSegundos - 1 : undefined}
                    value={formCapitulo.tiempoInicioSegundos}
                    onChange={(e) => setFormCapitulo({ ...formCapitulo, tiempoInicioSegundos: Number(e.target.value) })}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="Segundos"
                    required
                    className={`w-24 rounded-lg border bg-white px-2.5 py-1.5 text-xs ${excedeDuracion ? 'border-red-400 text-red-600' : 'border-brand-100'}`}
                />
                <button
                    type="submit"
                    disabled={excedeDuracion}
                    className="flex items-center gap-1 rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar
                </button>
            </form>
            {mensajeCapitulo && <p className="mt-1 text-[11px] text-brand-600">{mensajeCapitulo}</p>}
        </div>

        <div>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-brand-700">Material Adjunto</h4>
            <ul className="mb-3 space-y-1">
                {materiales.length === 0 && <li className="text-xs text-slate-400">Sin materiales todavía.</li>}
                {materiales.map((m) => (
                    <li key={m.adjuntoId} className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs shadow-sm">
                        <span className="truncate">
                            {m.nombreOriginal} {m.version > 1 && <span className="text-slate-400">v{m.version}</span>}
                        </span>
                        <button onClick={() => handleEliminarMaterial(m.adjuntoId)} aria-label="Eliminar material">
                            <Trash2 className="h-3.5 w-3.5 text-slate-400 hover:text-red-600" />
                        </button>
                    </li>
                ))}
            </ul>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800 w-fit">
                <Upload className="h-3.5 w-3.5" />
                {subiendo ? 'Subiendo…' : 'Subir archivo'}
                <input type="file" onChange={handleSubirMaterial} disabled={subiendo} className="hidden" />
            </label>
            {mensajeMaterial && <p className="mt-1 text-[11px] text-brand-600">{mensajeMaterial}</p>}
        </div>
    </div>
);
}
