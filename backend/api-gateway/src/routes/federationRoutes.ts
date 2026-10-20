import { Router, Request, Response, NextFunction } from 'express';
import { timingSafeEqual } from 'crypto';
import { env } from '../config/env';
import { catalogClient } from '../grpc/catalogClient';
import { callGrpc } from '../grpc/identityClient';

/**
 * API de FEDERACION (Fase 3): expone el catalogo de YoUSAC, en SOLO LECTURA,
 * para que el grupo aliado lo indexe junto al suyo. Contrato documentado en
 * docs/federacion-api.md — no depende del modelo interno (gRPC/MySQL), asi
 * que el catalogo puede evolucionar sin romper al aliado.
 *
 * Autenticacion: llave compartida en la cabecera X-Federation-Key (distinta
 * de la sesion por cookie de los usuarios). Si FEDERATION_API_KEY no esta
 * configurada, la API queda deshabilitada (503) en vez de quedar abierta.
 */
export const federationRouter = Router();

function llaveValida(recibida: string | undefined): boolean {
  const esperada = env.federation.apiKey;
  if (!esperada || !recibida) return false;
  const a = Buffer.from(recibida);
  const b = Buffer.from(esperada);
  // timingSafeEqual exige misma longitud; comparar longitudes primero no
  // filtra nada util (la longitud de la llave no es secreta).
  return a.length === b.length && timingSafeEqual(a, b);
}

function requireFederationKey(req: Request, res: Response, next: NextFunction) {
  if (!env.federation.apiKey) {
    return res.status(503).json({ success: false, message: 'La federacion no esta habilitada en este servidor.' });
  }
  if (!llaveValida(req.header('x-federation-key'))) {
    return res.status(401).json({ success: false, message: 'Llave de federacion invalida.' });
  }
  return next();
}

federationRouter.use(requireFederationKey);

/** Identidad del proveedor: sirve de "handshake" y de etiqueta de origen. */
function origen() {
  return {
    id: env.federation.originId,
    nombre: env.federation.originName,
    etiqueta: env.federation.originLabel,
  };
}

federationRouter.get('/info', (_req: Request, res: Response) => {
  res.status(200).json({ version: 'v1', origen: origen() });
});

/** Catalogo paginado (10 por pagina, tope del catalog-service). */
federationRouter.get('/clases', async (req: Request, res: Response) => {
  const { busqueda, pagina } = req.query;
  try {
    const r = await callGrpc<any, any>(catalogClient.listClases.bind(catalogClient), {
      busqueda: typeof busqueda === 'string' ? busqueda : '',
      pagina: pagina ? Number(pagina) : 1,
      limite: 10,
    });
    return res.status(200).json({
      origen: origen(),
      total: r.total,
      pagina: r.pagina,
      totalPaginas: r.totalPaginas,
      items: (r.items ?? []).map((c: any) => ({
        id: String(c.claseId),
        titulo: c.titulo,
        curso: { codigo: c.codigoCurso, nombre: c.nombreCurso },
        unidad: c.unidad,
        tema: c.tema,
        video: { proveedor: 'youtube', id: c.youtubeVideoId },
        duracionSegundos: c.duracionSegundos,
        tags: c.tags ?? [],
      })),
    });
  } catch (err) {
    console.error('[api-gateway] Error en /federation/v1/clases:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
  }
});

/** Detalle de una clase con sus marcadores de tiempo (capitulos) y material. */
federationRouter.get('/clases/:claseId', async (req: Request, res: Response) => {
  const { claseId } = req.params;
  try {
    const d = await callGrpc<any, any>(catalogClient.getClaseDetalle.bind(catalogClient), { claseId });
    if (!d.found) {
      return res.status(404).json({ success: false, message: 'Clase no encontrada.' });
    }
    const [caps, mats] = await Promise.all([
      callGrpc<any, { items: any[] }>(catalogClient.listarCapitulos.bind(catalogClient), { claseId }),
      callGrpc<any, { items: any[] }>(catalogClient.listarMaterialesAdjuntos.bind(catalogClient), { claseId }),
    ]);
    const c = d.resumen;
    return res.status(200).json({
      origen: origen(),
      id: String(c.claseId),
      titulo: c.titulo,
      curso: { codigo: c.codigoCurso, nombre: c.nombreCurso },
      unidad: c.unidad,
      tema: c.tema,
      semestre: d.semestre,
      escuela: d.escuela,
      fechaImpartida: d.fechaImpartida,
      video: { proveedor: 'youtube', id: c.youtubeVideoId },
      duracionSegundos: c.duracionSegundos,
      tags: c.tags ?? [],
      marcadores: (caps.items ?? []).map((k: any) => ({
        titulo: k.titulo,
        segundo: k.tiempoInicioSegundos,
        orden: k.orden,
      })),
      // El bucket es publico: la URL apunta directo al objeto en GCS.
      materiales: (mats.items ?? []).map((m: any) => ({
        nombre: m.nombreOriginal,
        mimeType: m.mimeType,
        tamanoBytes: m.tamanoBytes,
        url: m.rutaAlmacenamiento,
      })),
    });
  } catch (err) {
    console.error('[api-gateway] Error en /federation/v1/clases/:claseId:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
  }
});
