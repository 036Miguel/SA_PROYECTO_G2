"""CacheWarmupService: dispara los mismos calculos que ya hace
AnalyticsService bajo demanda (cache-aside), pero de forma proactiva.

Antes, el primer usuario que pedia /ranking, /tendencias, etc. despues
de que el TTL expirara pagaba el costo de recalcular contra MySQL. Este
servicio existe para que el Cronjob de Agregacion de Tendencias corra
ese calculo de antemano y el cache ya este caliente cuando lleguen los
usuarios reales. No duplica logica: reutiliza los mismos metodos de
AnalyticsService, que ya escriben el resultado en Redis con su TTL.
"""

from app.services.analytics_service import AnalyticsService

# Mismos valores por defecto que usa el api-gateway al llamar cada ruta
# (ver backend/api-gateway/src/routes/analyticsRoutes.ts) — calentar con
# otro limite no ayudaria, porque la clave de cache incluye el limite.
LIMITE_RANKING_DEFECTO = 10
LIMITE_TENDENCIAS_DEFECTO = 10
LIMITE_SEMANAS_DEFECTO = 8
LIMITE_TENDENCIAS_CLASES_DEFECTO = 5


class CacheWarmupService:
    def __init__(self, analytics_service: AnalyticsService):
        self._analytics_service = analytics_service

    def calentar_todo(self) -> dict[str, bool]:
        """Devuelve, por cada clave calentada, si ya estaba en cache
        (True = no hizo falta recalcular) o se recalculo (False)."""
        _, ranking_cacheado = self._analytics_service.obtener_ranking(LIMITE_RANKING_DEFECTO)
        _, tendencias_cacheadas = self._analytics_service.obtener_tendencias(LIMITE_TENDENCIAS_DEFECTO)
        _, vistas_semana_cacheadas = self._analytics_service.obtener_vistas_por_semana(LIMITE_SEMANAS_DEFECTO)
        _, tendencias_clases_cacheadas = self._analytics_service.obtener_tendencias_clases(
            LIMITE_TENDENCIAS_CLASES_DEFECTO
        )

        resultado = {
            "ranking": ranking_cacheado,
            "tendencias": tendencias_cacheadas,
            "vistas_por_semana": vistas_semana_cacheadas,
            "tendencias_clases": tendencias_clases_cacheadas,
        }
        for clave, ya_estaba in resultado.items():
            estado = "ya estaba en cache" if ya_estaba else "recalculado"
            print(f"[analytics-service] Cache warmup — {clave}: {estado}")
        return resultado
