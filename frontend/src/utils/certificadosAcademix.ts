import type { EstadoCertificadoAcademix } from '../api/academixApi';

/**
 * Reglas puras de la billetera de certificaciones de Academix (RF-070..RF-072,
 * criterio B3.3). Separadas de React para probarlas de forma determinista.
 */

const ESTILO_ESTADO_CERTIFICADO: Record<EstadoCertificadoAcademix, { texto: string; clase: string }> = {
  valido: { texto: 'Válido', clase: 'bg-emerald-100 text-emerald-700' },
  revocado: { texto: 'Revocado', clase: 'bg-red-100 text-red-700' },
};

export function etiquetaEstadoCertificado(estado: EstadoCertificadoAcademix): { texto: string; clase: string } {
  return ESTILO_ESTADO_CERTIFICADO[estado] ?? { texto: String(estado), clase: 'bg-slate-100 text-slate-500' };
}

export function esCertificadoRevocado(certificado: { estado?: string } | null | undefined): boolean {
  return certificado?.estado === 'revocado';
}

/**
 * Criterio B3.3: si un certificado esta revocado, se muestra como tal y se
 * deshabilita la descarga del PDF.
 */
export function puedeDescargarCertificadoPdf(
  certificado: { estado?: string } | null | undefined,
  descargando = false
): boolean {
  return certificado?.estado === 'valido' && !descargando;
}

/**
 * Resuelve la URL publica de verificacion aceptando tanto camelCase
 * (`urlVerificacion`) como snake_case (`url_verificacion`) y solo permite
 * esquemas http/https para evitar inyeccion en enlaces externos.
 */
export function resolverUrlVerificacion(
  certificado: { urlVerificacion?: unknown; url_verificacion?: unknown } | null | undefined
): string | null {
  if (!certificado) return null;
  const candidata =
    typeof certificado.urlVerificacion === 'string' && certificado.urlVerificacion.trim()
      ? certificado.urlVerificacion.trim()
      : typeof certificado.url_verificacion === 'string' && certificado.url_verificacion.trim()
        ? certificado.url_verificacion.trim()
        : '';
  if (!candidata) return null;
  return /^https?:\/\/\S+$/i.test(candidata) ? candidata : null;
}

/**
 * Extrae el nombre del archivo desde Content-Disposition o usa el nombre
 * seguro por defecto `certificado-${certificadoId}.pdf`.
 */
export function extraerNombreArchivoPdf(
  contentDisposition: string | null | undefined,
  certificadoId: string
): string {
  const idLimpio = certificadoId.replace(/[^A-Za-z0-9_-]/g, '') || 'academix';
  const fallback = `certificado-${idLimpio}.pdf`;
  if (typeof contentDisposition !== 'string' || !contentDisposition.trim()) {
    return fallback;
  }
  const matchUtf8 = /filename\*\s*=\s*UTF-8''([^;\r\n]+)/i.exec(contentDisposition);
  const matchSimple = /filename\s*=\s*(?:"([^"\r\n]+)"|([^;\s\r\n]+))/i.exec(contentDisposition);
  let bruto = '';
  if (matchUtf8?.[1]) {
    try {
      bruto = decodeURIComponent(matchUtf8[1].trim());
    } catch {
      bruto = matchUtf8[1].trim();
    }
  } else if (matchSimple) {
    bruto = (matchSimple[1] ?? matchSimple[2] ?? '').trim();
  }
  const sinRutas = bruto.replace(/^.*[/\\]/, '').replace(/[\r\n\0]/g, '').trim();
  if (!sinRutas || !/^[A-Za-z0-9._-]+$/.test(sinRutas)) {
    return fallback;
  }
  return sinRutas.toLowerCase().endsWith('.pdf') ? sinRutas : `${sinRutas}.pdf`;
}
