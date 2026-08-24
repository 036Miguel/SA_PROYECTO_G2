/**
 * Validacion pura (sin acceso a BD ni disco) de un archivo candidato a
 * Material Adjunto. Whitelist de extensiones + MIME esperado + tope de
 * tamano, para bloquear ejecutables/binarios no permitidos ANTES de
 * escribir nada a disco (requisito del enunciado: "validara el tipo
 * MIME para evitar la subida de archivos maliciosos o ejecutables").
 *
 * Misma regla de negocio replicada en analytics-service (Python) como
 * validador independiente — ver app/validation/attachment_validator.py.
 */

export const MAX_ATTACHMENT_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export const ALLOWED_EXTENSIONS_MIME: Record<string, string[]> = {
  '.pdf': ['application/pdf'],
  '.zip': ['application/zip', 'application/x-zip-compressed'],
  '.py': ['text/x-python', 'text/plain', 'application/octet-stream'],
  '.go': ['text/x-go', 'text/plain', 'application/octet-stream'],
  '.sql': ['application/sql', 'text/plain', 'application/octet-stream'],
  '.md': ['text/markdown', 'text/plain'],
  '.txt': ['text/plain'],
  '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
};

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

function getExtension(nombreArchivo: string): string {
  const idx = nombreArchivo.lastIndexOf('.');
  if (idx === -1) return '';
  return nombreArchivo.slice(idx).toLowerCase();
}

export function validateAttachmentFile(
  nombreOriginal: string,
  mimeType: string,
  tamanoBytes: number
): ValidationResult {
  if (!nombreOriginal || nombreOriginal.trim().length === 0) {
    return { valid: false, reason: 'El nombre del archivo es obligatorio.' };
  }

  const extension = getExtension(nombreOriginal);
  if (!extension || !(extension in ALLOWED_EXTENSIONS_MIME)) {
    return {
      valid: false,
      reason: `Extensión "${extension || '(sin extensión)'}" no permitida. Extensiones válidas: ${Object.keys(
        ALLOWED_EXTENSIONS_MIME
      ).join(', ')}.`,
    };
  }

  const mimesPermitidos = ALLOWED_EXTENSIONS_MIME[extension];
  if (!mimesPermitidos.includes(mimeType)) {
    return {
      valid: false,
      reason: `El tipo MIME "${mimeType}" no corresponde a la extensión "${extension}".`,
    };
  }

  if (!Number.isInteger(tamanoBytes) || tamanoBytes <= 0) {
    return { valid: false, reason: 'El tamaño del archivo es inválido.' };
  }

  if (tamanoBytes > MAX_ATTACHMENT_SIZE_BYTES) {
    return {
      valid: false,
      reason: `El archivo excede el tamaño máximo permitido (${MAX_ATTACHMENT_SIZE_BYTES / (1024 * 1024)} MB).`,
    };
  }

  return { valid: true };
}
