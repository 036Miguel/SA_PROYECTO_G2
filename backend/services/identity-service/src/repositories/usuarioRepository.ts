import { RowDataPacket } from 'mysql2';
import { getPool } from '../db/mysqlConnection';

export interface UsuarioRow extends RowDataPacket {
  usuario_id: number;
  correo_institucional: string;
  nombre: string;
  apellido: string;
  hash_password: string;
  estado_cuenta: string;
}

/**
 * Contrato del repositorio (DIP): el AuthService depende de esta interfaz,
 * no de la implementacion concreta de MySQL.
 */
export interface IUsuarioRepository {
  findByEmail(correo: string): Promise<UsuarioRow | null>;
  findById(usuarioId: number): Promise<UsuarioRow | null>;
  createUsuario(data: {
    correo: string;
    nombre: string;
    apellido: string;
    hashPassword: string;
  }): Promise<number>;
  createUsuarioOAuth(data: {
    correo: string;
    nombre: string;
    apellido: string;
    proveedor: string;
    oauthSub: string;
  }): Promise<number>;
  linkOAuthIfMissing(usuarioId: number, proveedor: string, oauthSub: string): Promise<void>;
  getRoles(usuarioId: number): Promise<string[]>;
}

interface RolRow extends RowDataPacket {
  nombre_rol: string;
}

interface UsuarioIdRow extends RowDataPacket {
  usuarioId: number;
}

export class MysqlUsuarioRepository implements IUsuarioRepository {
  async findByEmail(correo: string): Promise<UsuarioRow | null> {
    const pool = getPool();
    const [rows] = await pool.query<UsuarioRow[]>(
      `SELECT usuario_id, correo_institucional, nombre, apellido,
              hash_password, estado_cuenta
       FROM usuario
       WHERE correo_institucional = ?`,
      [correo]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async findById(usuarioId: number): Promise<UsuarioRow | null> {
    const pool = getPool();
    const [rows] = await pool.query<UsuarioRow[]>(
      `SELECT usuario_id, correo_institucional, nombre, apellido,
              hash_password, estado_cuenta
        FROM usuario
        WHERE usuario_id = ?`,
      [usuarioId]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  /**
   * Inserta el usuario y le asigna el rol por defecto (Estudiante) de forma
   * transaccional, delegando la logica al procedimiento almacenado
   * sp_registrar_usuario (ver sql/02_auth_procedures_triggers.sql).
   *
   * IMPORTANTE: el parametro OUT se recibe via variable de sesion
   * (@usuario_id), por lo que el CALL y el SELECT que la lee deben
   * ejecutarse en la MISMA conexion — de ahi el uso explicito de
   * pool.getConnection() en vez de pool.query() directo.
   */
  async createUsuario(data: {
    correo: string;
    nombre: string;
    apellido: string;
    hashPassword: string;
  }): Promise<number> {
    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.query(
        `CALL sp_registrar_usuario(?, ?, ?, ?, @usuario_id)`,
        [data.correo, data.nombre, data.apellido, data.hashPassword]
      );

      const [rows] = await conn.query<UsuarioIdRow[]>(
        `SELECT @usuario_id AS usuarioId`
      );

      return rows[0].usuarioId;
    } finally {
      conn.release();
    }
  }

    /**
   * Registra un usuario que inicia sesion por primera vez via OAuth
   * (Google), delegando al procedimiento sp_registrar_usuario_oauth
   * (mismo patron transaccional que createUsuario, sin password local).
   */
  async createUsuarioOAuth(data: {
    correo: string;
    nombre: string;
    apellido: string;
    proveedor: string;
    oauthSub: string;
  }): Promise<number> {
    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.query(
        `CALL sp_registrar_usuario_oauth(?, ?, ?, ?, ?, @usuario_id)`,
        [data.correo, data.nombre, data.apellido, data.proveedor, data.oauthSub]
      );

      const [rows] = await conn.query<UsuarioIdRow[]>(
        `SELECT @usuario_id AS usuarioId`
      );

      return rows[0].usuarioId;
    } finally {
      conn.release();
    }
  }

  /**
   * Si un usuario ya existia con cuenta de password local y ahora inicia
   * sesion con Google por primera vez, vincula la identidad externa
   * (solo si aun no tenia una) en vez de crear una cuenta duplicada.
   */
  async linkOAuthIfMissing(usuarioId: number, proveedor: string, oauthSub: string): Promise<void> {
    const pool = getPool();
    await pool.query(
      `UPDATE usuario
        SET proveedor_oauth = ?, oauth_sub = ?
        WHERE usuario_id = ? AND proveedor_oauth IS NULL`,
      [proveedor, oauthSub, usuarioId]
    );
  }

  async getRoles(usuarioId: number): Promise<string[]> {
    const pool = getPool();
    const [rows] = await pool.query<RolRow[]>(
      `SELECT r.nombre_rol AS nombre_rol
        FROM rol r
        JOIN usuario_rol ur ON ur.rol_id = r.rol_id
        WHERE ur.usuario_id = ?`,
      [usuarioId]
    );
    return rows.map((r) => r.nombre_rol);
  }
}
