import { IAdminCatalogRepository } from '../repositories/adminCatalogRepository';
import { parseClasesCsv, FilaCsvError } from '../utils/csvParser';

const MAX_FILAS_CSV = 500;

export interface ImportarCsvResultado {
  success: boolean;
  message: string;
  creadas: number;
  errores: FilaCsvError[];
}

export class AdminCatalogService {
  constructor(private readonly repository: IAdminCatalogRepository) {}

  listEscuelas() {
    return this.repository.listEscuelas();
  }

  async createEscuela(nombre: string) {
    if (!nombre?.trim()) throw new Error('El nombre de la escuela es obligatorio.');
    await this.repository.createEscuela(nombre.trim());
  }

  listCursos() {
    return this.repository.listCursos();
  }

  async createCurso(data: { nombre: string; codigo: string; creditos: number; escuelaId: number }) {
    if (!data.nombre?.trim() || !data.codigo?.trim()) {
      throw new Error('nombre y codigo son obligatorios.');
    }
    await this.repository.createCurso(data);
  }

  listSemestres() {
    return this.repository.listSemestres();
  }

  async createSemestre(anio: number, ciclo: string) {
    if (!anio || !ciclo?.trim()) throw new Error('anio y ciclo son obligatorios.');
    await this.repository.createSemestre(anio, ciclo.trim());
  }

  listSecciones() {
    return this.repository.listSecciones();
  }

  async createSeccion(data: {
    cursoId: number;
    semestreId: number;
    catedraticoIdRef: number;
    seccion: string;
    horario: string;
  }) {
    if (!data.cursoId || !data.semestreId || !data.catedraticoIdRef) {
      throw new Error('cursoId, semestreId y catedraticoIdRef son obligatorios.');
    }
    return this.repository.createSeccion(data);
  }

  async assignAuxiliar(seccionId: number, usuarioIdRef: number) {
    if (!seccionId || !usuarioIdRef) throw new Error('seccionId y usuarioIdRef son obligatorios.');
    await this.repository.assignAuxiliar(seccionId, usuarioIdRef);
  }

  listDocentesActivos() {
    return this.repository.listDocentesActivos();
  }

  /**
   * Ingesta masiva de clases desde CSV. Cada fila valida invoca
   * registrarClaseViaSp (que a su vez llama a sp_registrar_clase) — el
   * requisito del enunciado prohibe INSERT directo aqui, incluso en la
   * ruta masiva. Las filas con datos invalidos se reportan como error
   * SIN abortar el resto del archivo (mejor UX para cargas grandes).
   */
  async importarClasesCsv(csvContent: string): Promise<ImportarCsvResultado> {
    if (!csvContent?.trim()) {
      return { success: false, message: 'El archivo CSV está vacío.', creadas: 0, errores: [] };
    }

    const { filas, erroresParseo } = parseClasesCsv(csvContent);

    if (filas.length === 0 && erroresParseo.length > 0) {
      return {
        success: false,
        message: erroresParseo[0].motivo,
        creadas: 0,
        errores: erroresParseo,
      };
    }

    if (filas.length > MAX_FILAS_CSV) {
      return {
        success: false,
        message: `El archivo tiene ${filas.length} filas; el máximo soportado por carga es ${MAX_FILAS_CSV}.`,
        creadas: 0,
        errores: [],
      };
    }

    const errores: FilaCsvError[] = [...erroresParseo];
    let creadas = 0;

    for (const fila of filas) {
      try {
        await this.repository.registrarClaseViaSp(fila.data);
        creadas++;
      } catch (err: any) {
        // sp_registrar_clase hace SIGNAL SQLSTATE '45000' cuando la
        // seccion no existe o faltan datos obligatorios — ese mensaje
        // llega aqui en err.message.
        errores.push({ fila: fila.fila, motivo: err.message ?? 'Error desconocido al insertar la fila.' });
      }
    }

    return {
      success: creadas > 0,
      message: `Se crearon ${creadas} de ${filas.length + erroresParseo.length} filas procesadas.`,
      creadas,
      errores,
    };
  }
}
