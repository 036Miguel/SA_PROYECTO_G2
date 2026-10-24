import { RowDataPacket } from 'mysql2';
import { getPool } from '../db/mysqlConnection';

export interface SesionRow extends RowDataPacket {
sesion_id: number;
usuario_id: number;
fecha_expiracion: Date;
revocada: number;
}

export interface ISessionRepository {
create(data: {
    usuarioId: number;
    refreshTokenHash: string;
    fechaExpiracion: Date;
    userAgent?: string;
    ipOrigen?: string;
}): Promise<void>;
findActiveByHash(refreshTokenHash: string): Promise<SesionRow | null>;
revokeByHash(refreshTokenHash: string): Promise<void>;
purgarVencidas(): Promise<number>;
}

export class MysqlSessionRepository implements ISessionRepository {
async create(data: {
    usuarioId: number;
    refreshTokenHash: string;
    fechaExpiracion: Date;
    userAgent?: string;
    ipOrigen?: string;
}): Promise<void> {
    const pool = getPool();
    await pool.query(
    `INSERT INTO sesion (usuario_id, refresh_token_hash, fecha_expiracion, user_agent, ip_origen)
    VALUES (?, ?, ?, ?, ?)`,
    [
        data.usuarioId,
        data.refreshTokenHash,
        data.fechaExpiracion,
        data.userAgent ?? null,
        data.ipOrigen ?? null,
    ]
    );
}

async findActiveByHash(refreshTokenHash: string): Promise<SesionRow | null> {
    const pool = getPool();
    const [rows] = await pool.query<SesionRow[]>(
    `SELECT sesion_id, usuario_id, fecha_expiracion, revocada
    FROM sesion
    WHERE refresh_token_hash = ?
        AND revocada = 0
        AND fecha_expiracion > NOW()`,
    [refreshTokenHash]
    );
    return rows.length > 0 ? rows[0] : null;
}

async revokeByHash(refreshTokenHash: string): Promise<void> {
    const pool = getPool();
    await pool.query(
    `UPDATE sesion SET revocada = 1 WHERE refresh_token_hash = ?`,
    [refreshTokenHash]
    );
}

async purgarVencidas(): Promise<number> {
    const pool = getPool();
    const [result] = await pool.query<import('mysql2').ResultSetHeader>(
    `DELETE FROM sesion WHERE revocada = 1 OR fecha_expiracion < NOW()`
    );
    return result.affectedRows;
}
}
