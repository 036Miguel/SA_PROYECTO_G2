// multer 2.x no publica tipos propios y @types/multer solo cubre la
// API de 1.x — declaracion minima ambiental cubriendo unicamente lo
// que usa uploadMiddleware.ts (memoryStorage + fileFilter + limits +
// single()). destination/filename/path solo existen con diskStorage;
// quedan opcionales porque el gateway usa memoryStorage (el binario
// sube directo a GCS, ver storage/gcsClient.ts).
declare module 'multer' {
  import { Request, Response } from 'express';

  // Firma propia (en vez de Express.RequestHandler) para que el 3er
  // parametro sea un callback simple, no el NextFunction sobrecargado
  // de Express (que acepta 'route'/'router' como string literal y
  // choca con el uso real de multer como middleware "manual").
  type MulterMiddleware = (req: Request, res: Response, callback: (err: unknown) => void) => void;

  namespace multer {
    interface File {
      fieldname: string;
      originalname: string;
      encoding: string;
      mimetype: string;
      size: number;
      destination?: string;
      filename?: string;
      path?: string;
      buffer: Buffer;
    }

    interface StorageEngine {
      _handleFile: (...args: unknown[]) => void;
      _removeFile: (...args: unknown[]) => void;
    }

    interface DiskStorageOptions {
      destination?: (req: Request, file: File, callback: (error: Error | null, destination: string) => void) => void;
      filename?: (req: Request, file: File, callback: (error: Error | null, filename: string) => void) => void;
    }

    interface Options {
      storage?: StorageEngine;
      limits?: { fileSize?: number };
      fileFilter?: (req: Request, file: File, callback: (error: Error | null, acceptFile?: boolean) => void) => void;
    }

    interface Instance {
      single(fieldName: string): MulterMiddleware;
      array(fieldName: string, maxCount?: number): MulterMiddleware;
    }
  }

  function multer(options?: multer.Options): multer.Instance;
  namespace multer {
    function diskStorage(options: DiskStorageOptions): StorageEngine;
    function memoryStorage(): StorageEngine;
  }

  export = multer;
}

declare namespace Express {
  namespace Multer {
    interface File {
      fieldname: string;
      originalname: string;
      encoding: string;
      mimetype: string;
      size: number;
      destination?: string;
      filename?: string;
      path?: string;
      buffer: Buffer;
    }
  }

  interface Request {
    file?: Multer.File;
  }
}
