import { apiFetch } from './httpClient';

export interface LoginPayload {
  correoInstitucional: string;
  password: string;
}

export interface LoginResponseBody {
  success: boolean;
  message: string;
  usuarioId?: string;
  roles?: string[];
}

export interface SessionResponseBody {
  success: boolean;
  usuarioId?: string;
  roles?: string[];
  message?: string;
}

export interface RegisterPayload {
  correoInstitucional: string;
  nombre: string;
  apellido: string;
  password: string;
}

export interface RegisterResponseBody {
  success: boolean;
  message: string;
  usuarioId?: string;
}

export interface PerfilResponseBody {
  found: boolean;
  usuarioId: string;
  correoInstitucional: string;
  nombre: string;
  apellido: string;
  carnet: string;
  carrera: string;
  semestreActual: number;
  roles: string[];
}

export interface UsuarioBasicoBody {
  usuarioId: string;
  nombre: string;
  apellido: string;
  correoInstitucional: string;
}

export interface UsuarioBasicoConRolesBody {
  usuarioId: string;
  correoInstitucional: string;
  nombre: string;
  apellido: string;
  estadoCuenta: string;
  roles: string[];
}

export interface PreferenciasNotificacionBody {
  avisosSistema: boolean;
  suscripciones: { cursoId: string; activo: boolean }[];
}

export const authApi = {
  register: (payload: RegisterPayload) =>
    apiFetch<RegisterResponseBody>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: () => apiFetch<PerfilResponseBody>('/api/auth/me', { method: 'GET' }),

  updateMe: (data: { nombre: string; apellido: string; carnet: string; carrera: string; semestreActual: number }) =>
    apiFetch<{ success: boolean; message: string }>('/api/auth/me', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  changePassword: (passwordActual: string, passwordNueva: string) =>
    apiFetch<{ success: boolean; message: string }>('/api/auth/me/password', {
      method: 'POST',
      body: JSON.stringify({ passwordActual, passwordNueva }),
    }),

  resolveUsuarios: (ids: string[]) =>
    apiFetch<{ items: UsuarioBasicoBody[] }>('/api/auth/usuarios/resolve', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),

  /** Busqueda por texto (correo/nombre), disponible para Catedratico/Auxiliar/Admin. */
  buscarUsuarios: (busqueda: string, limite = 8) =>
    apiFetch<{ items: UsuarioBasicoConRolesBody[] }>(
      `/api/auth/usuarios/buscar?busqueda=${encodeURIComponent(busqueda)}&limite=${limite}`,
      { method: 'GET' }
    ),

  login: (payload: LoginPayload) =>
    apiFetch<LoginResponseBody>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginWithGoogle: (idToken: string) =>
    apiFetch<LoginResponseBody>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    }),

  logout: () =>
    apiFetch<{ success: boolean; message: string }>('/api/auth/logout', {
      method: 'POST',
    }),

  session: () => apiFetch<SessionResponseBody>('/api/auth/session', { method: 'GET' }),

  getPreferenciasNotificacion: (cursoIds: string[]) =>
    apiFetch<PreferenciasNotificacionBody>(
      `/api/auth/me/notificaciones?cursoIds=${cursoIds.join(',')}`,
      { method: 'GET' }
    ),

  setSuscripcionCurso: (cursoId: string, activo: boolean) =>
    apiFetch<{ success: boolean; message: string }>(`/api/auth/me/notificaciones/curso/${cursoId}`, {
      method: 'PUT',
      body: JSON.stringify({ activo }),
    }),

  setAvisosSistema: (activo: boolean) =>
    apiFetch<{ success: boolean; message: string }>('/api/auth/me/notificaciones/avisos-sistema', {
      method: 'PUT',
      body: JSON.stringify({ activo }),
    }),
};
