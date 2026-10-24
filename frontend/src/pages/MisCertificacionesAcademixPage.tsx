import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Award, Download, ExternalLink, ShieldAlert } from 'lucide-react';
import { AppLayout } from '../layout/AppLayout';
import { academixApi, AcademixError, CertificadoAcademix } from '../api/academixApi';
import {
    esCertificadoRevocado,
    etiquetaEstadoCertificado,
    puedeDescargarCertificadoPdf,
    resolverUrlVerificacion,
} from '../utils/certificadosAcademix';

function formatFecha(iso: string | undefined): string {
    if (!iso) return '';
    const fecha = new Date(iso);
    return Number.isNaN(fecha.getTime()) ? iso : fecha.toLocaleDateString('es-GT');
}

function dispararDescargaNavegador(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    try {
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = filename;
        enlace.rel = 'noopener';
        document.body.appendChild(enlace);
        enlace.click();
        document.body.removeChild(enlace);
    } finally {
        setTimeout(() => URL.revokeObjectURL(url), 0);
    }
}

function mensajeErrorCarga(error: AcademixError): string {
    if (error.kind === 'no_disponible') {
        const espera = error.retryAfterSegundos ? ` Intenta de nuevo en ${error.retryAfterSegundos} s.` : '';
        return `No se pudieron cargar tus certificaciones: Academix no está disponible en este momento.${espera}`;
    }
    if (error.kind === 'error') {
        return 'No se pudieron cargar tus certificaciones en este momento.';
    }
    return error.message;
}

/**
 * Billetera de certificaciones del estudiante emitidas por Academix
 * (RF-070..RF-072, criterio B3.3).
 */
export function MisCertificacionesAcademixPage() {
    const [items, setItems] = useState<CertificadoAcademix[]>([]);
    const [cargando, setCargando] = useState(true);
    const [errorCarga, setErrorCarga] = useState<AcademixError | null>(null);
    const [descargandoId, setDescargandoId] = useState<string | null>(null);
    const [erroresDescarga, setErroresDescarga] = useState<Record<string, string>>({});

    const cargar = useCallback(async () => {
        setCargando(true);
        setErrorCarga(null);
        const r = await academixApi.listarCertificados();
        if (r.ok) {
            setItems(r.data.items);
        } else {
            setItems([]);
            setErrorCarga(r.error);
        }
        setCargando(false);
    }, []);

    useEffect(() => {
        void cargar();
    }, [cargar]);

    async function handleDescargarPdf(certificado: CertificadoAcademix) {
        if (!puedeDescargarCertificadoPdf(certificado, descargandoId === certificado.certificadoId)) {
            return;
        }
        const id = certificado.certificadoId;
        setDescargandoId(id);
        setErroresDescarga((prev) => {
            const copia = { ...prev };
            delete copia[id];
            return copia;
        });

        const res = await academixApi.descargarCertificadoPdf(id);
        if (res.ok) {
            dispararDescargaNavegador(res.blob, res.filename);
        } else {
            const msg =
                res.error.kind === 'no_disponible'
                    ? `Academix no está disponible para descargar el PDF.${
                          res.error.retryAfterSegundos ? ` Intenta en ${res.error.retryAfterSegundos} s.` : ''
                      }`
                    : res.error.message;
            setErroresDescarga((prev) => ({ ...prev, [id]: msg }));
        }
        setDescargandoId(null);
    }

    return (
        <AppLayout title="Mis certificaciones de Academix">
            <Link
                to="/cuenta"
                className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700"
            >
                <ArrowLeft className="h-4 w-4" />
                Volver a mi cuenta
            </Link>

            <h2 className="text-xl font-bold text-brand-950">Mis certificaciones de Academix</h2>
            <p className="mt-1 text-sm text-slate-500">
                Diplomas y certificados de talleres que completaste en Academix
            </p>

            <div className="mt-5 max-w-3xl space-y-3">
                {cargando && <p className="text-sm text-slate-400">Cargando certificaciones…</p>}

                {!cargando && errorCarga?.kind === 'sin_carne' && (
                    <div className="rounded-xl2 bg-amber-50 p-5 text-sm text-amber-800 shadow-sm ring-1 ring-amber-200">
                        <p className="font-semibold">Necesitas registrar tu carné en tu perfil para consultar tus certificaciones.</p>
                        <Link
                            to="/cuenta"
                            className="mt-2 inline-block font-bold text-brand-700 hover:underline"
                        >
                            Registrar mi carné
                        </Link>
                    </div>
                )}

                {!cargando && errorCarga && errorCarga.kind !== 'sin_carne' && (
                    <div className="flex items-center justify-between gap-3 rounded-xl2 bg-white p-5 text-sm text-red-600 shadow-sm ring-1 ring-slate-100">
                        <span>{mensajeErrorCarga(errorCarga)}</span>
                        <button
                            type="button"
                            onClick={() => void cargar()}
                            className="rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800"
                        >
                            Reintentar
                        </button>
                    </div>
                )}

                {!cargando && !errorCarga && items.length === 0 && (
                    <p className="rounded-xl2 bg-white p-6 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
                        Aún no tienes certificaciones emitidas en Academix.
                    </p>
                )}

                {!cargando &&
                    items.map((c) => {
                        const estilo = etiquetaEstadoCertificado(c.estado);
                        const revocado = esCertificadoRevocado(c);
                        const descargando = descargandoId === c.certificadoId;
                        const puedeDescargar = puedeDescargarCertificadoPdf(c, descargando);
                        const urlVerificacion = resolverUrlVerificacion(c);
                        const errorPdf = erroresDescarga[c.certificadoId];

                        return (
                            <div
                                key={c.certificadoId}
                                className="rounded-xl2 bg-white p-5 shadow-sm ring-1 ring-slate-100"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="flex items-start gap-2.5">
                                        <Award className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-500" />
                                        <div>
                                            <p className="text-sm font-bold text-brand-950">
                                                {c.eventoNombre || c.eventoTitulo}
                                            </p>
                                            {(c.curso || typeof c.creditos === 'number') && (
                                                <p className="mt-0.5 text-xs text-slate-500">
                                                    {[
                                                        c.curso,
                                                        typeof c.creditos === 'number'
                                                            ? `${c.creditos} crédito${c.creditos !== 1 ? 's' : ''}`
                                                            : '',
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${estilo.clase}`}>
                                        {estilo.texto}
                                    </span>
                                </div>

                                <div className="mt-3 space-y-1 text-xs text-slate-500">
                                    <p>
                                        Fecha de emisión: {formatFecha(c.fechaEmision) || '—'}
                                        {c.fechaExpiracion && ` · Expira: ${formatFecha(c.fechaExpiracion)}`}
                                    </p>
                                    <p>
                                        Código de verificación:{' '}
                                        <span className="font-mono font-semibold text-brand-950">
                                            {c.codigoVerificacion || c.codigoAutenticidad}
                                        </span>
                                    </p>
                                </div>

                                {revocado && (
                                    <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                                        <ShieldAlert className="h-3.5 w-3.5 flex-shrink-0" />
                                        Este certificado fue revocado; la descarga del PDF está deshabilitada.
                                    </p>
                                )}

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                                    {urlVerificacion ? (
                                        <a
                                            href={urlVerificacion}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                                        >
                                            Verificar autenticidad
                                            <ExternalLink className="h-3.5 w-3.5" />
                                        </a>
                                    ) : (
                                        <span />
                                    )}

                                    <button
                                        type="button"
                                        disabled={!puedeDescargar}
                                        onClick={() => void handleDescargarPdf(c)}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-brand-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        <Download className="h-3.5 w-3.5" />
                                        {descargando ? 'Descargando…' : 'Descargar PDF'}
                                    </button>
                                </div>

                                {errorPdf && <p className="mt-2 text-xs text-red-600">{errorPdf}</p>}
                            </div>
                        );
                    })}
            </div>
        </AppLayout>
    );
}
