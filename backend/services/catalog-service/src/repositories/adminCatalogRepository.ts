import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { getPool } from '../db/mysqlConnection';

export interface SeccionAdminRow {
  seccionId: number;
  codigoCurso: string;
  nombreCurso: string;
  seccion: string;
  horario: string;
  catedraticoIdRef: number;
  anio: number;
  ciclo: string;
}

export interface NuevaClaseSpInput {
  seccionId: number;
  titulo: string;
  unidad: string;
  tema: string;
  fechaImpartida: string;
  urlVideo: string;
  silaboUrl: string;
  duracionSegundos: number;
}

export interface IAdminCatalogRepository {
  listEscuelas(): Promise<{ escuelaId: number; nombre: string }[]>;
  createEscuela(nombre: string): Promise<void>;

  listCursos(): Promise<{ cursoId: number; nombre: string; codigo: string; creditos: number; escuelaId: number }[]>;
  createCurso(data: { nombre: string; codigo: string; creditos: number; escuelaId: number }): Promise<void>;

  listSemestres(): Promise<{ semestreId: number; anio: number; ciclo: string }[]>;
  createSemestre(anio: number, ciclo: string): Promise<void>;

  createSeccion(data: {
    cursoId: number;
    semestreId: number;
    catedraticoIdRef: number;
    seccion: string;
    horario: string;
  }): Promise<number>;
  listSecciones(): Promise<SeccionAdminRow[]>;

  assignAuxiliar(seccionId: number, usuarioIdRef: number): Promise<void>;

  listDocentesActivos(): Promise<number[]>;

  /** Unico punto de insercion de clases via SP — usado por la carga masiva CSV. */
  registrarClaseViaSp(data: NuevaClaseSpInput): Promise<number>;
}

export class MysqlAdminCatalogRepository implements IAdminCatalogRepository {
  async listEscuelas() {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(`SELECT escuela_id, nombre FROM escuela ORDER BY nombre`);
    return rows.map((r) => ({ escuelaId: r.escuela_id, nombre: r.nombre }));
  }

  async createEscuela(nombre: string) {
    const pool = getPool();
    await pool.query(`INSERT INTO escuela (nombre) VALUES (?)`, [nombre]);
  }

  async listCursos() {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT curso_id, nombre, codigo, creditos, escuela_id FROM curso ORDER BY codigo`
    );
    return rows.map((r) => ({
      cursoId: r.curso_id,
      nombre: r.nombre,
      codigo: r.codigo,
      creditos: r.creditos,
      escuelaId: r.escuela_id,
    }));
  }

  async createCurso(data: { nombre: string; codigo: string; creditos: number; escuelaId: number }) {
    const pool = getPool();
    await pool.query(`INSERT INTO curso (nombre, codigo, creditos, escuela_id) VALUES (?, ?, ?, ?)`, [
      data.nombre,
      data.codigo,
      data.creditos,
      data.escuelaId,
    ]);
  }

  async listSemestres() {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT semestre_id, anio, ciclo FROM semestre ORDER BY anio DESC, ciclo DESC`
    );
    return rows.map((r) => ({ semestreId: r.semestre_id, anio: r.anio, ciclo: r.ciclo }));
  }

  async createSemestre(anio: number, ciclo: string) {
    const pool = getPool();
    await pool.query(`INSERT INTO semestre (anio, ciclo) VALUES (?, ?)`, [anio, ciclo]);
  }

  async createSeccion(data: {
    cursoId: number;
    semestreId: number;
    catedraticoIdRef: number;
    seccion: string;
    horario: string;
  }) {
    const pool = getPool();
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO seccion_curso (curso_id, semestre_id, catedratico_id_ref, seccion, horario)
       VALUES (?, ?, ?, ?, ?)`,
      [data.cursoId, data.semestreId, data.catedraticoIdRef, data.seccion, data.horario || null]
    );
    return result.insertId;
  }

  async assignAuxiliar(seccionId: number, usuarioIdRef: number) {
    const pool = getPool();
    await pool.query(
      `INSERT IGNORE INTO seccion_auxiliar (seccion_id, usuario_id_ref) VALUES (?, ?)`,
      [seccionId, usuarioIdRef]
    );
  }

  async listSecciones(): Promise<SeccionAdminRow[]> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT sc.seccion_id, c.codigo AS codigo_curso, c.nombre AS nombre_curso,
              sc.seccion, sc.horario, sc.catedratico_id_ref, s.anio, s.ciclo
       FROM seccion_curso sc
       JOIN curso c ON c.curso_id = sc.curso_id
       JOIN semestre s ON s.semestre_id = sc.semestre_id
       ORDER BY s.anio DESC, s.ciclo DESC, c.codigo`
    );
    return rows.map((r) => ({
      seccionId: r.seccion_id,
      codigoCurso: r.codigo_curso,
      nombreCurso: r.nombre_curso,
      seccion: r.seccion,
      horario: r.horario ?? '',
      catedraticoIdRef: r.catedratico_id_ref,
      anio: r.anio,
      ciclo: r.ciclo,
    }));
  }

  async listDocentesActivos(): Promise<number[]> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT DISTINCT catedratico_id_ref FROM seccion_curso ORDER BY catedratico_id_ref`
    );
    return rows.map((r) => r.catedratico_id_ref);
  }

  /**
   * UNICO metodo de esta clase que inserta clases — y lo hace invocando
   * sp_registrar_clase (ver sql/19_sp_registrar_clase.sql), nunca con
   * un INSERT directo. El OUT param se recupera via variable de sesion
   * (@clase_id), por lo que el CALL y el SELECT deben compartir la
   * misma conexion (mismo patron que sp_registrar_usuario en identity-service).
   */
  async registrarClaseViaSp(data: NuevaClaseSpInput): Promise<number> {
    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.query(
        `CALL sp_registrar_clase(?, ?, ?, ?, ?, ?, ?, ?, @clase_id)`,
        [
          data.seccionId,
          data.titulo,
          data.unidad || null,
          data.tema || null,
          data.fechaImpartida || null,
          data.urlVideo,
          data.silaboUrl || null,
          data.duracionSegundos || 0,
        ]
      );
      const [rows] = await conn.query<RowDataPacket[]>(`SELECT @clase_id AS claseId`);
      return rows[0].claseId;
    } finally {
      conn.release();
    }
  }
}
