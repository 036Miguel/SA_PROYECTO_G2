"""Repositorio de tendencia_tema.

Nota: la tabla se puebla hoy manualmente / por un futuro job de ETL que
analice patrones de visualizacion (no implementado todavia). Este
repositorio solo sabe LEER tendencias ya calculadas, no calcularlas.
"""

from abc import ABC, abstractmethod

from app.db.mysql_pool import get_connection
from app.domain.models import TendenciaItem


class TendenciaRepository(ABC):
    @abstractmethod
    def obtener_tendencias(self, limite: int) -> list[TendenciaItem]: ...


class MysqlTendenciaRepository(TendenciaRepository):
    def obtener_tendencias(self, limite: int) -> list[TendenciaItem]:
        conn = get_connection()
        try:
            cursor = conn.cursor(dictionary=True)
            cursor.execute(
                """
                SELECT tema_ref, periodo, score_tendencia, epoca_examenes
                FROM tendencia_tema
                ORDER BY score_tendencia DESC
                LIMIT %s
                """,
                (limite,),
            )
            rows = cursor.fetchall()
            cursor.close()
            return [
                TendenciaItem(
                    tema=row["tema_ref"],
                    periodo=row["periodo"],
                    score_tendencia=float(row["score_tendencia"]),
                    epoca_examenes=bool(row["epoca_examenes"]),
                )
                for row in rows
            ]
        finally:
            conn.close()
