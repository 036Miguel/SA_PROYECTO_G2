import { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import { Clock, Download, FileDown, NotebookPen, Save, Trash2 } from 'lucide-react';
import 'katex/dist/katex.min.css';
import 'highlight.js/styles/github.css';
import { playbackApi } from '../api/playbackApi';

import type { Plugin } from 'unified';
import type { Root } from 'mdast';

interface NotesEditorProps {
    claseId: number;
    tituloClase: string;
    /** Segundo actual del reproductor. ClaseDetailPage lo conecta a YouTubePlayer.getCurrentTime(). */
    getCurrentTime: () => number;
    /** Salto del reproductor al hacer clic en una marca ya insertada. */
    onSeek: (segundos: number) => void;
}

const AUTOSAVE_DEBOUNCE_MS = 2_500;
const MARCA_RE = /\[(\d{1,2}):([0-5]\d)(?::([0-5]\d))?\]/g;

/** Segundos -> "[MM:SS]" o "[H:MM:SS]", el formato que valida playback-service. */
function marcaDesdeSegundos(total: number): string {
    const s = Math.max(0, Math.floor(total));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(sec).padStart(2, '0');
    return h > 0 ? `[${h}:${mm}:${ss}]` : `[${mm}:${ss}]`;
}

/**
 * Plugin remark que convierte cada "[MM:SS]" del texto en un enlace
 * interno "#t=<segundos>". El renderer de <a> de NotesEditor intercepta
 * ese esquema y lo pinta como boton que llama a onSeek().
 */
const remarkTimeMarks: Plugin<[], Root> = () => (tree) => {
    const walk = (node: { children?: unknown[] }) => {
        if (!Array.isArray(node.children)) return;
        const salida: unknown[] = [];
        for (const hijo of node.children as Array<{ type: string; value?: string; children?: unknown[] }>) {
            if (hijo.type !== 'text' || typeof hijo.value !== 'string') {
                walk(hijo);
                salida.push(hijo);
                continue;
            }
            const texto = hijo.value;
            const re = new RegExp(MARCA_RE.source, 'g');
            let ultimo = 0;
            let m: RegExpExecArray | null;
            let hubo = false;
            while ((m = re.exec(texto)) !== null) {
                hubo = true;
                if (m.index > ultimo) salida.push({ type: 'text', value: texto.slice(ultimo, m.index) });
                const h = m[3] ? Number(m[1]) : 0;
                const min = m[3] ? Number(m[2]) : Number(m[1]);
                const sec = m[3] ? Number(m[3]) : Number(m[2]);
                salida.push({
                    type: 'link',
                    url: `#t=${h * 3600 + min * 60 + sec}`,
                    children: [{ type: 'text', value: m[0] }],
                });
                ultimo = m.index + m[0].length;
            }
            if (!hubo) {
                salida.push(hijo);
            } else if (ultimo < texto.length) {
                salida.push({ type: 'text', value: texto.slice(ultimo) });
            }
        }
        node.children = salida;
    };
    walk(tree as unknown as { children?: unknown[] });
};

export function NotesEditor({ claseId, tituloClase, getCurrentTime, onSeek }: NotesEditorProps) {
    const [contenido, setContenido] = useState('');
    const [cargado, setCargado] = useState(false);
    const [existeGuardado, setExisteGuardado] = useState(false);
    const [guardando, setGuardando] = useState(false);
    const [estado, setEstado] = useState<{ tipo: 'ok' | 'error' | 'info'; texto: string } | null>(null);
    const [sucio, setSucio] = useState(false);

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const contenidoRef = useRef('');

    useEffect(() => {
        contenidoRef.current = contenido;
    }, [contenido]);

    // Carga inicial del apunte de esta clase (si existe).
    useEffect(() => {
        if (!claseId) return;
        let cancelado = false;
        setCargado(false);
        playbackApi
            .getApunte(claseId)
            .then((res) => {
                if (cancelado) return;
                if (res.ok && res.data.found) {
                    setContenido(res.data.contenidoMarkdown);
                    setExisteGuardado(true);
                } else {
                    setContenido('');
                    setExisteGuardado(false);
                }
                setSucio(false);
                setEstado(null);
                setCargado(true);
            })
            .catch(() => {
                if (cancelado) return;
                setEstado({ tipo: 'error', texto: 'No se pudo cargar el apunte.' });
                setCargado(true);
            });
        return () => {
            cancelado = true;
        };
    }, [claseId]);

    const guardar = useCallback(
        async (texto: string): Promise<void> => {
            if (texto.trim().length === 0) return;
            setGuardando(true);
            try {
                const res = await playbackApi.guardarApunte(claseId, texto);
                if (res.ok && res.data.success) {
                    setExisteGuardado(true);
                    setSucio(false);
                    setEstado({ tipo: 'ok', texto: `Guardado · ${new Date().toLocaleTimeString('es-GT')}` });
                } else {
                    // El backend valida el rango de las marcas contra la duracion
                    // de la clase; si falla, conserva el texto y muestra el motivo.
                    setEstado({ tipo: 'error', texto: res.data.message || 'No se pudo guardar el apunte.' });
                }
            } catch {
                setEstado({ tipo: 'error', texto: 'Servicio de apuntes no disponible.' });
            } finally {
                setGuardando(false);
            }
        },
        [claseId]
    );

    // Autoguardado con debounce mientras se escribe.
    useEffect(() => {
        if (!cargado || !sucio) return;
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            void guardar(contenidoRef.current);
        }, AUTOSAVE_DEBOUNCE_MS);
        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, [contenido, cargado, sucio, guardar]);

    // Guardado de seguridad al desmontar (cambiar de clase / salir de la pagina).
    useEffect(() => {
        return () => {
            if (sucio && contenidoRef.current.trim().length > 0) void guardar(contenidoRef.current);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
        setContenido(e.target.value);
        setSucio(true);
    }

    function insertarMarca() {
        const ta = textareaRef.current;
        const marca = `${marcaDesdeSegundos(getCurrentTime())} `;
        const inicio = ta ? ta.selectionStart : contenido.length;
        const fin = ta ? ta.selectionEnd : contenido.length;
        const siguiente = contenido.slice(0, inicio) + marca + contenido.slice(fin);
        setContenido(siguiente);
        setSucio(true);
        requestAnimationFrame(() => {
            if (!ta) return;
            ta.focus();
            const pos = inicio + marca.length;
            ta.setSelectionRange(pos, pos);
        });
    }

    async function guardarAhora() {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        await guardar(contenido);
    }

    async function eliminar() {
        if (!existeGuardado) return;
        if (!window.confirm('¿Eliminar el apunte de esta clase? No se puede deshacer.')) return;
        try {
            const res = await playbackApi.eliminarApunte(claseId);
            if (res.ok && res.data.success) {
                setContenido('');
                setExisteGuardado(false);
                setSucio(false);
                setEstado({ tipo: 'info', texto: 'Apunte eliminado.' });
            } else {
                setEstado({ tipo: 'error', texto: res.data.message || 'No se pudo eliminar el apunte.' });
            }
        } catch {
            setEstado({ tipo: 'error', texto: 'Servicio de apuntes no disponible.' });
        }
    }

    function nombreArchivo(ext: string): string {
        const base = tituloClase.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        return `apunte-${base || `clase-${claseId}`}.${ext}`;
    }

    function exportarMarkdown() {
        const blob = new Blob([contenido], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = nombreArchivo('md');
        a.click();
        URL.revokeObjectURL(url);
    }

    function exportarPdf() {
        // Sin librerias: el motor de PDF del navegador ("Guardar como PDF"
        // en el dialogo de impresion). El CSS @media print de index.css deja
        // visible solo #notes-print-area. document.title fija el nombre de
        // archivo que propone el navegador.
        const original = document.title;
        document.title = nombreArchivo('pdf').replace(/\.pdf$/, '');
        const restaurar = () => {
            document.title = original;
            window.removeEventListener('afterprint', restaurar);
        };
        window.addEventListener('afterprint', restaurar);
        window.print();
        window.setTimeout(restaurar, 2_000);
    }

    const colorEstado =
        estado?.tipo === 'error'
            ? 'text-rose-600'
            : estado?.tipo === 'ok'
              ? 'text-emerald-600'
              : 'text-slate-500';

    return (
        <section className="mt-6 rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-brand-950">
                    <NotebookPen className="h-4 w-4" />
                    Cuaderno de apuntes
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                    <button
                        type="button"
                        onClick={insertarMarca}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-100 px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-200"
                    >
                        <Clock className="h-3.5 w-3.5" />
                        Insertar marca
                    </button>
                    <button
                        type="button"
                        onClick={guardarAhora}
                        disabled={guardando || contenido.trim().length === 0}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
                    >
                        <Save className="h-3.5 w-3.5" />
                        {guardando ? 'Guardando…' : 'Guardar'}
                    </button>
                    <button
                        type="button"
                        onClick={exportarMarkdown}
                        disabled={contenido.trim().length === 0}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                    >
                        <Download className="h-3.5 w-3.5" />
                        .md
                    </button>
                    <button
                        type="button"
                        onClick={exportarPdf}
                        disabled={contenido.trim().length === 0}
                        title="Abre el diálogo de impresión — elegí «Guardar como PDF»"
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                    >
                        <FileDown className="h-3.5 w-3.5" />
                        PDF
                    </button>
                    {existeGuardado && (
                        <button
                            type="button"
                            onClick={eliminar}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                            Eliminar
                        </button>
                    )}
                </div>
            </div>

            {estado && <p className={`mb-2 text-xs font-medium ${colorEstado}`}>{estado.texto}</p>}

            {!cargado ? (
                <p className="py-8 text-center text-sm text-slate-400">Cargando apunte…</p>
            ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <textarea
                        ref={textareaRef}
                        value={contenido}
                        onChange={handleChange}
                        spellCheck
                        placeholder={
                            'Escribe tus apuntes en Markdown.\n\n' +
                            'Usa "Insertar marca" para anclar un momento del video: [MM:SS]\n' +
                            'Al hacer clic sobre una marca en la vista previa, el video salta a ese punto.'
                        }
                        className="min-h-[18rem] w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                    />

                    <div
                        id="notes-print-area"
                        className="markdown-preview min-h-[18rem] overflow-auto rounded-lg border border-slate-200 p-3 text-sm text-slate-800"
                    >
                        <h2 className="mb-3 hidden text-lg font-bold print:block">Apuntes — {tituloClase}</h2>
                        {contenido.trim().length === 0 ? (
                            <p className="text-xs text-slate-400">La vista previa aparecerá aquí.</p>
                        ) : (
                            <ReactMarkdown
                                remarkPlugins={[remarkGfm, remarkMath, remarkTimeMarks]}
                                rehypePlugins={[rehypeHighlight, rehypeKatex]}
                                components={{
                                    a({ href, children }) {
                                        if (href && href.startsWith('#t=')) {
                                            const segundos = Number(href.slice(3));
                                            return (
                                                <button
                                                    type="button"
                                                    onClick={() => onSeek(segundos)}
                                                    className="mx-0.5 rounded bg-brand-100 px-1 py-0.5 font-mono text-[0.8em] font-semibold text-brand-700 hover:bg-brand-200"
                                                >
                                                    {children}
                                                </button>
                                            );
                                        }
                                        return (
                                            <a href={href} target="_blank" rel="noreferrer" className="text-brand-700 underline">
                                                {children}
                                            </a>
                                        );
                                    },
                                }}
                            >
                                {contenido}
                            </ReactMarkdown>
                        )}
                    </div>
                </div>
            )}
        </section>
    );
}
