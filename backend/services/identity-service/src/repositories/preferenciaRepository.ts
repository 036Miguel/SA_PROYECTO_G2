import { RowDataPacket } from 'mysql2';
import { getPool } from '../db/mysqlConnection';

export interface IPreferenciaRepository {
/** true salvo que exista una fila explicita con activo=0 — por defecto todos reciben. */
estaSuscritoACurso(usuarioId: number, cursoId: number): Promise<boolean>;
setSuscripcionCurso(usuarioId: number, cursoId: number, activo: boolean): Promise<void>;
/** Para la pantalla de Cuenta: estado de varios cursos de una sola vez. */
listSuscripciones(usuarioId: number, cursoIds: number[]): Promise<Map<number, boolean>>;

getRecibirAvisosSistema(usuarioId: number): Promise<boolean>;
setRecibirAvisosSistema(usuarioId: number, activo: boolean): Promise<void>;
/** Correos de todos los usuarios con avisos del sistema activos — para el broadcast del Admin. */
listCorreosParaAvisoSistema(): Promise<{ usuarioId: number; correo: string; nombre: string }[]>;
}

export class MysqlPreferenciaRepository implements IPreferenciaRepository {
async estaSuscritoACurso(usuarioId: number, cursoId: number): Promise<boolean> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT activo FROM suscripcion WHERE usuario_id = ? AND curso_id_ref = ?`,
    [usuarioId, cursoId]
    );
    // Sin fila = nunca opto por salirse = sigue suscrito por defecto.
    if (rows.length === 0) return true;
    return Boolean(rows[0].activo);
}

async setSuscripcionCurso(usuarioId: number, cursoId: number, activo: boolean): Promise<void> {
    const pool = getPool();
    await pool.query(
    `INSERT INTO suscripcion (usuario_id, curso_id_ref, activo)
    VALUES (?, ?, ?)
    ON DUPLICATE KEY UPDATE activo = VALUES(activo)`,
    [usuarioId, cursoId, activo ? 1 : 0]
    );
}

async listSuscripciones(usuarioId: number, cursoIds: number[]): Promise<Map<number, boolean>> {
    const resultado = new Map<number, boolean>(cursoIds.map((id) => [id, true])); // default: todos suscritos
    if (cursoIds.length === 0) return resultado;

    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT curso_id_ref, activo FROM suscripcion
    WHERE usuario_id = ? AND curso_id_ref IN (${cursoIds.map(() => '?').join(',')})`,
    [usuarioId, ...cursoIds]
    );
    for (const row of rows) {
    resultado.set(row.curso_id_ref, Boolean(row.activo));
    }
    return resultado;
}

async getRecibirAvisosSistema(usuarioId: number): Promise<boolean> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT recibir_avisos_sistema FROM usuario WHERE usuario_id = ?`,
    [usuarioId]
    );
    return rows.length > 0 ? Boolean(rows[0].recibir_avisos_sistema) : true;
}

async setRecibirAvisosSistema(usuarioId: number, activo: boolean): Promise<void> {
    const pool = getPool();
    await pool.query(`UPDATE usuario SET recibir_avisos_sistema = ? WHERE usuario_id = ?`, [
    activo ? 1 : 0,
    usuarioId,
    ]);
}

async listCorreosParaAvisoSistema(): Promise<{ usuarioId: number; correo: string; nombre: string }[]> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT usuario_id, correo_institucional, nombre
    FROM usuario
    WHERE recibir_avisos_sistema = 1 AND estado_cuenta = 'ACTIVO'`
    );
    return rows.map((r) => ({ usuarioId: r.usuario_id, correo: r.correo_institucional, nombre: r.nombre }));
}
}
