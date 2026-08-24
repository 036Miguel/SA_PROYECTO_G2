import { RowDataPacket } from 'mysql2';
import { getPool } from '../db/mysqlConnection';

export interface UsuarioBasicoRow {
usuarioId: number;
nombre: string;
apellido: string;
correoInstitucional: string;
}

export interface IUsuarioResolverRepository {
getUsuariosBasico(ids: number[]): Promise<UsuarioBasicoRow[]>;
}

export class MysqlUsuarioResolverRepository implements IUsuarioResolverRepository {
async getUsuariosBasico(ids: number[]): Promise<UsuarioBasicoRow[]> {
    if (ids.length === 0) return [];
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT usuario_id, nombre, apellido, correo_institucional
    FROM usuario
    WHERE usuario_id IN (${ids.map(() => '?').join(',')})`,
    ids
    );
    return rows.map((r) => ({
    usuarioId: r.usuario_id,
    nombre: r.nombre,
    apellido: r.apellido,
    correoInstitucional: r.correo_institucional,
    }));
}
}
