import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { env } from '../config/env';

// Whitelist de PRIMERA linea de defensa (rechaza rapido, antes de
// escribir el archivo a disco). catalog-service vuelve a validar
// extension + MIME + tamano como fuente de verdad de negocio — ver
// backend/services/catalog-service/src/utils/attachmentValidator.ts.
const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.zip',
  '.py',
  '.go',
  '.sql',
  '.md',
  '.txt',
  '.pptx',
  '.docx',
]);

export const MAX_ATTACHMENT_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

function ensureUploadsSubdir(claseId: string): string {
  const dir = path.join(env.uploadsDir, claseId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    try {
      const claseId = req.params.claseId;
      cb(null, ensureUploadsSubdir(claseId));
    } catch (err) {
      cb(err as Error, '');
    }
  },
  filename: (_req, file, cb) => {
    // Nombre unico en disco (evita colisiones entre versiones); el
    // nombre ORIGINAL se conserva aparte en la metadata de catalog-service.
    const unico = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname).toLowerCase()}`;
    cb(null, unico);
  },
});

export const uploadMaterial = multer({
  storage,
  limits: { fileSize: MAX_ATTACHMENT_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error(`Extensión "${ext || '(sin extensión)'}" no permitida.`));
      return;
    }
    cb(null, true);
  },
});

/**
 * Resuelve la ruta relativa guardada en BD a una ruta absoluta, y
 * verifica que quede DENTRO de env.uploadsDir — evita path traversal
 * si algun dia la ruta llegara a construirse a partir de input externo.
 */
export function resolveSafeUploadPath(rutaRelativa: string): string | null {
  const base = path.resolve(env.uploadsDir);
  const resuelta = path.resolve(base, rutaRelativa);
  if (!resuelta.startsWith(base + path.sep) && resuelta !== base) {
    return null;
  }
  return resuelta;
}
