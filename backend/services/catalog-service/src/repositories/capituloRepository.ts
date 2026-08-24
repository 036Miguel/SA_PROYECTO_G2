import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { getPool } from '../db/mysqlConnection';
import { Capitulo } from '../domain/models';

export interface NuevoCapitulo {
  claseId: number;
  titulo: string;
  tiempoInicioSegundos: number;
  orden: number;
}

export interface ICapituloRepository {
  listarPorClase(claseId: number): Promise<Capitulo[]>;
  crear(data: NuevoCapitulo): Promise<number>;
  actualizar(capituloId: number, data: Omit<NuevoCapitulo, 'claseId'>): Promise<void>;
  eliminar(capituloId: number): Promise<void>;
  obtenerClaseIdDeCapitulo(capituloId: number): Promise<number | null>;
  obtenerDuracionClase(claseId: number): Promise<number>;
}

export class MysqlCapituloRepository implements ICapituloRepository {
  async listarPorClase(claseId: number): Promise<Capitulo[]> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT capitulo_id, clase_id, titulo, tiempo_inicio_segundos, orden
       FROM clase_capitulo
       WHERE clase_id = ?
       ORDER BY orden ASC`,
      [claseId]
    );
    return rows.map((r) => ({
      capituloId: r.capitulo_id,
      claseId: r.clase_id,
      titulo: r.titulo,
      tiempoInicioSegundos: r.tiempo_inicio_segundos,
      orden: r.orden,
    }));
  }

  async crear(data: NuevoCapitulo): Promise<number> {
    const pool = getPool();
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO clase_capitulo (clase_id, titulo, tiempo_inicio_segundos, orden)
       VALUES (?, ?, ?, ?)`,
      [data.claseId, data.titulo, data.tiempoInicioSegundos, data.orden]
    );
    return result.insertId;
  }

  async actualizar(capituloId: number, data: Omit<NuevoCapitulo, 'claseId'>): Promise<void> {
    const pool = getPool();
    await pool.query(
      `UPDATE clase_capitulo
       SET titulo = ?, tiempo_inicio_segundos = ?, orden = ?
       WHERE capitulo_id = ?`,
      [data.titulo, data.tiempoInicioSegundos, data.orden, capituloId]
    );
  }

  async eliminar(capituloId: number): Promise<void> {
    const pool = getPool();
    await pool.query(`DELETE FROM clase_capitulo WHERE capitulo_id = ?`, [capituloId]);
  }

  async obtenerClaseIdDeCapitulo(capituloId: number): Promise<number | null> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT clase_id FROM clase_capitulo WHERE capitulo_id = ?`,
      [capituloId]
    );
    return rows.length > 0 ? rows[0].clase_id : null;
  }

  async obtenerDuracionClase(claseId: number): Promise<number> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT duracion_segundos FROM clase_grabada WHERE clase_id = ?`,
      [claseId]
    );
    return rows.length > 0 ? rows[0].duracion_segundos ?? 0 : 0;
  }
}
