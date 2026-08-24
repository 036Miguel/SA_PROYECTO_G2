"""Capa de cache con Redis (requisito obligatorio del proyecto: 'capa de
almacenamiento en cache con Redis, con politicas TTL adecuadas').

Responsabilidad UNICA (SRP): esta clase solo sabe guardar/leer JSON con
TTL en Redis. No sabe nada de ranking, tendencias, ni de MySQL — por eso
AnalyticsService puede usarla para cachear cualquier cosa sin acoplarse
a Redis directamente.
"""

import json
from typing import Any

import redis

from app.config.settings import RedisConfig


class RedisCache:
    def __init__(self, cfg: RedisConfig):
        self._client = redis.Redis(host=cfg.host, port=cfg.port, decode_responses=True)

    def get_json(self, key: str) -> Any | None:
        raw = self._client.get(key)
        if raw is None:
            return None
        return json.loads(raw)

    def set_json(self, key: str, value: Any, ttl_segundos: int) -> None:
        self._client.set(key, json.dumps(value), ex=ttl_segundos)

    def invalidate(self, key: str) -> None:
        self._client.delete(key)

    def ping(self) -> bool:
        return self._client.ping()
