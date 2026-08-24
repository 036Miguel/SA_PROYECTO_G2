import { apiFetch } from './httpClient';

export interface EscuelaBody {
escuelaId: string;
nombre: string;
}

export interface CursoAdminBody {
cursoId: string;
nombre: string;
codigo: string;
creditos: number;
escuelaId: string;
}

export interface SemestreBody {
semestreId: string;
anio: number;
ciclo: string;
}

export interface SeccionAdminBody {
seccionId: string;
codigoCurso: string;
nombreCurso: string;
seccion: string;
horario: string;
catedraticoIdRef: string;
anio: number;
ciclo: string;
}

export const catalogAdminApi = {
listEscuelas: () => apiFetch<{ items: EscuelaBody[] }>('/api/catalog-admin/escuelas', { method: 'GET' }),
createEscuela: (nombre: string) =>
    apiFetch<{ success: boolean; message: string }>('/api/catalog-admin/escuelas', {
    method: 'POST',
    body: JSON.stringify({ nombre }),
    }),

listCursos: () => apiFetch<{ items: CursoAdminBody[] }>('/api/catalog-admin/cursos', { method: 'GET' }),
createCurso: (data: { nombre: string; codigo: string; creditos: number; escuelaId: string }) =>
    apiFetch<{ success: boolean; message: string }>('/api/catalog-admin/cursos', {
    method: 'POST',
    body: JSON.stringify(data),
    }),

listSemestres: () => apiFetch<{ items: SemestreBody[] }>('/api/catalog-admin/semestres', { method: 'GET' }),
createSemestre: (anio: number, ciclo: string) =>
    apiFetch<{ success: boolean; message: string }>('/api/catalog-admin/semestres', {
    method: 'POST',
    body: JSON.stringify({ anio, ciclo }),
    }),

listSecciones: () => apiFetch<{ items: SeccionAdminBody[] }>('/api/catalog-admin/secciones', { method: 'GET' }),

createSeccion: (data: {
    cursoId: string;
    semestreId: string;
    catedraticoIdRef: string;
    seccion: string;
    horario: string;
}) =>
    apiFetch<{ success: boolean; message: string; seccionId: string }>('/api/catalog-admin/secciones', {
    method: 'POST',
    body: JSON.stringify(data),
    }),

assignAuxiliar: (seccionId: string, usuarioIdRef: string) =>
    apiFetch<{ success: boolean; message: string }>(`/api/catalog-admin/secciones/${seccionId}/auxiliares`, {
    method: 'POST',
    body: JSON.stringify({ usuarioIdRef }),
    }),

listDocentesActivos: () =>
    apiFetch<{ catedraticoIds: string[] }>('/api/catalog-admin/docentes-activos', { method: 'GET' }),

/** Carga masiva de clases via CSV — el archivo se lee como texto en el
 * navegador y se envia crudo; catalog-service parsea y llama al SP por
 * cada fila valida (nunca hace INSERT directo, ni en esta ruta). */
importarClasesCsv: (csvContent: string) =>
    apiFetch<{ success: boolean; message: string; creadas: number; errores: { fila: number; motivo: string }[] }>(
    '/api/catalog-admin/clases/importar-csv',
    { method: 'POST', body: JSON.stringify({ csvContent }) }
    ),
};
