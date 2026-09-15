import { randomUUID } from 'crypto';
import path from 'path';
import { Storage } from '@google-cloud/storage';
import { env } from '../config/env';

// Cliente unico del bucket de Material Adjunto. El bucket debe estar
// configurado de antemano en GCP con lectura publica (Uniform
// Bucket-Level Access + rol Storage Object Viewer para allUsers) —
// esto es infraestructura, no algo que el codigo pueda fijar por
// objeto sin romper esa configuracion.
const storage = new Storage({
  projectId: env.gcs.projectId,
  credentials: {
    client_email: env.gcs.clientEmail,
    private_key: env.gcs.privateKey,
  },
});

const bucket = storage.bucket(env.gcs.bucketName);

export interface ArchivoBuffer {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
}

/**
 * Sube el binario del Material Adjunto al bucket y devuelve su URL
 * publica. Esa URL es lo unico que catalog-service persiste como
 * "rutaAlmacenamiento" — el gateway ya no guarda nada en disco local.
 */
export async function subirMaterialAGcs(claseId: string, archivo: ArchivoBuffer): Promise<string> {
  const extension = path.extname(archivo.originalname).toLowerCase();
  const nombreObjeto = `materiales/${claseId}/${Date.now()}-${randomUUID()}${extension}`;
  const blob = bucket.file(nombreObjeto);

  await blob.save(archivo.buffer, {
    resumable: false,
    contentType: archivo.mimetype,
    metadata: {
      // Conserva el nombre original al descargar, aunque el nombre del
      // objeto en el bucket sea el unico generado arriba.
      contentDisposition: `attachment; filename="${archivo.originalname}"`,
    },
  });

  return `https://storage.googleapis.com/${env.gcs.bucketName}/${nombreObjeto}`;
}

/**
 * Elimina el objeto del bucket a partir de su URL publica. Se usa al
 * borrar un Material Adjunto para no dejar binarios huerfanos pagando
 * almacenamiento indefinidamente. No falla el flujo si el objeto ya no
 * existe (idempotente).
 */
export async function eliminarMaterialDeGcs(urlPublica: string): Promise<void> {
  const prefijo = `https://storage.googleapis.com/${env.gcs.bucketName}/`;
  if (!urlPublica.startsWith(prefijo)) return;

  const nombreObjeto = urlPublica.slice(prefijo.length);
  try {
    await bucket.file(nombreObjeto).delete();
  } catch (err) {
    console.error('[api-gateway] No se pudo eliminar el objeto de GCS:', err);
  }
}
