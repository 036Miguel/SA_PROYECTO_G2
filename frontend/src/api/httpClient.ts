const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T;
}

/**
 * Wrapper sobre fetch con credentials: 'include', imprescindible para que
 * el navegador envie/reciba las cookies HttpOnly de sesion (session_token,
 * refresh_token) hacia el API Gateway.
 */
export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResult<T>> {
  // Si el body es FormData (subida de archivos), NO forzar
  // Content-Type: application/json — el navegador debe fijar el
  // boundary multipart/form-data por su cuenta.
  const esFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(esFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers ?? {}),
    },
  });

  const data = (await response.json().catch(() => ({}))) as T;

  return { ok: response.ok, status: response.status, data };
}
