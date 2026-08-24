import { ICapituloRepository, NuevoCapitulo } from '../repositories/capituloRepository';
import { IDocenteRepository } from '../repositories/docenteRepository';
import { Capitulo } from '../domain/models';
import { validateChapterTimeRange } from '../utils/timeRangeValidator';

export interface CapituloAckResult {
  success: boolean;
  message: string;
  capituloId?: number;
}

export interface AckResult {
  success: boolean;
  message: string;
}

/**
 * Autorizacion: catedratico titular O auxiliar de la seccion pueden
 * gestionar capitulos (a diferencia de crear/editar la clase en si,
 * que es exclusivo del catedratico — segmentar en capitulos es una
 * tarea de apoyo que el enunciado explicitamente delega tambien al
 * Auxiliar).
 */
export class CapituloService {
  constructor(
    private readonly capituloRepository: ICapituloRepository,
    private readonly docenteRepository: IDocenteRepository
  ) {}

  private async tienePermisoGestion(usuarioId: number, seccionId: number): Promise<boolean> {
    const [esCatedratico, esAuxiliar] = await Promise.all([
      this.docenteRepository.esCatedraticoDeSeccion(usuarioId, seccionId),
      this.docenteRepository.esAuxiliarDeSeccion(usuarioId, seccionId),
    ]);
    return esCatedratico || esAuxiliar;
  }

  async listarCapitulos(claseId: number): Promise<Capitulo[]> {
    return this.capituloRepository.listarPorClase(claseId);
  }

  async crearCapitulo(usuarioId: number, data: NuevoCapitulo): Promise<CapituloAckResult> {
    const seccionId = await this.docenteRepository.obtenerSeccionIdDeClase(data.claseId);
    if (seccionId === null) {
      return { success: false, message: 'Clase no encontrada.' };
    }
    if (!(await this.tienePermisoGestion(usuarioId, seccionId))) {
      return { success: false, message: 'No tienes permiso de gestión sobre esta sección.' };
    }
    if (!data.titulo || data.titulo.trim().length === 0) {
      return { success: false, message: 'El título del capítulo es obligatorio.' };
    }

    const [duracionClase, existentes] = await Promise.all([
      this.capituloRepository.obtenerDuracionClase(data.claseId),
      this.capituloRepository.listarPorClase(data.claseId),
    ]);

    const validacion = validateChapterTimeRange(
      data.tiempoInicioSegundos,
      data.orden,
      duracionClase,
      existentes
    );
    if (!validacion.valid) {
      return { success: false, message: validacion.reason! };
    }

    const capituloId = await this.capituloRepository.crear(data);
    return { success: true, message: 'Capítulo creado exitosamente.', capituloId };
  }

  async actualizarCapitulo(
    usuarioId: number,
    capituloId: number,
    data: Omit<NuevoCapitulo, 'claseId'>
  ): Promise<AckResult> {
    const claseId = await this.capituloRepository.obtenerClaseIdDeCapitulo(capituloId);
    if (claseId === null) {
      return { success: false, message: 'Capítulo no encontrado.' };
    }
    const seccionId = await this.docenteRepository.obtenerSeccionIdDeClase(claseId);
    if (seccionId === null || !(await this.tienePermisoGestion(usuarioId, seccionId))) {
      return { success: false, message: 'No tienes permiso de gestión sobre esta sección.' };
    }

    const [duracionClase, existentes] = await Promise.all([
      this.capituloRepository.obtenerDuracionClase(claseId),
      this.capituloRepository.listarPorClase(claseId),
    ]);

    const validacion = validateChapterTimeRange(
      data.tiempoInicioSegundos,
      data.orden,
      duracionClase,
      existentes,
      capituloId
    );
    if (!validacion.valid) {
      return { success: false, message: validacion.reason! };
    }

    await this.capituloRepository.actualizar(capituloId, data);
    return { success: true, message: 'Capítulo actualizado exitosamente.' };
  }

  async eliminarCapitulo(usuarioId: number, capituloId: number): Promise<AckResult> {
    const claseId = await this.capituloRepository.obtenerClaseIdDeCapitulo(capituloId);
    if (claseId === null) {
      return { success: false, message: 'Capítulo no encontrado.' };
    }
    const seccionId = await this.docenteRepository.obtenerSeccionIdDeClase(claseId);
    if (seccionId === null || !(await this.tienePermisoGestion(usuarioId, seccionId))) {
      return { success: false, message: 'No tienes permiso de gestión sobre esta sección.' };
    }

    await this.capituloRepository.eliminar(capituloId);
    return { success: true, message: 'Capítulo eliminado exitosamente.' };
  }
}
