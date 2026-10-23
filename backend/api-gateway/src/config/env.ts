import dotenv from 'dotenv';

dotenv.config();

function enteroNoNegativo(valor: string | undefined, porDefecto: number): number {
  const n = Number(valor);
  return valor !== undefined && valor !== '' && Number.isInteger(n) && n >= 0 ? n : porDefecto;
}

export const env = {
  port: Number(process.env.PORT ?? 8080),
  identityServiceUrl: process.env.IDENTITY_SERVICE_URL ?? 'identity-service:50051',
  playbackServiceUrl: process.env.PLAYBACK_SERVICE_URL ?? 'playback-service:50052',
  analyticsServiceUrl: process.env.ANALYTICS_SERVICE_URL ?? 'analytics-service:50053',
  catalogServiceUrl: process.env.CATALOG_SERVICE_URL ?? 'catalog-service:50054',
  // Integracion con Academix (Fase 3): talleres, reservas y certificados.
  academixServiceUrl: process.env.ACADEMIX_SERVICE_URL ?? 'academix-service:50055',
  // Saltos de proxy confiables para req.ip (D13). En GKE el Ingress es 1
  // salto; sin esto los logs registran la IP del balanceador.
  trustProxyHops: enteroNoNegativo(process.env.TRUST_PROXY_HOPS, 1),
  // Contrato de log (ELK): service.environment y nivel minimo.
  serviceEnv: process.env.SERVICE_ENV ?? 'dev',
  logLevel: process.env.LOG_LEVEL ?? 'info',
  cookie: {
    accessName: process.env.COOKIE_ACCESS_NAME ?? 'session_token',
    accessMaxAgeMs: Number(process.env.COOKIE_ACCESS_MAX_AGE_MS ?? 15 * 60 * 1000), // 15 min
    refreshName: process.env.COOKIE_REFRESH_NAME ?? 'refresh_token',
    refreshMaxAgeMs: Number(process.env.COOKIE_REFRESH_MAX_AGE_MS ?? 7 * 24 * 60 * 60 * 1000), // 7 dias
    secure: (process.env.COOKIE_SECURE ?? 'true') === 'true',
    // 'strict' funciona cuando frontend y API comparten el mismo
    // origen (ej. Caddy haciendo proxy de /api en el mismo dominio).
    // 'none' es OBLIGATORIO cuando estan en dominios distintos (ej.
    // frontend en Cloud Storage + API en tu VM) — 'strict' o incluso
    // 'lax' hacen que el navegador NUNCA envie la cookie en ese caso,
    // rompiendo el login sin ningun error visible en la consola.
    // 'none' exige secure=true (ya es el default de arriba).
    sameSite: (process.env.COOKIE_SAMESITE ?? 'strict') as 'strict' | 'lax' | 'none',
  },
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  // Google Cloud Storage: destino de los binarios del Repositorio de
  // Material Adjunto. catalog-service solo persiste metadata (incluida
  // la URL publica); el gateway es el unico que toca el bucket.
  // clientEmail/privateKey vienen de la cuenta de servicio (Secret en
  // K8s, .env en local) en vez de un archivo JSON montado.
  gcs: {
    bucketName: process.env.GCS_BUCKET_NAME ?? '',
    projectId: process.env.GCS_PROJECT_ID ?? '',
    clientEmail: process.env.GCS_CLIENT_EMAIL ?? '',
    privateKey: (process.env.GCS_PRIVATE_KEY ?? '').replace(/\\n/g, '\n'),
  },
  // Federacion con el grupo aliado (API de solo lectura del catalogo).
  // Sin apiKey la API /api/federation queda deshabilitada (503).
  federation: {
    apiKey: process.env.FEDERATION_API_KEY ?? '',
    // federation-service: integracion con el catalogo del grupo aliado.
    serviceUrl: (process.env.FEDERATION_SERVICE_URL ?? 'http://federation-service:8090').replace(/\/+$/, ''),
    serviceTimeoutMs: Number(process.env.FEDERATION_SERVICE_TIMEOUT_MS ?? 8000),
    originId: process.env.FEDERATION_ORIGIN_ID ?? 'yousac',
    originName: process.env.FEDERATION_ORIGIN_NAME ?? 'YoUSAC - Facultad de Ingeniería USAC',
    originLabel: process.env.FEDERATION_ORIGIN_LABEL ?? 'Grabación Local - Facultad',
  },
};
