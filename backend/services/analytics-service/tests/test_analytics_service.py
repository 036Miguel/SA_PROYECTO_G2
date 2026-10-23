"""Pruebas de la logica de negocio mas importante de analytics-service:
patron cache-aside (hit/miss + TTL), invalidacion de cache, calculo de
score de recomendaciones (excluyendo clases ya vistas) y validacion de
valoraciones (1-5 estrellas). Todas las dependencias de AnalyticsService
son abstracciones (repos ABC, cache/playback_client duck-typed), asi que
se reemplazan por dobles de prueba sin tocar MySQL/Redis/gRPC reales."""

import pytest

from app.config.settings import RedisConfig
from app.domain.models import RankingItem, RecomendacionItem, TendenciaItem
from app.repositories.metrica_repository import MetricaRepository
from app.repositories.recomendacion_repository import RecomendacionRepository
from app.repositories.tendencia_repository import TendenciaRepository
from app.repositories.valoracion_repository import ValoracionRepository
from app.services.analytics_service import (
    RANKING_CACHE_KEY,
    TENDENCIAS_CACHE_KEY,
    TENDENCIAS_CLASES_CACHE_KEY,
    VISTAS_SEMANA_CACHE_KEY,
    AnalyticsService,
)


class FakeMetricaRepository(MetricaRepository):
    def __init__(self, ranking=None, vistas_semana=None, tendencias_clases=None):
        self.incrementos: list[int] = []
        self.ranking = ranking or []
        self.vistas_semana = vistas_semana or []
        self.tendencias_clases = tendencias_clases or []
        self.llamadas_ranking = 0
        self.limites_pedidos: list[int] = []

    def incrementar_visualizacion(self, clase_id: int) -> None:
        self.incrementos.append(clase_id)

    def obtener_ranking(self, limite: int):
        self.llamadas_ranking += 1
        self.limites_pedidos.append(limite)
        return self.ranking[:limite]

    def obtener_vistas_por_semana(self, limite_semanas: int):
        return self.vistas_semana

    def obtener_tendencias_clases(self, limite: int):
        return self.tendencias_clases


class FakeTendenciaRepository(TendenciaRepository):
    def __init__(self, items=None):
        self.items = items or []
        self.llamadas = 0

    def obtener_tendencias(self, limite: int):
        self.llamadas += 1
        return self.items[:limite]


class FakeValoracionRepository(ValoracionRepository):
    def __init__(self):
        self.upserts: list[tuple[int, int, int, str]] = []

    def upsert(self, usuario_id: int, clase_id: int, puntuacion: int, comentario: str) -> None:
        self.upserts.append((usuario_id, clase_id, puntuacion, comentario))


class FakeRecomendacionRepository(RecomendacionRepository):
    def __init__(self):
        self.guardados: list[tuple[int, int, float, str]] = []

    def guardar(self, usuario_id: int, clase_id: int, score: float, algoritmo: str) -> None:
        self.guardados.append((usuario_id, clase_id, score, algoritmo))


class FakeCache:
    def __init__(self):
        self.store: dict = {}
        self.invalidados: list[str] = []
        self.set_calls: list[tuple[str, object, int]] = []

    def get_json(self, key: str):
        return self.store.get(key)

    def set_json(self, key: str, value, ttl_segundos: int) -> None:
        self.store[key] = value
        self.set_calls.append((key, value, ttl_segundos))

    def invalidate(self, key: str) -> None:
        self.invalidados.append(key)
        self.store.pop(key, None)


class FakePlaybackClient:
    def __init__(self, vistas: set[int] | None = None):
        self.vistas = vistas or set()

    def obtener_clases_vistas(self, usuario_id: int) -> set[int]:
        return self.vistas


REDIS_CFG = RedisConfig(host="x", port=0, ttl_ranking_segundos=300, ttl_tendencias_segundos=600)


def crear_service(
    metrica_repo=None,
    tendencia_repo=None,
    valoracion_repo=None,
    recomendacion_repo=None,
    cache=None,
    playback_client=None,
):
    return AnalyticsService(
        metrica_repo=metrica_repo or FakeMetricaRepository(),
        tendencia_repo=tendencia_repo or FakeTendenciaRepository(),
        valoracion_repo=valoracion_repo or FakeValoracionRepository(),
        recomendacion_repo=recomendacion_repo or FakeRecomendacionRepository(),
        cache=cache or FakeCache(),
        redis_cfg=REDIS_CFG,
        playback_client=playback_client or FakePlaybackClient(),
    )


class TestRegistrarValoracion:
    def test_rechaza_puntuacion_cero(self):
        service = crear_service()
        with pytest.raises(ValueError, match="entre 1 y 5"):
            service.registrar_valoracion(1, 10, 0, "")

    def test_rechaza_puntuacion_mayor_a_cinco(self):
        service = crear_service()
        with pytest.raises(ValueError, match="entre 1 y 5"):
            service.registrar_valoracion(1, 10, 6, "")

    def test_rechaza_puntuacion_negativa(self):
        service = crear_service()
        with pytest.raises(ValueError):
            service.registrar_valoracion(1, 10, -1, "")

    @pytest.mark.parametrize("puntuacion", [1, 5])
    def test_acepta_los_limites_del_rango(self, puntuacion):
        valoracion_repo = FakeValoracionRepository()
        cache = FakeCache()
        service = crear_service(valoracion_repo=valoracion_repo, cache=cache)

        service.registrar_valoracion(1, 10, puntuacion, "buena clase")

        assert valoracion_repo.upserts == [(1, 10, puntuacion, "buena clase")]
        assert RANKING_CACHE_KEY in cache.invalidados

    def test_no_persiste_nada_si_la_puntuacion_es_invalida(self):
        valoracion_repo = FakeValoracionRepository()
        service = crear_service(valoracion_repo=valoracion_repo)

        with pytest.raises(ValueError):
            service.registrar_valoracion(1, 10, 99, "")

        assert valoracion_repo.upserts == []


class TestRegistrarVisualizacion:
    def test_incrementa_la_metrica_e_invalida_los_3_caches_dependientes(self):
        metrica_repo = FakeMetricaRepository()
        cache = FakeCache()
        service = crear_service(metrica_repo=metrica_repo, cache=cache)

        service.registrar_visualizacion(clase_id=99)

        assert metrica_repo.incrementos == [99]
        assert cache.invalidados == [RANKING_CACHE_KEY, VISTAS_SEMANA_CACHE_KEY, TENDENCIAS_CLASES_CACHE_KEY]


class TestObtenerRanking:
    def test_cache_hit_no_consulta_el_repositorio(self):
        metrica_repo = FakeMetricaRepository()
        cache = FakeCache()
        cache.store["analytics:ranking_clases:10"] = [{"clase_id": 1, "vistas_totales": 50, "promedio_valoracion": 4.5}]
        service = crear_service(metrica_repo=metrica_repo, cache=cache)

        items, hit = service.obtener_ranking(10)

        assert hit is True
        assert items == [RankingItem(clase_id=1, vistas_totales=50, promedio_valoracion=4.5)]
        assert metrica_repo.llamadas_ranking == 0

    def test_cache_miss_consulta_el_repositorio_y_guarda_con_el_ttl_correcto(self):
        esperado = [RankingItem(clase_id=2, vistas_totales=30, promedio_valoracion=3.8)]
        metrica_repo = FakeMetricaRepository(ranking=esperado)
        cache = FakeCache()
        service = crear_service(metrica_repo=metrica_repo, cache=cache)

        items, hit = service.obtener_ranking(10)

        assert hit is False
        assert items == esperado
        assert metrica_repo.llamadas_ranking == 1
        assert cache.set_calls == [("analytics:ranking_clases:10", [{"clase_id": 2, "vistas_totales": 30, "promedio_valoracion": 3.8}], 300)]


class TestObtenerTendencias:
    def test_cache_miss_usa_el_ttl_de_tendencias_no_el_de_ranking(self):
        esperado = [TendenciaItem(tema="Grafos", periodo="2024-2", score_tendencia=9.1, epoca_examenes=True)]
        tendencia_repo = FakeTendenciaRepository(items=esperado)
        cache = FakeCache()
        service = crear_service(tendencia_repo=tendencia_repo, cache=cache)

        items, hit = service.obtener_tendencias(5)

        assert hit is False
        assert items == esperado
        assert cache.set_calls[0][2] == 600  # ttl_tendencias_segundos, no ttl_ranking_segundos

    def test_cache_hit_no_llama_al_repositorio(self):
        tendencia_repo = FakeTendenciaRepository(items=[TendenciaItem("X", "2024-1", 1.0, False)])
        cache = FakeCache()
        cache.store["analytics:tendencias:5"] = [
            {"tema": "Cache", "periodo": "2024-1", "score_tendencia": 7.0, "epoca_examenes": False}
        ]
        service = crear_service(tendencia_repo=tendencia_repo, cache=cache)

        items, hit = service.obtener_tendencias(5)

        assert hit is True
        assert items[0].tema == "Cache"
        assert tendencia_repo.llamadas == 0


class TestObtenerRecomendaciones:
    def test_excluye_clases_ya_vistas_y_combina_popularidad_con_valoracion(self):
        ranking = [
            RankingItem(clase_id=1, vistas_totales=100, promedio_valoracion=4.5),
            RankingItem(clase_id=2, vistas_totales=80, promedio_valoracion=4.0),  # ya vista
            RankingItem(clase_id=3, vistas_totales=60, promedio_valoracion=3.5),
            RankingItem(clase_id=4, vistas_totales=40, promedio_valoracion=3.0),
        ]
        metrica_repo = FakeMetricaRepository(ranking=ranking)
        recomendacion_repo = FakeRecomendacionRepository()
        playback_client = FakePlaybackClient(vistas={2})
        service = crear_service(
            metrica_repo=metrica_repo, recomendacion_repo=recomendacion_repo, playback_client=playback_client
        )

        recomendaciones = service.obtener_recomendaciones(usuario_id=7, limite=2)

        # clase 1: vistas 100/100=1.0 * 0.6 + valoracion 4.5/5=0.9 * 0.4 -> 96.0
        # clase 3: vistas 60/100=0.6  * 0.6 + valoracion 3.5/5=0.7 * 0.4 -> 64.0
        assert recomendaciones == [
            RecomendacionItem(clase_id=1, score=96.0),
            RecomendacionItem(clase_id=3, score=64.0),
        ]
        assert recomendacion_repo.guardados == [
            (7, 1, 96.0, "popularidad_valoracion_v2"),
            (7, 3, 64.0, "popularidad_valoracion_v2"),
        ]

    def test_una_clase_muy_vista_pero_mal_calificada_puede_perder_contra_una_mejor_valorada(self):
        ranking = [
            RankingItem(clase_id=1, vistas_totales=100, promedio_valoracion=1.0),  # muy vista, mal calificada
            RankingItem(clase_id=2, vistas_totales=60, promedio_valoracion=5.0),  # menos vista, calificacion perfecta
        ]
        metrica_repo = FakeMetricaRepository(ranking=ranking)
        service = crear_service(metrica_repo=metrica_repo)

        recomendaciones = service.obtener_recomendaciones(usuario_id=1, limite=2)

        # clase 1: 1.0*0.6 + 0.2*0.4 = 0.68 -> 68.0
        # clase 2: 0.6*0.6 + 1.0*0.4 = 0.76 -> 76.0 (gana pese a tener menos vistas)
        assert recomendaciones == [
            RecomendacionItem(clase_id=2, score=76.0),
            RecomendacionItem(clase_id=1, score=68.0),
        ]

    def test_pide_al_ranking_un_grupo_mas_grande_para_poder_reordenar_por_valoracion(self):
        metrica_repo = FakeMetricaRepository(ranking=[RankingItem(i, i, 0) for i in range(1, 30)])
        playback_client = FakePlaybackClient(vistas={1, 2, 3})
        service = crear_service(metrica_repo=metrica_repo, playback_client=playback_client)

        service.obtener_recomendaciones(usuario_id=1, limite=5)

        # (limite(5) * POOL_MULTIPLICADOR(5)) + len(vistas)(3) = 28.
        assert metrica_repo.limites_pedidos == [28]

    def test_no_recomienda_nada_si_todo_el_ranking_ya_fue_visto(self):
        ranking = [RankingItem(1, 10, 0), RankingItem(2, 5, 0)]
        metrica_repo = FakeMetricaRepository(ranking=ranking)
        recomendacion_repo = FakeRecomendacionRepository()
        playback_client = FakePlaybackClient(vistas={1, 2})
        service = crear_service(
            metrica_repo=metrica_repo, recomendacion_repo=recomendacion_repo, playback_client=playback_client
        )

        recomendaciones = service.obtener_recomendaciones(usuario_id=1, limite=5)

        assert recomendaciones == []
        assert recomendacion_repo.guardados == []
