"""Repositorio de metrica_visualizacion — visualizaciones y ranking.

Usa fn_promedio_valoracion() y vw_ranking_clases (ver
sql/10_analytics_function_view.sql) para delegar el calculo del
promedio de valoracion a la base de datos, en vez de traer todas las
valoraciones y promediarlas en Python.
"""

from abc import ABC, abstractmethod
from datetime import date

from app.db.mysql_pool import get_connection
from app.domain.models import RankingItem


class MetricaRepository(ABC):
    @abstractmethod
    def incrementar_visualizacion(self, clase_id: int) -> None: ...

    @abstractmethod
    def obtener_ranking(self, limite: int) -> list[RankingItem]: ...

    @abstractmethod
    def obtener_vistas_por_semana(self, limite_semanas: int) -> list[dict]: ...

    @abstractmethod
    def obtener_tendencias_clases(self, limite: int) -> list[dict]: ...


class MysqlMetricaRepository(MetricaRepository):
    def incrementar_visualizacion(self, clase_id: int) -> None:
        hoy = date.today()
        semana = hoy.isocalendar()[1]
        anio = hoy.isocalendar()[0]

        conn = get_connection()
        try:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO metrica_visualizacion (clase_id_ref, semana, anio, total_vistas)
                VALUES (%s, %s, %s, 1)
                ON DUPLICATE KEY UPDATE total_vistas = total_vistas + 1
                """,
                (clase_id, semana, anio),
            )
            cursor.close()
        finally:
            conn.close()

    def obtener_ranking(self, limite: int) -> list[RankingItem]:
        conn = get_connection()
        try:
            cursor = conn.cursor(dictionary=True)
            cursor.execute(
                """
                SELECT clase_id_ref, vistas_totales, promedio_valoracion
                FROM vw_ranking_clases
                ORDER BY vistas_totales DESC
                LIMIT %s
                """,
                (limite,),
            )
            rows = cursor.fetchall()
            cursor.close()
            return [
                RankingItem(
                    clase_id=row["clase_id_ref"],
                    vistas_totales=int(row["vistas_totales"]),
                    promedio_valoracion=float(row["promedio_valoracion"] or 0),
                )
                for row in rows
            ]
        finally:
            conn.close()

    def obtener_vistas_por_semana(self, limite_semanas: int) -> list[dict]:
        conn = get_connection()
        try:
            cursor = conn.cursor(dictionary=True)
            cursor.execute(
                """
                SELECT anio, semana, SUM(total_vistas) AS total_vistas
                FROM metrica_visualizacion
                GROUP BY anio, semana
                ORDER BY anio DESC, semana DESC
                LIMIT %s
                """,
                (limite_semanas,),
            )
            rows = cursor.fetchall()
            cursor.close()
            return [
                {"anio": r["anio"], "semana": r["semana"], "total_vistas": int(r["total_vistas"])}
                for r in reversed(rows)
            ]
        finally:
            conn.close()

    def obtener_tendencias_clases(self, limite: int) -> list[dict]:
        hoy = date.today()
        semana_actual = hoy.isocalendar()[1]
        anio_actual = hoy.isocalendar()[0]

        conn = get_connection()
        try:
            cursor = conn.cursor(dictionary=True)
            cursor.execute(
                """
                SELECT
                    actual.clase_id_ref,
                    actual.total_vistas AS vistas_semana_actual,
                    (actual.total_vistas / totales.vistas_totales) AS score
                FROM metrica_visualizacion actual
                JOIN (
                    SELECT clase_id_ref, SUM(total_vistas) AS vistas_totales
                    FROM metrica_visualizacion
                    GROUP BY clase_id_ref
                ) totales ON totales.clase_id_ref = actual.clase_id_ref
                WHERE actual.semana = %s AND actual.anio = %s
                  AND actual.total_vistas > 0
                ORDER BY score DESC
                LIMIT %s
                """,
                (semana_actual, anio_actual, limite),
            )
            rows = cursor.fetchall()
            cursor.close()
            return [
                {
                    "clase_id_ref": r["clase_id_ref"],
                    "vistas_semana_actual": int(r["vistas_semana_actual"]),
                    "score": float(r["score"]),
                }
                for r in rows
            ]
        finally:
            conn.close()
