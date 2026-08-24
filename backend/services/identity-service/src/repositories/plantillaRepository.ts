import { RowDataPacket } from 'mysql2';
import { getPool } from '../db/mysqlConnection';

export interface Plantilla {
plantillaId: number;
tipo: string;
asuntoTemplate: string;
cuerpoTemplate: string;
}

export interface IPlantillaRepository {
getPorTipo(tipo: string): Promise<Plantilla | null>;
}

export class MysqlPlantillaRepository implements IPlantillaRepository {
async getPorTipo(tipo: string): Promise<Plantilla | null> {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT plantilla_id, tipo, asunto_template, cuerpo_template FROM plantilla_correo WHERE tipo = ?`,
    [tipo]
    );
    if (rows.length === 0) return null;
    const r = rows[0];
    return { plantillaId: r.plantilla_id, tipo: r.tipo, asuntoTemplate: r.asunto_template, cuerpoTemplate: r.cuerpo_template };
}
}
