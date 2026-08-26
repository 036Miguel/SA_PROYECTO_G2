import { IDocenteRepository, NuevaClase, SeccionDocenteRow } from '../repositories/docenteRepository';
import { IInscripcionRepository } from '../repositories/inscripcionRepository';
import { INotificacionClient } from '../clients/notificacionClient';
import { env } from '../config/env';

export interface ClaseAckResult {
  success: boolean;
  message: string;
  claseId?: number;
}

export interface EstudiantesResult {
  authorized: boolean;
  items: { usuarioIdRef: number; estadoMatricula: string; fechaInscripcion: string }[];
}

export interface AckResult {
  success: boolean;
  message: string;
}

/**
 * Autorizacion de GRANO FINO, con DOS niveles distintos:
 *
 * 1. "Dueño de contenido" (solo Catedratico titular): puede crear/editar
 *    las clases grabadas de la seccion.
 * 2. "Gestion de seccion" (Catedratico O Auxiliar asignado): puede ver
 *    el roster y matricular estudiantes, pero NO tocar el contenido.
 *
 * Esto refleja la separacion de responsabilidades del enunciado: el
 * Auxiliar apoya la operacion del curso, no reemplaza al catedratico
 * como dueño del material.
 */
export class DocenteService {
  constructor(
    private readonly docenteRepository: IDocenteRepository,
    private readonly inscripcionRepository: IInscripcionRepository,
    private readonly notificacionClient: INotificacionClient
  ) {}

  async listMisSecciones(usuarioId: number): Promise<SeccionDocenteRow[]> {
    return this.docenteRepository.listMisSecciones(usuarioId);
  }

  /** Solo el catedratico TITULAR de la seccion — crear/editar contenido. */
  private async esCatedraticoTitular(usuarioId: number, seccionId: number): Promise<boolean> {
    return this.docenteRepository.esCatedraticoDeSeccion(usuarioId, seccionId);
  }

  /** Catedratico titular O auxiliar asignado — gestion/roster/matricula. */
  private async tienePermisoGestion(usuarioId: number, seccionId: number): Promise<boolean> {
    const [esCatedratico, esAuxiliar] = await Promise.all([
      this.docenteRepository.esCatedraticoDeSeccion(usuarioId, seccionId),
      this.docenteRepository.esAuxiliarDeSeccion(usuarioId, seccionId),
    ]);
    return esCatedratico || esAuxiliar;
  }

  async createClase(usuarioId: number, data: NuevaClase, etiquetas: string[] = []): Promise<ClaseAckResult> {
    if (!(await this.esCatedraticoTitular(usuarioId, data.seccionId))) {
      return {
        success: false,
        message: 'Solo el catedrático titular de la sección puede crear clases grabadas.',
      };
    }
    if (!data.titulo || !data.urlVideo) {
      return { success: false, message: 'titulo y urlVideo son obligatorios.' };
    }

    const claseId = await this.docenteRepository.createClase(data);
    await this.docenteRepository.syncEtiquetas(claseId, etiquetas);

    // Fire-and-forget: si falla el envio de correo, la clase ya quedo
    // creada de todas formas — no tiene sentido devolver un error de
    // creacion por un problema ajeno (SMTP, identity-service caido, etc).
    void this.notificarNuevaClase(data.seccionId, claseId, data.titulo, data.unidad);

    return { success: true, message: 'Clase creada exitosamente.', claseId };
  }

  private async notificarNuevaClase(seccionId: number, claseId: number, titulo: string, unidad: string): Promise<void> {
    try {
      const [roster, infoSeccion] = await Promise.all([
        this.docenteRepository.listEstudiantesSeccion(seccionId),
        this.docenteRepository.obtenerInfoParaNotificacion(seccionId),
      ]);

      if (!infoSeccion || roster.length === 0) return;

      await this.notificacionClient.notificarNuevaClase({
        usuarioIds: roster.map((r) => r.usuarioIdRef),
        cursoId: infoSeccion.cursoId,
        tituloClase: titulo,
        unidad,
        codigoCurso: infoSeccion.codigoCurso,
        nombreCurso: infoSeccion.nombreCurso,
        urlClase: `${env.frontendBaseUrl}/clase/${claseId}`,
      });
    } catch (err) {
      console.error('[catalog-service] Error notificando nueva clase a los inscritos:', err);
    }
  }

  async updateClase(
    usuarioId: number,
    claseId: number,
    data: NuevaClase,
    etiquetas: string[] = []
  ): Promise<ClaseAckResult> {
    const seccionId = await this.docenteRepository.obtenerSeccionIdDeClase(claseId);
    if (seccionId === null) {
      return { success: false, message: 'Clase no encontrada.' };
    }
    if (!(await this.esCatedraticoTitular(usuarioId, seccionId))) {
      return {
        success: false,
        message: 'Solo el catedrático titular de la sección puede editar clases grabadas.',
      };
    }

    await this.docenteRepository.updateClase(claseId, data);
    await this.docenteRepository.syncEtiquetas(claseId, etiquetas);
    return { success: true, message: 'Clase actualizada exitosamente.' };
  }

  async listEstudiantesSeccion(usuarioId: number, seccionId: number): Promise<EstudiantesResult> {
    if (!(await this.tienePermisoGestion(usuarioId, seccionId))) {
      return { authorized: false, items: [] };
    }
    const items = await this.docenteRepository.listEstudiantesSeccion(seccionId);
    return { authorized: true, items };
  }

  /**
   * Matricula a un estudiante en la seccion. Disponible tanto para el
   * Catedratico titular como para cualquier Auxiliar asignado — a
   * diferencia de crear/editar clases, esto es "gestion", no "contenido".
   * Reutiliza sp_inscribir_curso (mismo procedimiento que el
   * autoregistro del estudiante), asi que la validacion de duplicados
   * queda cubierta gratis por la misma logica transaccional.
   */
  async matricularEstudiante(
    usuarioId: number,
    seccionId: number,
    usuarioIdEstudiante: number
  ): Promise<AckResult> {
    if (!(await this.tienePermisoGestion(usuarioId, seccionId))) {
      return { success: false, message: 'No tienes permiso de gestión sobre esta sección.' };
    }

    try {
      await this.inscripcionRepository.inscribirCurso(usuarioIdEstudiante, seccionId);
      return { success: true, message: 'Estudiante matriculado exitosamente.' };
    } catch (err: any) {
      return { success: false, message: err.message ?? 'No fue posible matricular al estudiante.' };
    }
  }
}
