import { IClaseRepository } from '../repositories/claseRepository';
import { IInscripcionRepository } from '../repositories/inscripcionRepository';
import {
  ClaseDetalle,
  ListClasesFiltro,
  ListClasesResultado,
  SeccionInscrita,
  ListCursosCatalogoFiltro,
  ListCursosCatalogoResultado,
  ClasesPorCurso,
} from '../domain/models';

export interface InscribirResult {
  success: boolean;
  message: string;
}

/**
 * Orquesta catalogo + inscripciones. Depende de las INTERFACES de los
 * repositorios (DIP), igual patron que AuthService/PlaybackService/
 * AnalyticsService en los otros 3 microservicios.
 */
export class CatalogService {
  constructor(
    private readonly claseRepository: IClaseRepository,
    private readonly inscripcionRepository: IInscripcionRepository
  ) {}

  async listClases(filtro: ListClasesFiltro): Promise<ListClasesResultado> {
    return this.claseRepository.listClases(filtro);
  }

  async getClaseDetalle(claseId: number): Promise<ClaseDetalle | null> {
    return this.claseRepository.getClaseDetalle(claseId);
  }

  async getClasesBasico(claseIds: number[]) {
    return this.claseRepository.getClasesBasico(claseIds);
  }

  async listCursosInscritos(usuarioId: number): Promise<SeccionInscrita[]> {
    return this.inscripcionRepository.listCursosInscritos(usuarioId);
  }

  async inscribirCurso(usuarioId: number, seccionId: number): Promise<InscribirResult> {
    try {
      await this.inscripcionRepository.inscribirCurso(usuarioId, seccionId);
      return { success: true, message: 'Inscripción realizada exitosamente.' };
    } catch (err: any) {
      // sp_inscribir_curso hace SIGNAL SQLSTATE '45000' si ya estaba
      // inscrito; ese mensaje llega aqui en err.message.
      return { success: false, message: err.message ?? 'No fue posible completar la inscripción.' };
    }
  }

  async listCursosCatalogo(filtro: ListCursosCatalogoFiltro): Promise<ListCursosCatalogoResultado> {
    return this.claseRepository.listCursosCatalogo(filtro);
  }

  async getClasesPorCurso(cursoId: number): Promise<ClasesPorCurso | null> {
    return this.claseRepository.getClasesPorCurso(cursoId);
  }
}
