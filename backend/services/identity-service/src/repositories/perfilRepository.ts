import { RowDataPacket } from 'mysql2';
import { getPool } from '../db/mysqlConnection';

export interface PerfilRow {
usuarioId: number;
correoInstitucional: string;
nombre: string;
apellido: string;
carnet: string;
carrera: string;
semestreActual: number;
roles: string[];
}

export interface IPerfilRepository {
getPerfil(usuarioId: number): Promise<PerfilRow | null>;
updatePerfil(
    usuarioId: number,
    data: { nombre: string; apellido: string; carnet: string; carrera: string; semestreActual: number }
): Promise<void>;
updatePasswordHash(usuarioId: number, hash: string): Promise<void>;
}

export class MysqlPerfilRepository implements IPerfilRepository {
async getPerfil(usuarioId: number): Promise<PerfilRow | null> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT
        u.usuario_id, u.correo_institucional, u.nombre, u.apellido,
        pe.carnet, pe.carrera, pe.semestre_actual,
        GROUP_CONCAT(r.nombre_rol) AS roles_concat
    FROM usuario u
    LEFT JOIN perfil_estudiante pe ON pe.usuario_id = u.usuario_id
    LEFT JOIN usuario_rol ur ON ur.usuario_id = u.usuario_id
    LEFT JOIN rol r ON r.rol_id = ur.rol_id
    WHERE u.usuario_id = ?
    GROUP BY u.usuario_id`,
    [usuarioId]
    );

    if (rows.length === 0) return null;
    const row = rows[0];

    return {
    usuarioId: row.usuario_id,
    correoInstitucional: row.correo_institucional,
    nombre: row.nombre,
    apellido: row.apellido,
    carnet: row.carnet ?? '',
    carrera: row.carrera ?? '',
    semestreActual: row.semestre_actual ?? 0,
    roles: row.roles_concat ? row.roles_concat.split(',') : [],
    };
}

async updatePerfil(
    usuarioId: number,
    data: { nombre: string; apellido: string; carnet: string; carrera: string; semestreActual: number }
): Promise<void> {
    const pool = getPool();
    const conn = await pool.getConnection();
    try {
    await conn.beginTransaction();

    await conn.query(`UPDATE usuario SET nombre = ?, apellido = ? WHERE usuario_id = ?`, [
        data.nombre,
        data.apellido,
        usuarioId,
    ]);

    await conn.query(
        `INSERT INTO perfil_estudiante (usuario_id, carnet, carrera, semestre_actual)
        VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            carnet = VALUES(carnet), carrera = VALUES(carrera), semestre_actual = VALUES(semestre_actual)`,
        [usuarioId, data.carnet.trim() || null, data.carrera.trim() || null, data.semestreActual || null]
    );

    await conn.commit();
    } catch (err) {
    await conn.rollback();
    throw err;
    } finally {
    conn.release();
    }
}

async updatePasswordHash(usuarioId: number, hash: string): Promise<void> {
    const pool = getPool();
    await pool.query(`UPDATE usuario SET hash_password = ? WHERE usuario_id = ?`, [hash, usuarioId]);
}
}
