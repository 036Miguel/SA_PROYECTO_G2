"""Repositorio de recomendacion_usuario — guarda un snapshot de cada
recomendacion generada (auditable: que se le recomendo a quien y cuando)."""

from abc import ABC, abstractmethod


class RecomendacionRepository(ABC):
    @abstractmethod
    def guardar(self, usuario_id: int, clase_id: int, score: float, algoritmo: str) -> None: ...


class MysqlRecomendacionRepository(RecomendacionRepository):
    def guardar(self, usuario_id: int, clase_id: int, score: float, algoritmo: str) -> None:
        from app.db.mysql_pool import get_connection

        conn = get_connection()
        try:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO recomendacion_usuario
                    (usuario_id_ref, clase_id_ref, score_recomendacion, algoritmo_usado)
                VALUES (%s, %s, %s, %s)
                """,
                (usuario_id, clase_id, score, algoritmo),
            )
            cursor.close()
        finally:
            conn.close()
