import { apiFetch } from './httpClient';

export interface SeccionDocenteBody {
seccionId: string;
codigoCurso: string;
nombreCurso: string;
seccion: string;
horario: string;
rolStaff: 'CATEDRATICO' | 'AUXILIAR';
totalEstudiantes: number;
}

export interface NuevaClaseInput {
seccionId: string;
titulo: string;
unidad: string;
tema: string;
fechaImpartida: string;
urlVideo: string;
silaboUrl: string;
duracionSegundos: number;
/** Separadas por coma, ej. "Grafos, Algoritmos" — se parte en array antes de enviar. */
etiquetas: string;
}

function parseEtiquetas(etiquetas: string): string[] {
    return etiquetas
        .split(',')
        .map((e) => e.trim())
        .filter((e) => e.length > 0);
}

export interface EstudianteInscritoBody {
usuarioIdRef: string;
estadoMatricula: string;
fechaInscripcion: string;
}

export interface NuevoCapituloInput {
titulo: string;
tiempoInicioSegundos: number;
orden: number;
}

export const catalogStaffApi = {
listMisSecciones: () =>
    apiFetch<{ items: SeccionDocenteBody[] }>('/api/catalog-staff/secciones', { method: 'GET' }),

createClase: (data: NuevaClaseInput) =>
    apiFetch<{ success: boolean; message: string; claseId: string }>('/api/catalog-staff/clases', {
    method: 'POST',
    body: JSON.stringify({ ...data, etiquetas: parseEtiquetas(data.etiquetas) }),
    }),

updateClase: (claseId: string, data: Omit<NuevaClaseInput, 'seccionId'>) =>
    apiFetch<{ success: boolean; message: string }>(`/api/catalog-staff/clases/${claseId}`, {
    method: 'PUT',
    body: JSON.stringify({ ...data, etiquetas: parseEtiquetas(data.etiquetas) }),
    }),

listEstudiantesSeccion: (seccionId: string) =>
    apiFetch<{ authorized: boolean; items: EstudianteInscritoBody[] }>(
    `/api/catalog-staff/secciones/${seccionId}/estudiantes`,
    { method: 'GET' }
    ),

matricularEstudiante: (seccionId: string, usuarioIdEstudiante: string) =>
    apiFetch<{ success: boolean; message: string }>(`/api/catalog-staff/secciones/${seccionId}/matricular`, {
    method: 'POST',
    body: JSON.stringify({ usuarioIdEstudiante }),
    }),

// ---------- Fase 2: Capitulos (Video Chapters) ----------

crearCapitulo: (claseId: string, data: NuevoCapituloInput) =>
    apiFetch<{ success: boolean; message: string; capituloId: string }>(`/api/catalog-staff/clases/${claseId}/capitulos`, {
    method: 'POST',
    body: JSON.stringify(data),
    }),

actualizarCapitulo: (capituloId: string, data: NuevoCapituloInput) =>
    apiFetch<{ success: boolean; message: string }>(`/api/catalog-staff/capitulos/${capituloId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
    }),

eliminarCapitulo: (capituloId: string) =>
    apiFetch<{ success: boolean; message: string }>(`/api/catalog-staff/capitulos/${capituloId}`, {
    method: 'DELETE',
    }),

// ---------- Fase 2: Material Adjunto (Repositorio de Recursos) ----------

subirMaterial: (claseId: string, archivo: File) => {
    const formData = new FormData();
    formData.append('file', archivo);
    return apiFetch<{ success: boolean; message: string; adjuntoId: string; version: number }>(
    `/api/catalog-staff/clases/${claseId}/materiales`,
    { method: 'POST', body: formData }
    );
},

eliminarMaterial: (adjuntoId: string) =>
    apiFetch<{ success: boolean; message: string }>(`/api/catalog-staff/materiales/${adjuntoId}`, {
    method: 'DELETE',
    }),
};
