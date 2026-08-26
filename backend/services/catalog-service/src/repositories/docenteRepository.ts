import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { getPool } from '../db/mysqlConnection';

export interface SeccionDocenteRow {
  seccionId: number;
  codigoCurso: string;
  nombreCurso: string;
  seccion: string;
  horario: string;
  rolStaff: 'CATEDRATICO' | 'AUXILIAR';
  totalEstudiantes: number;
}

export interface NuevaClase {
  seccionId: number;
  titulo: string;
  unidad: string;
  tema: string;
  fechaImpartida: string;
  urlVideo: string;
  silaboUrl: string;
  duracionSegundos: number;
}

export interface IDocenteRepository {
  /** true si el usuario es catedratico titular de la seccion. */
  esCatedraticoDeSeccion(usuarioId: number, seccionId: number): Promise<boolean>;
  /** true si el usuario es auxiliar asignado a la seccion. */
  esAuxiliarDeSeccion(usuarioId: number, seccionId: number): Promise<boolean>;
  listMisSecciones(usuarioId: number): Promise<SeccionDocenteRow[]>;
  createClase(data: NuevaClase): Promise<number>;
  updateClase(claseId: number, data: NuevaClase): Promise<void>;
  /** Reemplaza el conjunto de etiquetas de una clase (get-or-create por nombre). */
  syncEtiquetas(claseId: number, nombres: string[]): Promise<void>;
  obtenerSeccionIdDeClase(claseId: number): Promise<number | null>;
  listEstudiantesSeccion(seccionId: number): Promise<
    { usuarioIdRef: number; estadoMatricula: string; fechaInscripcion: string }[]
  >;
  obtenerInfoParaNotificacion(
    seccionId: number
  ): Promise<{ cursoId: number; codigoCurso: string; nombreCurso: string } | null>;
}

export class MysqlDocenteRepository implements IDocenteRepository {
  async esCatedraticoDeSeccion(usuarioId: number, seccionId: number): Promise<boolean> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM seccion_curso WHERE seccion_id = ? AND catedratico_id_ref = ?`,
      [seccionId, usuarioId]
    );
    return rows.length > 0;
  }

  async esAuxiliarDeSeccion(usuarioId: number, seccionId: number): Promise<boolean> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM seccion_auxiliar WHERE seccion_id = ? AND usuario_id_ref = ?`,
      [seccionId, usuarioId]
    );
    return rows.length > 0;
  }

  async listMisSecciones(usuarioId: number): Promise<SeccionDocenteRow[]> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT sc.seccion_id, c.codigo AS codigo_curso, c.nombre AS nombre_curso,
              sc.seccion, sc.horario, 'CATEDRATICO' AS rol_staff,
              (SELECT COUNT(*) FROM inscripcion i WHERE i.seccion_id = sc.seccion_id) AS total_estudiantes
       FROM seccion_curso sc
       JOIN curso c ON c.curso_id = sc.curso_id
       WHERE sc.catedratico_id_ref = ?
       UNION
       SELECT sc.seccion_id, c.codigo AS codigo_curso, c.nombre AS nombre_curso,
              sc.seccion, sc.horario, 'AUXILIAR' AS rol_staff,
              (SELECT COUNT(*) FROM inscripcion i WHERE i.seccion_id = sc.seccion_id) AS total_estudiantes
       FROM seccion_curso sc
       JOIN curso c ON c.curso_id = sc.curso_id
       JOIN seccion_auxiliar sa ON sa.seccion_id = sc.seccion_id
       WHERE sa.usuario_id_ref = ?
       ORDER BY codigo_curso`,
      [usuarioId, usuarioId]
    );

    return rows.map((row) => ({
      seccionId: row.seccion_id,
      codigoCurso: row.codigo_curso,
      nombreCurso: row.nombre_curso,
      seccion: row.seccion,
      horario: row.horario ?? '',
      rolStaff: row.rol_staff,
      totalEstudiantes: row.total_estudiantes,
    }));
  }

  async createClase(data: NuevaClase): Promise<number> {
    const pool = getPool();
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO clase_grabada
          (seccion_id, titulo, unidad, tema, fecha_impartida, url_video, silabo_url, duracion_segundos)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.seccionId,
        data.titulo,
        data.unidad,
        data.tema,
        data.fechaImpartida,
        data.urlVideo,
        data.silaboUrl || null,
        data.duracionSegundos,
      ]
    );
    return result.insertId;
  }

  async updateClase(claseId: number, data: NuevaClase): Promise<void> {
    const pool = getPool();
    await pool.query(
      `UPDATE clase_grabada
       SET titulo = ?, unidad = ?, tema = ?, fecha_impartida = ?, url_video = ?, silabo_url = ?, duracion_segundos = ?
       WHERE clase_id = ?`,
      [
        data.titulo,
        data.unidad,
        data.tema,
        data.fechaImpartida,
        data.urlVideo,
        data.silaboUrl || null,
        data.duracionSegundos,
        claseId,
      ]
    );
  }

  /**
   * Reemplaza por completo las etiquetas de la clase: borra las
   * asociaciones actuales y vuelve a crearlas contra `etiqueta` con
   * get-or-create por nombre (columna UNIQUE — el "ON DUPLICATE KEY
   * UPDATE etiqueta_id = LAST_INSERT_ID(etiqueta_id)" es el truco
   * estandar de MySQL para recuperar el id existente en el mismo
   * round-trip sin una segunda consulta SELECT).
   */
  async syncEtiquetas(claseId: number, nombres: string[]): Promise<void> {
    const pool = getPool();
    const limpios = [...new Set(nombres.map((n) => n.trim()).filter((n) => n.length > 0))];

    await pool.query(`DELETE FROM clase_etiqueta WHERE clase_id = ?`, [claseId]);
    if (limpios.length === 0) return;

    for (const nombre of limpios) {
      const [result] = await pool.query<ResultSetHeader>(
        `INSERT INTO etiqueta (nombre) VALUES (?)
         ON DUPLICATE KEY UPDATE etiqueta_id = LAST_INSERT_ID(etiqueta_id)`,
        [nombre]
      );
      await pool.query(
        `INSERT IGNORE INTO clase_etiqueta (clase_id, etiqueta_id) VALUES (?, ?)`,
        [claseId, result.insertId]
      );
    }
  }

  async obtenerSeccionIdDeClase(claseId: number): Promise<number | null> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT seccion_id FROM clase_grabada WHERE clase_id = ?`,
      [claseId]
    );
    return rows.length > 0 ? rows[0].seccion_id : null;
  }

  async listEstudiantesSeccion(
    seccionId: number
  ): Promise<{ usuarioIdRef: number; estadoMatricula: string; fechaInscripcion: string }[]> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT usuario_id_ref, estado_matricula, fecha_inscripcion
       FROM inscripcion
       WHERE seccion_id = ?
       ORDER BY fecha_inscripcion DESC`,
      [seccionId]
    );
    return rows.map((r) => ({
      usuarioIdRef: r.usuario_id_ref,
      estadoMatricula: r.estado_matricula,
      fechaInscripcion: r.fecha_inscripcion,
    }));
  }

  async obtenerInfoParaNotificacion(
    seccionId: number
  ): Promise<{ cursoId: number; codigoCurso: string; nombreCurso: string } | null> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT c.curso_id, c.codigo AS codigo_curso, c.nombre AS nombre_curso
       FROM seccion_curso sc
       JOIN curso c ON c.curso_id = sc.curso_id
       WHERE sc.seccion_id = ?`,
      [seccionId]
    );
    if (rows.length === 0) return null;
    return { cursoId: rows[0].curso_id, codigoCurso: rows[0].codigo_curso, nombreCurso: rows[0].nombre_curso };
  }
}
