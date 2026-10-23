import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT ?? 8090),
  peer: {
    // Base de la API de federacion del grupo aliado, SIN barra final.
    // Ej: https://api.34.49.74.134.nip.io/federation/v1
    url: (process.env.FEDERATION_PEER_URL ?? '').replace(/\/+$/, ''),
    // Llave compartida: solo vive en el servidor, nunca llega al navegador.
    key: process.env.FEDERATION_PEER_KEY ?? '',
    nombre: process.env.FEDERATION_PEER_NAME ?? 'Grupo 10',
    // Etiqueta con la que YoUSAC identifica el origen. Se define aqui y NO se
    // toma de la respuesta del aliado (su "origen" podria llamarse distinto).
    etiqueta: process.env.FEDERATION_PEER_LABEL ?? 'Grabación Externa - Grupo 10',
    idOrigen: process.env.FEDERATION_PEER_ID ?? 'grupo10',
  },
  timeoutMs: Number(process.env.FEDERATION_TIMEOUT_MS ?? 5000),
  cacheTtlMs: Number(process.env.FEDERATION_CACHE_TTL_MS ?? 60_000),
};
