import { Router, Request, Response, RequestHandler } from 'express';
import * as grpc from '@grpc/grpc-js';
import type { Logger } from 'pino';
import { callGrpc } from '../grpc/identityClient';
import { requireAuth as requireAuthReal, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware';
import { correlationMetadata } from '../middleware/correlationId';
import { logger as loggerBase } from '../logging/logger';

/**
 * Rutas de la integracion con Academix (Fase 3, design §3.1). Son delgadas:
 * validan la entrada, pasan usuarioId en el body gRPC (convencion del repo)
 * y x-correlation-id en la metadata (D12), y traducen el status gRPC de
 * academix-service a HTTP. Las reglas de negocio (carne obligatorio,
 * reintentos, breaker, cache) viven en academix-service.
 */

type Unary = (request: any, metadata: grpc.Metadata, callback: grpc.requestCallback<any>) => void;

export interface FragmentoArchivo {
  datos: Buffer;
  contentType: string;
}

export interface AcademixGrpcClient {
  listarTalleresPorCurso: Unary;
  solicitarReserva: Unary;
  obtenerReserva: Unary;
  listarMisReservas: Unary;
  listarCertificados: Unary;
  descargarCertificado(request: any, metadata: grpc.Metadata): grpc.ClientReadableStream<FragmentoArchivo>;
}

export interface AcademixRouterDeps {
  client: AcademixGrpcClient;
  // Inyectables para pruebas; por defecto los reales.
  requireAuth?: RequestHandler;
  logger?: Logger;
}

const CURSO_CODIGO = /^[A-Za-z0-9]{1,20}$/;
const UUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
// UUID o token opaco razonable generado por el cliente.
const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,128}$/;
// trackingId / certificadoId: ids opacos de Academix.
const ID_RECURSO = /^[A-Za-z0-9_-]{1,64}$/;
const CONTENT_TYPE = /^[A-Za-z0-9.+-]+\/[A-Za-z0-9.+-]+$/;
const RETRY_AFTER_DEFECTO = '30';

interface ErrorHttp {
  status: number;
  message: string;
  retryAfter?: string;
}

/** Contrato de errores de academix-service (T09) -> HTTP. Nunca expone detalles gRPC. */
export function mapGrpcError(err: unknown): ErrorHttp {
  const { code, metadata } = (err ?? {}) as Partial<grpc.ServiceError>;
  switch (code) {
    case grpc.status.FAILED_PRECONDITION:
      return { status: 422, message: 'Debes registrar tu carné en tu perfil para reservar talleres.' };
    case grpc.status.ALREADY_EXISTS:
      return { status: 409, message: 'Ya tienes una reserva activa para este taller.' };
    case grpc.status.NOT_FOUND:
      return { status: 404, message: 'Recurso no encontrado.' };
    case grpc.status.INVALID_ARGUMENT:
      return { status: 400, message: 'Solicitud inválida.' };
    case grpc.status.UNAVAILABLE:
      return {
        status: 503,
        message: 'Academix no está disponible en este momento. Intenta de nuevo más tarde.',
        retryAfter: retryAfterDe(metadata),
      };
    case grpc.status.INTERNAL:
      return { status: 500, message: 'Error interno al procesar la solicitud.' };
    default:
      return { status: 502, message: 'Servicio de integración con Academix no disponible.' };
  }
}

// El trailer retry-after (segundos) lo fija academix-service; si falta o no
// es un entero razonable se usa el valor por defecto.
function retryAfterDe(metadata: grpc.Metadata | undefined): string {
  const valor = metadata?.get?.('retry-after')?.[0];
  const texto = typeof valor === 'string' ? valor.trim() : '';
  const n = Number(texto);
  return /^\d{1,4}$/.test(texto) && n >= 1 && n <= 3600 ? String(n) : RETRY_AFTER_DEFECTO;
}

function badRequest(res: Response, message: string) {
  return res.status(400).json({ success: false, message });
}

function usuarioDe(req: AuthenticatedRequest): number {
  return Number(req.usuarioId);
}

export function buildAcademixRouter(deps: AcademixRouterDeps): Router {
  const { client } = deps;
  const log = deps.logger ?? loggerBase;
  const router = Router();
  const soloEstudiante = requireRole('Estudiante');

  router.use(deps.requireAuth ?? requireAuthReal);

  function responderError(req: Request, res: Response, rpc: string, err: unknown) {
    const mapeo = mapGrpcError(err);
    const code = (err as Partial<grpc.ServiceError> | undefined)?.code;
    log[mapeo.status >= 500 ? 'error' : 'info'](
      {
        correlation_id: req.correlationId,
        'event.category': 'integration',
        rpc,
        'grpc.code': typeof code === 'number' ? grpc.status[code] : undefined,
        'http.status': mapeo.status,
      },
      'Academix call failed'
    );
    if (mapeo.retryAfter) res.setHeader('Retry-After', mapeo.retryAfter);
    return res.status(mapeo.status).json({ success: false, message: mapeo.message });
  }

  function llamar<T>(req: Request, method: Unary, request: unknown): Promise<T> {
    return callGrpc<unknown, T>(method.bind(client), request, correlationMetadata(req));
  }

  router.get('/talleres', async (req: AuthenticatedRequest, res: Response) => {
    const cursoCodigo = req.query.cursoCodigo;
    if (typeof cursoCodigo !== 'string' || !CURSO_CODIGO.test(cursoCodigo)) {
      return badRequest(res, 'cursoCodigo es obligatorio y debe ser alfanumérico (máx. 20).');
    }
    try {
      const r = await llamar<{ items?: unknown[]; stale?: boolean }>(req, client.listarTalleresPorCurso, {
        cursoCodigo,
      });
      return res.status(200).json({ items: r?.items ?? [], stale: Boolean(r?.stale) });
    } catch (err) {
      return responderError(req, res, 'ListarTalleresPorCurso', err);
    }
  });

  router.post('/reservas', soloEstudiante, async (req: AuthenticatedRequest, res: Response) => {
    const { eventoId } = req.body ?? {};
    if (typeof eventoId !== 'string' || !UUID.test(eventoId)) {
      return badRequest(res, 'eventoId debe ser un UUID válido.');
    }
    const llave = req.get('Idempotency-Key');
    if (llave !== undefined && !IDEMPOTENCY_KEY.test(llave)) {
      return badRequest(res, 'Idempotency-Key inválida.');
    }
    try {
      const r = await llamar<{ trackingId: string; estado: string }>(req, client.solicitarReserva, {
        usuarioId: usuarioDe(req),
        eventoId,
        idempotencyKey: llave ?? '',
      });
      return res.status(202).json({ trackingId: r.trackingId, estado: r.estado });
    } catch (err) {
      return responderError(req, res, 'SolicitarReserva', err);
    }
  });

  router.get('/reservas/:trackingId', soloEstudiante, async (req: AuthenticatedRequest, res: Response) => {
    const { trackingId } = req.params;
    if (!ID_RECURSO.test(trackingId)) return badRequest(res, 'trackingId inválido.');
    try {
      const r = await llamar<unknown>(req, client.obtenerReserva, { usuarioId: usuarioDe(req), trackingId });
      return res.status(200).json(r);
    } catch (err) {
      return responderError(req, res, 'ObtenerReserva', err);
    }
  });

  router.get('/reservas', soloEstudiante, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const r = await llamar<{ items?: unknown[] }>(req, client.listarMisReservas, { usuarioId: usuarioDe(req) });
      return res.status(200).json({ items: r?.items ?? [] });
    } catch (err) {
      return responderError(req, res, 'ListarMisReservas', err);
    }
  });

  router.get('/certificados', soloEstudiante, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const r = await llamar<{ items?: unknown[] }>(req, client.listarCertificados, { usuarioId: usuarioDe(req) });
      return res.status(200).json({ items: r?.items ?? [] });
    } catch (err) {
      return responderError(req, res, 'ListarCertificados', err);
    }
  });

  // El PDF viaja por server-streaming y se reenvia tal cual; no se guarda en
  // YoUSAC (design §6.4).
  router.get('/certificados/:certificadoId/pdf', soloEstudiante, (req: AuthenticatedRequest, res: Response) => {
    const { certificadoId } = req.params;
    if (!ID_RECURSO.test(certificadoId)) return badRequest(res, 'certificadoId inválido.');

    const call = client.descargarCertificado(
      { usuarioId: usuarioDe(req), certificadoId },
      correlationMetadata(req)
    );
    let iniciado = false;
    let clienteSeFue = false;

    // Si el navegador corta la descarga, se cancela el stream gRPC.
    res.on('close', () => {
      if (!res.writableFinished) {
        clienteSeFue = true;
        call.cancel?.();
      }
    });

    call.on('data', (frag: FragmentoArchivo) => {
      if (!iniciado) {
        iniciado = true;
        const tipo = frag.contentType && CONTENT_TYPE.test(frag.contentType) ? frag.contentType : 'application/pdf';
        res.status(200);
        res.setHeader('Content-Type', tipo);
        res.setHeader('Content-Disposition', `attachment; filename="certificado-${certificadoId}.pdf"`);
      }
      if (!res.write(frag.datos)) {
        call.pause();
        res.once('drain', () => call.resume());
      }
    });

    call.on('end', () => {
      if (iniciado) {
        res.end();
        return;
      }
      responderError(req, res, 'DescargarCertificado', new Error('stream vacio'));
    });

    call.on('error', (err: unknown) => {
      if (clienteSeFue) return;
      if (!iniciado) {
        responderError(req, res, 'DescargarCertificado', err);
        return;
      }
      // Headers ya enviados: solo queda cortar la conexion.
      const code = (err as Partial<grpc.ServiceError>)?.code;
      log.error(
        {
          correlation_id: req.correlationId,
          'event.category': 'integration',
          rpc: 'DescargarCertificado',
          'grpc.code': typeof code === 'number' ? grpc.status[code] : undefined,
        },
        'Certificate stream interrupted'
      );
      res.destroy();
    });
    return undefined;
  });

  return router;
}
