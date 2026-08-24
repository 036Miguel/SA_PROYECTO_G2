import { RowDataPacket } from 'mysql2';
import { getPool } from '../db/mysqlConnection';
import { SeccionInscrita } from '../domain/models';

interface SeccionInscritaRow extends RowDataPacket {
  seccion_id: number;
  curso_id: number;
  codigo_curso: string;
  nombre_curso: string;
  creditos: number;
  seccion: string;
  horario: string | null;
  catedratico_id_ref: number;
  estado_matricula: string;
}

export interface IInscripcionRepository {
  listCursosInscritos(usuarioId: number): Promise<SeccionInscrita[]>;
  inscribirCurso(usuarioId: number, seccionId: number): Promise<void>;
}

export class MysqlInscripcionRepository implements IInscripcionRepository {
  async listCursosInscritos(usuarioId: number): Promise<SeccionInscrita[]> {
    const pool = getPool();
    const [rows] = await pool.query<SeccionInscritaRow[]>(
      `SELECT
          sc.seccion_id, c.curso_id, c.codigo AS codigo_curso, c.nombre AS nombre_curso,
          c.creditos, sc.seccion, sc.horario, sc.catedratico_id_ref,
          i.estado_matricula
       FROM inscripcion i
       JOIN seccion_curso sc ON sc.seccion_id = i.seccion_id
       JOIN curso c ON c.curso_id = sc.curso_id
       WHERE i.usuario_id_ref = ?
       ORDER BY c.codigo`,
      [usuarioId]
    );

    return rows.map((row) => ({
      seccionId: row.seccion_id,
      cursoId: row.curso_id,
      codigoCurso: row.codigo_curso,
      nombreCurso: row.nombre_curso,
      creditos: row.creditos,
      seccion: row.seccion,
      horario: row.horario ?? '',
      catedraticoIdRef: row.catedratico_id_ref,
      estadoMatricula: row.estado_matricula,
    }));
  }

  /**
   * Delega la logica transaccional (validar duplicado + insertar) al
   * procedimiento sp_inscribir_curso — ver
   * sql/13_catalog_procedures_views.sql.
   */
  async inscribirCurso(usuarioId: number, seccionId: number): Promise<void> {
    const pool = getPool();
    await pool.query(`CALL sp_inscribir_curso(?, ?)`, [usuarioId, seccionId]);
  }
}
