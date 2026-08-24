/**
 * Extrae el ID de video de cualquier formato comun de URL de YouTube.
 * La BD guarda el link completo (mas legible/auditable); el ID se
 * deriva aqui, en un unico lugar, para que el frontend no tenga que
 * duplicar esta logica.
 */
export function extractYoutubeVideoId(url: string): string {
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{6,15})/);
  return match ? match[1] : '';
}
