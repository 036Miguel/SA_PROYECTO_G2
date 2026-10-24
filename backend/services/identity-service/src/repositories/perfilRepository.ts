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
/** Dueño del carné (null si esta libre); el carné es UNIQUE entre todas las cuentas. */
findUsuarioIdPorCarnet(carnet: string): Promise<number | null>;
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

async findUsuarioIdPorCarnet(carnet: string): Promise<number | null> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT usuario_id FROM perfil_estudiante WHERE carnet = ? LIMIT 1`,
    [carnet]
    );
    return rows.length > 0 ? Number(rows[0].usuario_id) : null;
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

    const carnet = data.carnet.trim();
    const carrera = data.carrera.trim() || null;
    const semestre = data.semestreActual || null;

    const [existente] = await conn.query<RowDataPacket[]>(
        `SELECT usuario_id FROM perfil_estudiante WHERE usuario_id = ? FOR UPDATE`,
        [usuarioId]
    );

    // UPDATE / INSERT explicitos (no INSERT ... ON DUPLICATE KEY UPDATE): con el
    // carne UNIQUE, ese atajo de MySQL actualiza la fila de OTRA cuenta que ya
    // tenga ese carne y devuelve exito sin tocar la del usuario.
    if (existente.length > 0) {
        if (carnet) {
        await conn.query(
            `UPDATE perfil_estudiante SET carnet = ?, carrera = ?, semestre_actual = ? WHERE usuario_id = ?`,
            [carnet, carrera, semestre, usuarioId]
        );
        } else {
        // Sin carne nuevo: se conserva el que ya tiene (carnet es NOT NULL).
        await conn.query(
            `UPDATE perfil_estudiante SET carrera = ?, semestre_actual = ? WHERE usuario_id = ?`,
            [carrera, semestre, usuarioId]
        );
        }
    } else if (carnet) {
        await conn.query(
        `INSERT INTO perfil_estudiante (usuario_id, carnet, carrera, semestre_actual) VALUES (?, ?, ?, ?)`,
        [usuarioId, carnet, carrera, semestre]
        );
    }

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
