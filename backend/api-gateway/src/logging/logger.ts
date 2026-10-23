import { IncomingMessage, ServerResponse } from 'http';
import pino, { DestinationStream, Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import { Request } from 'express';
import { env } from '../config/env';

/**
 * Logger JSON con el contrato de log de Fase 3 (design §8.3): llaves planas
 * con punto (`service.name`, `log.level`...) que Logstash indexa tal cual.
 * `severity` replica el nivel con los nombres de Cloud Logging (plan B).
 */

const SEVERITY: Record<string, string> = {
  TRACE: 'DEBUG',
  DEBUG: 'DEBUG',
  INFO: 'INFO',
  WARN: 'WARNING',
  ERROR: 'ERROR',
  FATAL: 'CRITICAL',
};

// Defensa en profundidad: aunque los logs de peticion no incluyen headers,
// cualquier objeto que llegue con estas llaves se censura (Logstash vuelve
// a eliminarlas).
const REDACT_PATHS = [
  'cookie',
  'authorization',
  'token',
  'password',
  'jwtToken',
  'refreshToken',
  'accessToken',
  'codigoValidacion',
  '*.cookie',
  '*.authorization',
  '*.token',
  '*.password',
  '*.jwtToken',
  '*.refreshToken',
  '*.accessToken',
  '*.codigoValidacion',
  'req.headers.cookie',
  'req.headers.authorization',
  'req.headers["x-staff-key"]',
  'req.headers["idempotency-key"]',
  'res.headers["set-cookie"]',
  'headers.cookie',
  'headers.authorization',
  'headers["set-cookie"]',
];

export interface LoggerOptions {
  destination?: DestinationStream;
  environment?: string;
  level?: string;
}

export function createLogger(opts: LoggerOptions = {}): Logger {
  return pino(
    {
      level: opts.level ?? env.logLevel,
      messageKey: 'message',
      errorKey: 'error',
      base: {
        'service.name': 'api-gateway',
        'service.system': 'yousac',
        'service.environment': opts.environment ?? env.serviceEnv,
      },
      timestamp: () => `,"@timestamp":"${new Date().toISOString()}"`,
      formatters: {
        level(label) {
          const nivel = label.toUpperCase();
          return { 'log.level': nivel, severity: SEVERITY[nivel] ?? nivel };
        },
      },
      redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
    },
    opts.destination
  );
}

export const logger = createLogger();

// Solo la ruta: el query string puede traer datos que no deben llegar a ELK.
function soloRuta(url: string | undefined): string {
  return (url ?? '').split('?')[0];
}

/**
 * Log de acceso por peticion (pino-http). Usa el correlation_id que fijo el
 * middleware correlationId (debe montarse antes) y no serializa req/res para
 * no volcar headers con cookies o tokens.
 */
export function createHttpLogger(base: Logger = logger) {
  return pinoHttp<IncomingMessage, ServerResponse>({
    logger: base,
    quietReqLogger: true,
    quietResLogger: true,
    genReqId: (req) => (req as Request).correlationId ?? '',
    customAttributeKeys: { reqId: 'correlation_id', responseTime: 'duration_ms' },
    autoLogging: { ignore: (req) => soloRuta(req.url) === '/health' },
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
    customProps: (req) => ({
      'source.ip': (req as Request).ip,
      'http.method': req.method,
      'http.path': soloRuta((req as Request).originalUrl ?? req.url),
    }),
    customSuccessObject: (_req, res, val) => ({
      'http.status': res.statusCode,
      duration_ms: val.duration_ms,
    }),
    customErrorObject: (_req, res, err, val) => ({
      'http.status': res.statusCode,
      duration_ms: val.duration_ms,
      'error.message': err.message,
    }),
    customSuccessMessage: (req, res) => `${req.method} ${soloRuta((req as Request).originalUrl ?? req.url)} ${res.statusCode}`,
    customErrorMessage: (req, res) => `${req.method} ${soloRuta((req as Request).originalUrl ?? req.url)} ${res.statusCode}`,
  });
}
