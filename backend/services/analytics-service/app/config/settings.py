"""Carga centralizada de configuracion (equivalente a config/env.ts en los
otros microservicios): un unico lugar que lee variables de entorno."""

import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


def _require(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"Falta la variable de entorno obligatoria: {name}")
    return value


@dataclass(frozen=True)
class DBConfig:
    host: str
    port: int
    name: str
    user: str
    password: str


@dataclass(frozen=True)
class RedisConfig:
    host: str
    port: int
    ttl_ranking_segundos: int
    ttl_tendencias_segundos: int


@dataclass(frozen=True)
class PlaybackClientConfig:
    target: str  # host:puerto del microservicio de Reproduccion (Go)


@dataclass(frozen=True)
class IdentityClientConfig:
    target: str  # host:puerto del microservicio de Identidad (TypeScript)


@dataclass(frozen=True)
class Settings:
    grpc_port: str
    db: DBConfig
    redis: RedisConfig
    playback: PlaybackClientConfig
    identity: IdentityClientConfig
    frontend_base_url: str


def load_settings() -> Settings:
    return Settings(
        grpc_port=os.getenv("GRPC_PORT", "50053"),
        db=DBConfig(
            host=_require("DB_HOST"),
            port=int(os.getenv("DB_PORT", "3306")),
            name=_require("DB_NAME"),
            user=_require("DB_USER"),
            password=_require("DB_PASSWORD"),
        ),
        redis=RedisConfig(
            host=os.getenv("REDIS_HOST", "redis"),
            port=int(os.getenv("REDIS_PORT", "6379")),
            ttl_ranking_segundos=int(os.getenv("CACHE_TTL_RANKING", "300")),
            ttl_tendencias_segundos=int(os.getenv("CACHE_TTL_TENDENCIAS", "600")),
        ),
        playback=PlaybackClientConfig(
            target=os.getenv("PLAYBACK_SERVICE_URL", "playback-service:50052"),
        ),
        identity=IdentityClientConfig(
            target=os.getenv("IDENTITY_SERVICE_URL", "identity-service:50051"),
        ),
        frontend_base_url=os.getenv("FRONTEND_BASE_URL", "http://localhost:5173"),
    )
