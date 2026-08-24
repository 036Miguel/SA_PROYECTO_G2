"""AnalyticsService: orquesta cache + repositorios + cliente de
playback-service. Depende de ABSTRACCIONES (los repositorios son ABC),
nunca de mysql.connector directamente."""

from dataclasses import asdict

from app.cache.redis_cache import RedisCache
from app.clients.playback_client import PlaybackClient
from app.config.settings import RedisConfig
from app.domain.models import RankingItem, RecomendacionItem, TendenciaItem
from app.repositories.metrica_repository import MetricaRepository
from app.repositories.recomendacion_repository import RecomendacionRepository
from app.repositories.tendencia_repository import TendenciaRepository
from app.repositories.valoracion_repository import ValoracionRepository

RANKING_CACHE_KEY = "analytics:ranking_clases"
TENDENCIAS_CACHE_KEY = "analytics:tendencias"
VISTAS_SEMANA_CACHE_KEY = "analytics:vistas_por_semana"
TENDENCIAS_CLASES_CACHE_KEY = "analytics:tendencias_clases"


class AnalyticsService:
    def __init__(
        self,
        metrica_repo: MetricaRepository,
        tendencia_repo: TendenciaRepository,
        valoracion_repo: ValoracionRepository,
        recomendacion_repo: RecomendacionRepository,
        cache: RedisCache,
        redis_cfg: RedisConfig,
        playback_client: PlaybackClient,
    ):
        self._metrica_repo = metrica_repo
        self._tendencia_repo = tendencia_repo
        self._valoracion_repo = valoracion_repo
        self._recomendacion_repo = recomendacion_repo
        self._cache = cache
        self._redis_cfg = redis_cfg
        self._playback_client = playback_client

    def registrar_visualizacion(self, clase_id: int) -> None:
        self._metrica_repo.incrementar_visualizacion(clase_id)
        self._cache.invalidate(RANKING_CACHE_KEY)
        self._cache.invalidate(VISTAS_SEMANA_CACHE_KEY)
        self._cache.invalidate(TENDENCIAS_CLASES_CACHE_KEY)

    def obtener_ranking(self, limite: int) -> tuple[list[RankingItem], bool]:
        cache_key = f"{RANKING_CACHE_KEY}:{limite}"
        cached = self._cache.get_json(cache_key)
        if cached is not None:
            return [RankingItem(**item) for item in cached], True

        items = self._metrica_repo.obtener_ranking(limite)
        self._cache.set_json(cache_key, [asdict(i) for i in items], self._redis_cfg.ttl_ranking_segundos)
        return items, False

    def obtener_tendencias(self, limite: int) -> tuple[list[TendenciaItem], bool]:
        cache_key = f"{TENDENCIAS_CACHE_KEY}:{limite}"
        cached = self._cache.get_json(cache_key)
        if cached is not None:
            return [TendenciaItem(**item) for item in cached], True

        items = self._tendencia_repo.obtener_tendencias(limite)
        self._cache.set_json(cache_key, [asdict(i) for i in items], self._redis_cfg.ttl_tendencias_segundos)
        return items, False

    def obtener_recomendaciones(self, usuario_id: int, limite: int) -> list[RecomendacionItem]:
        vistas = self._playback_client.obtener_clases_vistas(usuario_id)

        ranking = self._metrica_repo.obtener_ranking(limite=limite + len(vistas))
        candidatos = [item for item in ranking if item.clase_id not in vistas][:limite]

        max_vistas = max((c.vistas_totales for c in candidatos), default=1) or 1
        recomendaciones = [
            RecomendacionItem(clase_id=c.clase_id, score=round((c.vistas_totales / max_vistas) * 100, 2))
            for c in candidatos
        ]

        for rec in recomendaciones:
            self._recomendacion_repo.guardar(usuario_id, rec.clase_id, rec.score)

        return recomendaciones

    def registrar_valoracion(self, usuario_id: int, clase_id: int, puntuacion: int, comentario: str) -> None:
        if not 1 <= puntuacion <= 5:
            raise ValueError("La puntuacion debe estar entre 1 y 5.")
        self._valoracion_repo.upsert(usuario_id, clase_id, puntuacion, comentario)
        self._cache.invalidate(RANKING_CACHE_KEY)

    def obtener_vistas_por_semana(self, limite_semanas: int) -> tuple[list[dict], bool]:
        cache_key = f"{VISTAS_SEMANA_CACHE_KEY}:{limite_semanas}"
        cached = self._cache.get_json(cache_key)
        if cached is not None:
            return cached, True

        items = self._metrica_repo.obtener_vistas_por_semana(limite_semanas)
        self._cache.set_json(cache_key, items, self._redis_cfg.ttl_ranking_segundos)
        return items, False

    def obtener_tendencias_clases(self, limite: int) -> tuple[list[dict], bool]:
        cache_key = f"{TENDENCIAS_CLASES_CACHE_KEY}:{limite}"
        cached = self._cache.get_json(cache_key)
        if cached is not None:
            return cached, True

        items = self._metrica_repo.obtener_tendencias_clases(limite)
        self._cache.set_json(cache_key, items, self._redis_cfg.ttl_tendencias_segundos)
        return items, False
