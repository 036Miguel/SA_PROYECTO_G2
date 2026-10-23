import { env } from './config/env';

/** Error de red/HTTP al hablar con el aliado. status=404 se trata aparte (clase inexistente). */
export class PeerError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
  }
}

interface CacheEntry {
  exp: number;
  value: unknown;
}
const cache = new Map<string, CacheEntry>();
const MAX_CACHE_ENTRIES = 500;

export function peerConfigurado(): boolean {
  return Boolean(env.peer.url && env.peer.key);
}

/**
 * GET JSON contra la API de federacion del aliado, con timeout y cache corta
 * (evita golpear al aliado en cada pulsacion del buscador y absorbe rafagas).
 * Solo se cachean respuestas exitosas.
 */
export async function peerGet<T>(path: string): Promise<T> {
  if (!peerConfigurado()) {
    throw new PeerError('La federacion no esta configurada.');
  }
  const url = `${env.peer.url}${path}`;

  const hit = cache.get(url);
  if (hit && hit.exp > Date.now()) return hit.value as T;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), env.timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'X-Federation-Key': env.peer.key, Accept: 'application/json' },
      signal: ctrl.signal,
    });
    if (!res.ok) {
      throw new PeerError(`El aliado respondio HTTP ${res.status}`, res.status);
    }
    const value = (await res.json()) as T;
    if (cache.size >= MAX_CACHE_ENTRIES) cache.clear();
    cache.set(url, { exp: Date.now() + env.cacheTtlMs, value });
    return value;
  } catch (err) {
    if (err instanceof PeerError) throw err;
    const motivo = (err as Error).name === 'AbortError' ? 'tiempo de espera agotado' : (err as Error).message;
    throw new PeerError(`No se pudo contactar al aliado: ${motivo}`);
  } finally {
    clearTimeout(timer);
  }
}
