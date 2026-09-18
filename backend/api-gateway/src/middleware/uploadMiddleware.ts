import path from 'path';
import multer from 'multer';

// Whitelist de PRIMERA linea de defensa (rechaza rapido, antes de
// subir el archivo a GCS). catalog-service vuelve a validar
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

// El archivo queda en memoria (buffer) solo durante el request; de ahi
// se sube directo al bucket de Google Cloud Storage (src/storage/gcsClient.ts).
// El gateway ya no persiste binarios en disco local.
const storage = multer.memoryStorage();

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
