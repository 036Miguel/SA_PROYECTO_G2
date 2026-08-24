export interface ClaseResumen {
  claseId: number;
  codigoCurso: string;
  nombreCurso: string;
  titulo: string;
  unidad: string;
  tema: string;
  youtubeVideoId: string;
  duracionSegundos: number;
  tags: string[];
  seccionId: number;
}

export interface ClaseDetalle {
  resumen: ClaseResumen;
  fechaImpartida: string;
  silaboUrl: string;
  semestre: string;
  escuela: string;
  catedraticoIdRef: number;
}

export interface SeccionInscrita {
  seccionId: number;
  cursoId: number;
  codigoCurso: string;
  nombreCurso: string;
  creditos: number;
  seccion: string;
  horario: string;
  catedraticoIdRef: number;
  estadoMatricula: string;
}

export interface ListClasesFiltro {
  busqueda?: string;
  semestreId?: number;
  escuelaId?: number;
  cursoId?: number;
  catedraticoId?: number;
  seccionId?: number;
  pagina: number;
  limite: number;
}

export interface ListClasesResultado {
  items: ClaseResumen[];
  total: number;
  pagina: number;
  totalPaginas: number;
}

export interface CursoCatalogoItem {
  cursoId: number;
  codigo: string;
  nombre: string;
  escuela: string;
  creditos: number;
  totalClases: number;
}

export interface ListCursosCatalogoFiltro {
  busqueda?: string;
  pagina: number;
}

export interface ListCursosCatalogoResultado {
  items: CursoCatalogoItem[];
  total: number;
  pagina: number;
  totalPaginas: number;
}

export interface ClasesPorCurso {
  cursoId: number;
  codigoCurso: string;
  nombreCurso: string;
  escuela: string;
  creditos: number;
  items: ClaseResumen[];
}

export interface Capitulo {
  capituloId: number;
  claseId: number;
  titulo: string;
  tiempoInicioSegundos: number;
  orden: number;
}

export interface MaterialAdjunto {
  adjuntoId: number;
  claseId: number;
  nombreOriginal: string;
  extension: string;
  mimeType: string;
  rutaAlmacenamiento: string;
  tamanoBytes: number;
  version: number;
  subidoPor: number;
  fechaSubida: string;
  contadorDescargas: number;
}
