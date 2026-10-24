import { apiFetch } from './httpClient';

export interface ClaseResumenBody {
claseId: string;
codigoCurso: string;
nombreCurso: string;
titulo: string;
unidad: string;
tema: string;
youtubeVideoId: string;
duracionSegundos: number;
tags: string[];
seccionId: string;
}

export interface ListClasesResponseBody {
items: ClaseResumenBody[];
total: number;
pagina: number;
totalPaginas: number;
}

export interface CursoCatalogoBody {
cursoId: string;
codigo: string;
nombre: string;
escuela: string;
creditos: number;
totalClases: number;
}

export interface ListCursosCatalogoResponseBody {
items: CursoCatalogoBody[];
total: number;
pagina: number;
totalPaginas: number;
}

export interface ClasesPorCursoResponseBody {
found: boolean;
cursoId: string;
codigoCurso: string;
nombreCurso: string;
escuela: string;
creditos: number;
items: ClaseResumenBody[];
}

/** Origen de una clase: local (Facultad) o externa (grupo aliado federado). */
export interface OrigenBody {
tipo: 'LOCAL' | 'EXTERNA';
etiqueta: string;
nombre: string;
}

export interface ResultadoBusquedaBody {
origen: OrigenBody;
claseId: string;
titulo: string;
codigoCurso: string;
nombreCurso: string;
unidad: string;
tema: string;
duracionSegundos: number;
tags: string[];
}

export interface BusquedaUnificadaResponseBody {
items: ResultadoBusquedaBody[];
pagina: number;
total: number;
totalPaginas: number;
fuentes: {
    local: { disponible: boolean; total: number };
    externa: { disponible: boolean; total: number; nombre: string; etiqueta: string };
};
}

export interface ClaseDetalleResponseBody {
origen?: OrigenBody;
found: boolean;
resumen: ClaseResumenBody;
fechaImpartida: string;
silaboUrl: string;
semestre: string;
escuela: string;
catedraticoIdRef: string;
}

export interface SeccionInscritaBody {
seccionId: string;
cursoId: string;
codigoCurso: string;
nombreCurso: string;
creditos: number;
seccion: string;
horario: string;
catedraticoIdRef: string;
estadoMatricula: string;
}

export interface ListAsignacionesResponseBody {
items: SeccionInscritaBody[];
}

export interface FiltroItemBody {
escuelaId?: string;
cursoId?: string;
semestreId?: string;
nombre?: string;
codigo?: string;
anio?: number;
ciclo?: string;
}

export interface DocenteFiltroBody {
usuarioId: string;
nombre: string;
apellido: string;
correoInstitucional: string;
}

export interface ListClasesParams {
busqueda?: string;
semestreId?: string;
escuelaId?: string;
cursoId?: string;
catedraticoId?: string;
seccionId?: string;
pagina?: number;
limite?: number;
}

export interface CapituloBody {
capituloId: string;
claseId: string;
titulo: string;
tiempoInicioSegundos: number;
orden: number;
}

export interface MaterialAdjuntoBody {
adjuntoId: string;
claseId: string;
nombreOriginal: string;
extension: string;
mimeType: string;
tamanoBytes: number;
version: number;
subidoPor: string;
fechaSubida: string;
contadorDescargas: number;
/** Solo en material de clases externas: URL directa al archivo en el almacenamiento del aliado. */
urlExterna?: string;
}

export const catalogApi = {
listClases: (params: ListClasesParams = {}) => {
    const query = new URLSearchParams();
    if (params.busqueda) query.set('busqueda', params.busqueda);
    if (params.semestreId) query.set('semestreId', params.semestreId);
    if (params.escuelaId) query.set('escuelaId', params.escuelaId);
    if (params.cursoId) query.set('cursoId', params.cursoId);
    if (params.catedraticoId) query.set('catedraticoId', params.catedraticoId);
    if (params.seccionId) query.set('seccionId', params.seccionId);
    if (params.pagina) query.set('pagina', String(params.pagina));
    if (params.limite) query.set('limite', String(params.limite));
    return apiFetch<ListClasesResponseBody>(`/api/catalog/clases?${query.toString()}`, { method: 'GET' });
},

/** Buscador unificado: clases locales + clases del grupo federado, con su origen. */
buscarUnificado: (params: { busqueda?: string; pagina?: number; fuente?: 'externa' } = {}) => {
    const query = new URLSearchParams();
    if (params.fuente) query.set('fuente', params.fuente);
    if (params.busqueda) query.set('busqueda', params.busqueda);
    if (params.pagina) query.set('pagina', String(params.pagina));
    return apiFetch<BusquedaUnificadaResponseBody>(`/api/catalog/buscar?${query.toString()}`, { method: 'GET' });
},

getClaseDetalle: (claseId: number) =>
    apiFetch<ClaseDetalleResponseBody>(`/api/catalog/clases/${claseId}`, { method: 'GET' }),

listAsignaciones: () =>
    apiFetch<ListAsignacionesResponseBody>('/api/catalog/asignaciones', { method: 'GET' }),

/** Catalogo principal (todos los roles): cursos, 9 por pagina. */
listCursosCatalogo: (params: { busqueda?: string; pagina?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.busqueda) query.set('busqueda', params.busqueda);
    if (params.pagina) query.set('pagina', String(params.pagina));
    return apiFetch<ListCursosCatalogoResponseBody>(`/api/catalog/cursos-catalogo?${query.toString()}`, {
    method: 'GET',
    });
},

/** Todas las clases de un curso (para agrupar por Unidad en el frontend). */
getClasesPorCurso: (cursoId: number) =>
    apiFetch<ClasesPorCursoResponseBody>(`/api/catalog/cursos-catalogo/${cursoId}/clases`, { method: 'GET' }),

inscribirCurso: (seccionId: number) =>
    apiFetch<{ success: boolean; message: string }>('/api/catalog/asignaciones', {
    method: 'POST',
    body: JSON.stringify({ seccionId }),
    }),

// ---------- Filtros del catalogo (cualquier usuario autenticado) ----------

listEscuelas: () => apiFetch<{ items: FiltroItemBody[] }>('/api/catalog/escuelas', { method: 'GET' }),
listCursos: () => apiFetch<{ items: FiltroItemBody[] }>('/api/catalog/cursos', { method: 'GET' }),
listSemestres: () => apiFetch<{ items: FiltroItemBody[] }>('/api/catalog/semestres', { method: 'GET' }),
listDocentes: () => apiFetch<{ items: DocenteFiltroBody[] }>('/api/catalog/docentes', { method: 'GET' }),

// ---------- Fase 2: Capitulos y Material Adjunto (lectura) ----------

getCapitulos: (claseId: number) =>
    apiFetch<{ items: CapituloBody[] }>(`/api/catalog/clases/${claseId}/capitulos`, { method: 'GET' }),

getMateriales: (claseId: number) =>
    apiFetch<{ items: MaterialAdjuntoBody[] }>(`/api/catalog/clases/${claseId}/materiales`, { method: 'GET' }),

/** URL directa para <a href> — el navegador maneja la descarga con la cookie de sesion. */
urlDescargaMaterial: (adjuntoId: string) =>
    `${import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080'}/api/catalog/materiales/${adjuntoId}/descargar`,
};
