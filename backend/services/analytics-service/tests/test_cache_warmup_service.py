"""Pruebas de CacheWarmupService: verifica que llama a los 4 metodos de
AnalyticsService con los mismos limites por defecto que usa el api-gateway,
y que reporta correctamente que par (clave, estaba_en_cache) devuelve cada uno.
AnalyticsService se reemplaza por un doble (duck-typed) sin tocar MySQL/Redis."""

from app.services.cache_warmup_service import (
    LIMITE_RANKING_DEFECTO,
    LIMITE_SEMANAS_DEFECTO,
    LIMITE_TENDENCIAS_CLASES_DEFECTO,
    LIMITE_TENDENCIAS_DEFECTO,
    CacheWarmupService,
)


class FakeAnalyticsService:
    def __init__(self):
        self.limites_pedidos: dict[str, int] = {}

    def obtener_ranking(self, limite: int):
        self.limites_pedidos["ranking"] = limite
        return [], False

    def obtener_tendencias(self, limite: int):
        self.limites_pedidos["tendencias"] = limite
        return [], True

    def obtener_vistas_por_semana(self, limite_semanas: int):
        self.limites_pedidos["vistas_por_semana"] = limite_semanas
        return [], False

    def obtener_tendencias_clases(self, limite: int):
        self.limites_pedidos["tendencias_clases"] = limite
        return [], True


def test_calienta_las_cuatro_claves_con_los_mismos_limites_del_gateway():
    fake = FakeAnalyticsService()
    service = CacheWarmupService(fake)  # type: ignore[arg-type]

    service.calentar_todo()

    assert fake.limites_pedidos == {
        "ranking": LIMITE_RANKING_DEFECTO,
        "tendencias": LIMITE_TENDENCIAS_DEFECTO,
        "vistas_por_semana": LIMITE_SEMANAS_DEFECTO,
        "tendencias_clases": LIMITE_TENDENCIAS_CLASES_DEFECTO,
    }


def test_devuelve_el_estado_de_cache_de_cada_clave():
    fake = FakeAnalyticsService()
    service = CacheWarmupService(fake)  # type: ignore[arg-type]

    resultado = service.calentar_todo()

    assert resultado == {
        "ranking": False,
        "tendencias": True,
        "vistas_por_semana": False,
        "tendencias_clases": True,
    }
