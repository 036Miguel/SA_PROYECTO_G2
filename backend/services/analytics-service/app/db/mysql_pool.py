"""Pool de conexiones MySQL (equivalente a mysqlConnection.ts / mysql.go)."""

import mysql.connector
import mysql.connector.pooling

from app.config.settings import DBConfig

_pool: mysql.connector.pooling.MySQLConnectionPool | None = None


def init_mysql_pool(cfg: DBConfig) -> mysql.connector.pooling.MySQLConnectionPool:
    global _pool
    if _pool is not None:
        return _pool

    _pool = mysql.connector.pooling.MySQLConnectionPool(
        pool_name="analytics_pool",
        pool_size=10,
        host=cfg.host,
        port=cfg.port,
        database=cfg.name,
        user=cfg.user,
        password=cfg.password,
        charset="utf8mb4",
        collation="utf8mb4_unicode_ci",
        autocommit=True,
    )
    print("[analytics-service] Pool de MySQL inicializado")
    return _pool


def get_connection():
    if _pool is None:
        raise RuntimeError("El pool de MySQL no ha sido inicializado. Llama a init_mysql_pool() primero.")
    return _pool.get_connection()
