"""Modelos de dominio puros — equivalente a domain/models.go en Go."""

from dataclasses import dataclass


@dataclass(frozen=True)
class RankingItem:
    clase_id: int
    vistas_totales: int
    promedio_valoracion: float


@dataclass(frozen=True)
class TendenciaItem:
    tema: str
    periodo: str
    score_tendencia: float
    epoca_examenes: bool


@dataclass(frozen=True)
class RecomendacionItem:
    clase_id: int
    score: float
