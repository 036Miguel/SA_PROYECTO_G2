"""Punto de entrada. Igual patron de composition root que
identity-service/src/server.ts y playback-service/cmd/server/main.go:
instancia las dependencias concretas y las inyecta hacia las capas de
negocio, que solo conocen abstracciones."""

import sys
from concurrent import futures
from pathlib import Path

# Los archivos generados por protoc (app/pb/*_pb2*.py) se importan entre
# si con imports absolutos ("import analytics_pb2"), no relativos. Por
# eso se agrega app/pb al sys.path ANTES de importar cualquier modulo
# que dependa de ellos (ver app/pb/*.py).
sys.path.insert(0, str(Path(__file__).resolve().parent / "pb"))

import grpc  # noqa: E402

from app.cache.redis_cache import RedisCache  # noqa: E402
from app.clients.playback_client import PlaybackClient  # noqa: E402
from app.config.settings import load_settings  # noqa: E402
from app.db.mysql_pool import init_mysql_pool  # noqa: E402
from app.grpc_server.server import AnalyticsServicer  # noqa: E402
from app.pb import analytics_pb2_grpc  # noqa: E402
from app.repositories.metrica_repository import MysqlMetricaRepository  # noqa: E402
from app.repositories.recomendacion_repository import MysqlRecomendacionRepository  # noqa: E402
from app.repositories.tendencia_repository import MysqlTendenciaRepository  # noqa: E402
from app.repositories.valoracion_repository import MysqlValoracionRepository  # noqa: E402
from app.services.analytics_service import AnalyticsService  # noqa: E402


def main() -> None:
    settings = load_settings()

    init_mysql_pool(settings.db)
    print("[analytics-service] Pool de MySQL inicializado")

    cache = RedisCache(settings.redis)
    playback_client = PlaybackClient(settings.playback)

    service = AnalyticsService(
        metrica_repo=MysqlMetricaRepository(),
        tendencia_repo=MysqlTendenciaRepository(),
        valoracion_repo=MysqlValoracionRepository(),
        recomendacion_repo=MysqlRecomendacionRepository(),
        cache=cache,
        redis_cfg=settings.redis,
        playback_client=playback_client,
    )

    server = grpc.server(futures.ThreadPoolExecutor(max_workers=10))
    analytics_pb2_grpc.add_AnalyticsServiceServicer_to_server(AnalyticsServicer(service), server)

    address = f"0.0.0.0:{settings.grpc_port}"
    server.add_insecure_port(address)
    server.start()
    print(f"[analytics-service] Servidor gRPC escuchando en {address}")
    server.wait_for_termination()


if __name__ == "__main__":
    main()
