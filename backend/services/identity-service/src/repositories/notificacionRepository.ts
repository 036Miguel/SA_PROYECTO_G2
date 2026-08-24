import { ResultSetHeader } from 'mysql2';
import { getPool } from '../db/mysqlConnection';

export interface INotificacionRepository {
registrar(data: {
    usuarioId: number;
    plantillaId: number;
    tipo: string;
    asunto: string;
    cuerpo: string;
}): Promise<number>;

marcarEnviada(notificacionId: number): Promise<void>;
marcarFallida(notificacionId: number): Promise<void>;
marcarSimulada(notificacionId: number): Promise<void>;
}

/**
 * Registra CADA intento de envio (exitoso, fallido o simulado) en
 * `notificacion`, independientemente de si nodemailer realmente logro
 * conectarse a un servidor SMTP. Asi queda un historial auditable
 * incluso en modo simulado (sin credenciales SMTP configuradas).
 */
export class MysqlNotificacionRepository implements INotificacionRepository {
async registrar(data: {
    usuarioId: number;
    plantillaId: number;
    tipo: string;
    asunto: string;
    cuerpo: string;
}): Promise<number> {
    const pool = getPool();
    const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO notificacion (usuario_id, plantilla_id, tipo, asunto, cuerpo, estado_envio)
    VALUES (?, ?, ?, ?, ?, 'PENDIENTE')`,
    [data.usuarioId, data.plantillaId, data.tipo, data.asunto, data.cuerpo]
    );
    return result.insertId;
}

async marcarEnviada(notificacionId: number): Promise<void> {
    const pool = getPool();
    await pool.query(
    `UPDATE notificacion SET estado_envio = 'ENVIADA', fecha_envio = NOW() WHERE notificacion_id = ?`,
    [notificacionId]
    );
}

async marcarFallida(notificacionId: number): Promise<void> {
    const pool = getPool();
    await pool.query(
    `UPDATE notificacion SET estado_envio = 'FALLIDA', fecha_envio = NOW() WHERE notificacion_id = ?`,
    [notificacionId]
    );
}

async marcarSimulada(notificacionId: number): Promise<void> {
    const pool = getPool();
    await pool.query(
    `UPDATE notificacion SET estado_envio = 'SIMULADO', fecha_envio = NOW() WHERE notificacion_id = ?`,
    [notificacionId]
    );
}
}
