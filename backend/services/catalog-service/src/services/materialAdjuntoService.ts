import { IMaterialAdjuntoRepository, NuevoMaterialAdjunto } from '../repositories/materialAdjuntoRepository';
import { IDocenteRepository } from '../repositories/docenteRepository';
import { MaterialAdjunto } from '../domain/models';
import { validateAttachmentFile } from '../utils/attachmentValidator';

export interface MaterialAckResult {
  success: boolean;
  message: string;
  adjuntoId?: number;
  version?: number;
}

export interface AckResult {
  success: boolean;
  message: string;
}

export interface EliminarMaterialResult {
  success: boolean;
  message: string;
  /** Solo presente cuando success=true — el gateway la usa para limpiar el objeto en GCS. */
  rutaAlmacenamiento?: string;
}

export interface DescargaResult {
  found: boolean;
  rutaAlmacenamiento?: string;
  nombreOriginal?: string;
}

export interface NuevoMaterialInput {
  claseId: number;
  nombreOriginal: string;
  extension: string;
  mimeType: string;
  rutaAlmacenamiento: string;
  tamanoBytes: number;
}

/**
 * Autorizacion: mismo criterio que CapituloService — catedratico
 * titular O auxiliar de la seccion pueden subir/versionar/eliminar
 * material adjunto.
 *
 * La validacion de extension/MIME/tamano SIEMPRE se re-verifica aqui
 * (ademas de la que ya aplico el gateway antes de escribir a disco),
 * porque catalog-service es la fuente de verdad de negocio y no debe
 * confiar ciegamente en que el gateway no cambio.
 */
export class MaterialAdjuntoService {
  constructor(
    private readonly materialRepository: IMaterialAdjuntoRepository,
    private readonly docenteRepository: IDocenteRepository
  ) {}

  private async tienePermisoGestion(usuarioId: number, seccionId: number): Promise<boolean> {
    const [esCatedratico, esAuxiliar] = await Promise.all([
      this.docenteRepository.esCatedraticoDeSeccion(usuarioId, seccionId),
      this.docenteRepository.esAuxiliarDeSeccion(usuarioId, seccionId),
    ]);
    return esCatedratico || esAuxiliar;
  }

  async listarMateriales(claseId: number): Promise<MaterialAdjunto[]> {
    return this.materialRepository.listarPorClase(claseId);
  }

  async registrarMaterial(usuarioId: number, data: NuevoMaterialInput): Promise<MaterialAckResult> {
    const seccionId = await this.docenteRepository.obtenerSeccionIdDeClase(data.claseId);
    if (seccionId === null) {
      return { success: false, message: 'Clase no encontrada.' };
    }
    if (!(await this.tienePermisoGestion(usuarioId, seccionId))) {
      return { success: false, message: 'No tienes permiso de gestión sobre esta sección.' };
    }

    const validacion = validateAttachmentFile(data.nombreOriginal, data.mimeType, data.tamanoBytes);
    if (!validacion.valid) {
      return { success: false, message: validacion.reason! };
    }

    const ultimaVersion = await this.materialRepository.obtenerUltimaVersion(data.claseId, data.nombreOriginal);
    const nuevaVersion = ultimaVersion + 1;

    const nuevoMaterial: NuevoMaterialAdjunto = {
      claseId: data.claseId,
      nombreOriginal: data.nombreOriginal,
      extension: data.extension,
      mimeType: data.mimeType,
      rutaAlmacenamiento: data.rutaAlmacenamiento,
      tamanoBytes: data.tamanoBytes,
      version: nuevaVersion,
      subidoPor: usuarioId,
    };

    const adjuntoId = await this.materialRepository.crear(nuevoMaterial);
    return { success: true, message: 'Material adjunto registrado exitosamente.', adjuntoId, version: nuevaVersion };
  }

  async eliminarMaterial(usuarioId: number, adjuntoId: number): Promise<EliminarMaterialResult> {
    const claseId = await this.materialRepository.obtenerClaseIdDeAdjunto(adjuntoId);
    if (claseId === null) {
      return { success: false, message: 'Material adjunto no encontrado.' };
    }
    const seccionId = await this.docenteRepository.obtenerSeccionIdDeClase(claseId);
    if (seccionId === null || !(await this.tienePermisoGestion(usuarioId, seccionId))) {
      return { success: false, message: 'No tienes permiso de gestión sobre esta sección.' };
    }

    // Se recupera la ruta ANTES de borrar la fila — es la unica
    // oportunidad de que el gateway sepa que objeto limpiar en GCS.
    const info = await this.materialRepository.obtenerParaDescarga(adjuntoId);

    await this.materialRepository.eliminar(adjuntoId);
    return {
      success: true,
      message: 'Material adjunto eliminado exitosamente.',
      rutaAlmacenamiento: info?.rutaAlmacenamiento,
    };
  }

  /** Cualquier usuario autenticado puede descargar — la autorizacion aqui es solo "existe". */
  async registrarDescarga(adjuntoId: number): Promise<DescargaResult> {
    const info = await this.materialRepository.obtenerParaDescarga(adjuntoId);
    if (!info) {
      return { found: false };
    }
    await this.materialRepository.incrementarContadorDescargas(adjuntoId);
    return { found: true, rutaAlmacenamiento: info.rutaAlmacenamiento, nombreOriginal: info.nombreOriginal };
  }
}
