import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { getPool } from '../db/mysqlConnection';
import { MaterialAdjunto } from '../domain/models';

export interface NuevoMaterialAdjunto {
  claseId: number;
  nombreOriginal: string;
  extension: string;
  mimeType: string;
  rutaAlmacenamiento: string;
  tamanoBytes: number;
  version: number;
  subidoPor: number;
}

export interface IMaterialAdjuntoRepository {
  listarPorClase(claseId: number): Promise<MaterialAdjunto[]>;
  crear(data: NuevoMaterialAdjunto): Promise<number>;
  obtenerUltimaVersion(claseId: number, nombreOriginal: string): Promise<number>;
  eliminar(adjuntoId: number): Promise<void>;
  obtenerClaseIdDeAdjunto(adjuntoId: number): Promise<number | null>;
  obtenerParaDescarga(adjuntoId: number): Promise<{ rutaAlmacenamiento: string; nombreOriginal: string } | null>;
  incrementarContadorDescargas(adjuntoId: number): Promise<void>;
}

export class MysqlMaterialAdjuntoRepository implements IMaterialAdjuntoRepository {
  async listarPorClase(claseId: number): Promise<MaterialAdjunto[]> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT adjunto_id, clase_id, nombre_original, extension, mime_type, ruta_almacenamiento,
              tamano_bytes, version, subido_por, fecha_subida, contador_descargas
       FROM clase_material_adjunto
       WHERE clase_id = ?
       ORDER BY fecha_subida DESC`,
      [claseId]
    );
    return rows.map((r) => ({
      adjuntoId: r.adjunto_id,
      claseId: r.clase_id,
      nombreOriginal: r.nombre_original,
      extension: r.extension,
      mimeType: r.mime_type,
      rutaAlmacenamiento: r.ruta_almacenamiento,
      tamanoBytes: r.tamano_bytes,
      version: r.version,
      subidoPor: r.subido_por,
      fechaSubida: r.fecha_subida,
      contadorDescargas: r.contador_descargas,
    }));
  }

  async crear(data: NuevoMaterialAdjunto): Promise<number> {
    const pool = getPool();
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO clase_material_adjunto
          (clase_id, nombre_original, extension, mime_type, ruta_almacenamiento, tamano_bytes, version, subido_por)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.claseId,
        data.nombreOriginal,
        data.extension,
        data.mimeType,
        data.rutaAlmacenamiento,
        data.tamanoBytes,
        data.version,
        data.subidoPor,
      ]
    );
    return result.insertId;
  }

  /** Version siguiente para un re-upload del mismo nombre de archivo dentro de la misma clase. */
  async obtenerUltimaVersion(claseId: number, nombreOriginal: string): Promise<number> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT MAX(version) AS max_version
       FROM clase_material_adjunto
       WHERE clase_id = ? AND nombre_original = ?`,
      [claseId, nombreOriginal]
    );
    return rows.length > 0 && rows[0].max_version !== null ? rows[0].max_version : 0;
  }

  async eliminar(adjuntoId: number): Promise<void> {
    const pool = getPool();
    await pool.query(`DELETE FROM clase_material_adjunto WHERE adjunto_id = ?`, [adjuntoId]);
  }

  async obtenerClaseIdDeAdjunto(adjuntoId: number): Promise<number | null> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT clase_id FROM clase_material_adjunto WHERE adjunto_id = ?`,
      [adjuntoId]
    );
    return rows.length > 0 ? rows[0].clase_id : null;
  }

  async obtenerParaDescarga(
    adjuntoId: number
  ): Promise<{ rutaAlmacenamiento: string; nombreOriginal: string } | null> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT ruta_almacenamiento, nombre_original FROM clase_material_adjunto WHERE adjunto_id = ?`,
      [adjuntoId]
    );
    if (rows.length === 0) return null;
    return { rutaAlmacenamiento: rows[0].ruta_almacenamiento, nombreOriginal: rows[0].nombre_original };
  }

  async incrementarContadorDescargas(adjuntoId: number): Promise<void> {
    const pool = getPool();
    await pool.query(
      `UPDATE clase_material_adjunto SET contador_descargas = contador_descargas + 1 WHERE adjunto_id = ?`,
      [adjuntoId]
    );
  }
}
