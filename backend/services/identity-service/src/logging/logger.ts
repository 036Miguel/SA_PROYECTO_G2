import pino, { DestinationStream, Logger } from 'pino';

/**
 * Logger JSON con el contrato de log de Fase 3 (design §8.3): llaves planas
 * con punto (`service.name`, `log.level`...) que Logstash indexa tal cual.
 * `severity` replica el nivel con los nombres de Cloud Logging (plan B).
 * Lee process.env directo (no `config/env`) para no exigir variables de BD
 * al importarlo desde pruebas unitarias.
 */

const SEVERITY: Record<string, string> = {
  TRACE: 'DEBUG',
  DEBUG: 'DEBUG',
  INFO: 'INFO',
  WARN: 'WARNING',
  ERROR: 'ERROR',
  FATAL: 'CRITICAL',
};

// Defensa en profundidad: nunca debe llegar un secreto, pero si llega se censura.
const SENSIBLES = [
  'cookie',
  'authorization',
  'token',
  'password',
  'hash_password',
  'hashPassword',
  'jwtToken',
  'refreshToken',
  'accessToken',
  'idToken',
  'codigoValidacion',
];

const REDACT_PATHS = [
  ...SENSIBLES,
  ...SENSIBLES.map((k) => `*.${k}`),
  'req.headers.cookie',
  'req.headers.authorization',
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
      level: opts.level ?? process.env.LOG_LEVEL ?? 'info',
      messageKey: 'message',
      errorKey: 'error',
      base: {
        'service.name': 'identity-service',
        'service.system': 'yousac',
        'service.environment': opts.environment ?? process.env.SERVICE_ENV ?? 'dev',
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
