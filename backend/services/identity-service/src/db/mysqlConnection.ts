import { logger } from '../logging/logger';
import mysql from 'mysql2/promise';
import { env } from '../config/env';

let pool: mysql.Pool | undefined;

export function initMysqlPool(): mysql.Pool {
  if (pool) return pool;

  pool = mysql.createPool({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });

  logger.info('Pool de MySQL inicializado');
  return pool;
}

export function getPool(): mysql.Pool {
  if (!pool) {
    throw new Error(
      'El pool de MySQL no ha sido inicializado. Llama a initMysqlPool() primero.'
    );
  }
  return pool;
}
