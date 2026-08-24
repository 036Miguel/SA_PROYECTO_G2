"""Repositorio de valoracion (1-5 estrellas por usuario+clase)."""

from abc import ABC, abstractmethod


class ValoracionRepository(ABC):
    @abstractmethod
    def upsert(self, usuario_id: int, clase_id: int, puntuacion: int, comentario: str) -> None: ...


class MysqlValoracionRepository(ValoracionRepository):
    def upsert(self, usuario_id: int, clase_id: int, puntuacion: int, comentario: str) -> None:
        from app.db.mysql_pool import get_connection

        conn = get_connection()
        try:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO valoracion (usuario_id_ref, clase_id_ref, puntuacion, comentario)
                VALUES (%s, %s, %s, %s)
                ON DUPLICATE KEY UPDATE puntuacion = VALUES(puntuacion), comentario = VALUES(comentario)
                """,
                (usuario_id, clase_id, puntuacion, comentario),
            )
            cursor.close()
        finally:
            conn.close()
