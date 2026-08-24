import { apiFetch } from './httpClient';

export interface UsuarioAdminBody {
usuarioId: string;
correoInstitucional: string;
nombre: string;
apellido: string;
estadoCuenta: string;
roles: string[];
}

export interface ListUsuariosResponseBody {
items: UsuarioAdminBody[];
}

export const adminApi = {
listUsuarios: (busqueda = '', limite = 50) =>
    apiFetch<ListUsuariosResponseBody>(
    `/api/admin/usuarios?busqueda=${encodeURIComponent(busqueda)}&limite=${limite}`,
    { method: 'GET' }
    ),

updateRoles: (usuarioId: string, roles: string[]) =>
    apiFetch<{ success: boolean; message: string }>(`/api/admin/usuarios/${usuarioId}/roles`, {
    method: 'PUT',
    body: JSON.stringify({ roles }),
    }),

updateEstado: (usuarioId: string, estadoCuenta: 'ACTIVO' | 'SUSPENDIDO') =>
    apiFetch<{ success: boolean; message: string }>(`/api/admin/usuarios/${usuarioId}/estado`, {
    method: 'PUT',
    body: JSON.stringify({ estadoCuenta }),
    }),

enviarAvisoSistema: (asunto: string, mensaje: string) =>
    apiFetch<{ success: boolean; message: string; enviados: number }>(
    '/api/admin/notificaciones/aviso-sistema',
    { method: 'POST', body: JSON.stringify({ asunto, mensaje }) }
    ),
};
