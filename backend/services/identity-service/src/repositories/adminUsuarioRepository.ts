import { RowDataPacket } from 'mysql2';
import { getPool } from '../db/mysqlConnection';

export interface UsuarioAdminRow {
usuarioId: number;
correoInstitucional: string;
nombre: string;
apellido: string;
estadoCuenta: string;
roles: string[];
}

export interface IAdminUsuarioRepository {
listUsuarios(busqueda: string, limite: number): Promise<UsuarioAdminRow[]>;
replaceRoles(usuarioId: number, roles: string[]): Promise<void>;
updateEstadoCuenta(usuarioId: number, estado: string): Promise<void>;
}

export class MysqlAdminUsuarioRepository implements IAdminUsuarioRepository {
async listUsuarios(busqueda: string, limite: number): Promise<UsuarioAdminRow[]> {
    const pool = getPool();
    const params: (string | number)[] = [];
    let where = '';
    if (busqueda) {
    where = 'WHERE u.correo_institucional LIKE ? OR u.nombre LIKE ? OR u.apellido LIKE ?';
    params.push(`%${busqueda}%`, `%${busqueda}%`, `%${busqueda}%`);
    }
    params.push(limite);

    const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT u.usuario_id, u.correo_institucional, u.nombre, u.apellido, u.estado_cuenta,
            GROUP_CONCAT(r.nombre_rol) AS roles_concat
    FROM usuario u
    LEFT JOIN usuario_rol ur ON ur.usuario_id = u.usuario_id
    LEFT JOIN rol r ON r.rol_id = ur.rol_id
    ${where}
    GROUP BY u.usuario_id
    ORDER BY u.usuario_id
    LIMIT ?`,
    params
    );

    return rows.map((row) => ({
    usuarioId: row.usuario_id,
    correoInstitucional: row.correo_institucional,
    nombre: row.nombre,
    apellido: row.apellido,
    estadoCuenta: row.estado_cuenta,
    roles: row.roles_concat ? row.roles_concat.split(',') : [],
    }));
}

/** Reemplaza TODO el conjunto de roles del usuario (borra los actuales, inserta los nuevos). */
async replaceRoles(usuarioId: number, roles: string[]): Promise<void> {
    const pool = getPool();
    const conn = await pool.getConnection();
    try {
    await conn.beginTransaction();

    await conn.query(`DELETE FROM usuario_rol WHERE usuario_id = ?`, [usuarioId]);

    if (roles.length > 0) {
        const [rolRows] = await conn.query<RowDataPacket[]>(
        `SELECT rol_id, nombre_rol FROM rol WHERE nombre_rol IN (${roles.map(() => '?').join(',')})`,
        roles
        );
        for (const rolRow of rolRows) {
        await conn.query(`INSERT INTO usuario_rol (usuario_id, rol_id) VALUES (?, ?)`, [
            usuarioId,
            rolRow.rol_id,
        ]);
        }
    }

    await conn.commit();
    } catch (err) {
    await conn.rollback();
    throw err;
    } finally {
    conn.release();
    }
}

async updateEstadoCuenta(usuarioId: number, estado: string): Promise<void> {
    const pool = getPool();
    await pool.query(`UPDATE usuario SET estado_cuenta = ? WHERE usuario_id = ?`, [estado, usuarioId]);
}
}
