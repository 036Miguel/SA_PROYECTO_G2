import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Award, Download, ExternalLink, ShieldAlert } from 'lucide-react';
import { AppLayout } from '../layout/AppLayout';
import { academixApi, AcademixError, CertificadoAcademix } from '../api/academixApi';
import { AvisoAcademix } from '../components/academix/AvisoAcademix';
import { BotonCopiar } from '../components/academix/BotonCopiar';
import {
    esCertificadoRevocado,
    puedeDescargarCertificadoPdf,
    resolverUrlVerificacion,
} from '../utils/certificadosAcademix';
import { etiquetaEstadoCertificado, formatearFecha, mensajeAcademix } from '../utils/academixUi';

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
                res.error.kind === 'no_disponible' || res.error.kind === 'sin_carne'
                    ? mensajeAcademix(res.error).texto
                    : 'No pudimos descargar el PDF. Intenta de nuevo.';
            setErroresDescarga((prev) => ({ ...prev, [id]: msg }));
        }
        setDescargandoId(null);
    }

    return (
        <AppLayout title="Mis certificados">
            <Link
                to="/cuenta"
                className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700"
            >
                <ArrowLeft className="h-4 w-4" />
                Volver a mi cuenta
            </Link>

            <h2 className="text-xl font-bold text-brand-950">Mis certificados</h2>
            <p className="mt-1 text-sm text-slate-500">Los certificados de los talleres a los que asististe</p>

            <div className="mt-5 max-w-3xl space-y-3">
                {cargando && <p className="text-sm text-slate-400">Cargando certificados…</p>}

                {!cargando && errorCarga && <AvisoAcademix error={errorCarga} onReintentar={() => void cargar()} />}

                {!cargando && !errorCarga && items.length === 0 && (
                    <p className="rounded-xl2 bg-white p-6 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
                        Aún no tienes certificados. Se generan cuando registras tu asistencia a un taller.
                    </p>
                )}

                {!cargando &&
                    items.map((c) => {
                        const estilo = etiquetaEstadoCertificado(c.estado, c.fechaExpiracion);
                        const revocado = esCertificadoRevocado(c);
                        const descargando = descargandoId === c.certificadoId;
                        const puedeDescargar = puedeDescargarCertificadoPdf(c, descargando);
                        const urlVerificacion = resolverUrlVerificacion(c);
                        const errorPdf = erroresDescarga[c.certificadoId];
                        const codigo = c.codigoAutenticidad || c.codigoVerificacion;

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
                                            {c.curso && <p className="mt-0.5 text-xs text-slate-500">{c.curso}</p>}
                                        </div>
                                    </div>
                                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${estilo.clase}`}>
                                        {estilo.texto}
                                    </span>
                                </div>

                                <div className="mt-3 space-y-1 text-xs text-slate-500">
                                    <p>Emitido el {formatearFecha(c.fechaEmision) || '—'}</p>
                                    <p className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                        Código de autenticidad:{' '}
                                        <span className="font-mono">{codigo}</span>
                                        <BotonCopiar valor={codigo} etiqueta="código de autenticidad" />
                                    </p>
                                </div>

                                {revocado && (
                                    <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                                        <ShieldAlert className="h-3.5 w-3.5 flex-shrink-0" />
                                        Este certificado fue revocado y ya no se puede descargar.
                                    </p>
                                )}

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                                    {urlVerificacion ? (
                                        <a
                                            href={urlVerificacion}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-bold text-brand-700 hover:bg-slate-50"
                                        >
                                            Verificar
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

                                {errorPdf && <p className="mt-2 text-xs text-amber-700">{errorPdf}</p>}
                            </div>
                        );
                    })}
            </div>
        </AppLayout>
    );
}
