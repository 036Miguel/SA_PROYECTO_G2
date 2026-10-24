"""Entrypoint del Cronjob de Agregacion de Tendencias (k8s/11-cronjobs.yaml).

Mismo composition root que app/main.py, pero sin levantar el servidor
gRPC: corre una vez, calienta el cache y termina el proceso.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "pb"))

from app.cache.redis_cache import RedisCache  # noqa: E402
from app.clients.playback_client import PlaybackClient  # noqa: E402
from app.config.settings import load_settings  # noqa: E402
from app.db.mysql_pool import init_mysql_pool  # noqa: E402
from app.repositories.metrica_repository import MysqlMetricaRepository  # noqa: E402
from app.repositories.recomendacion_repository import MysqlRecomendacionRepository  # noqa: E402
from app.repositories.tendencia_repository import MysqlTendenciaRepository  # noqa: E402
from app.repositories.valoracion_repository import MysqlValoracionRepository  # noqa: E402
from app.services.analytics_service import AnalyticsService  # noqa: E402
from app.services.cache_warmup_service import CacheWarmupService  # noqa: E402


def main() -> None:
    settings = load_settings()
    init_mysql_pool(settings.db)

    analytics_service = AnalyticsService(
        metrica_repo=MysqlMetricaRepository(),
        tendencia_repo=MysqlTendenciaRepository(),
        valoracion_repo=MysqlValoracionRepository(),
        recomendacion_repo=MysqlRecomendacionRepository(),
        cache=RedisCache(settings.redis),
        redis_cfg=settings.redis,
        playback_client=PlaybackClient(settings.playback),
    )

    CacheWarmupService(analytics_service).calentar_todo()


if __name__ == "__main__":
    main()
