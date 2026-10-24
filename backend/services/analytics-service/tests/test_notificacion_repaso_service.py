"""Pruebas de NotificacionRepasoService: verifica que arma el mensaje con
las clases del ranking global y lo manda via IdentityClient.enviar_aviso_sistema,
y que no llama a nada si el ranking viene vacio. AnalyticsService e
IdentityClient se reemplazan por dobles (duck-typed)."""

from app.domain.models import RankingItem
from app.services.notificacion_repaso_service import (
    ASUNTO_REPASO,
    NotificacionRepasoService,
)


class FakeAnalyticsService:
    def __init__(self, ranking: list[RankingItem]):
        self._ranking = ranking

    def obtener_ranking(self, limite: int):
        return self._ranking[:limite], False


class FakeIdentityClient:
    def __init__(self, enviados: int = 10):
        self._enviados = enviados
        self.llamadas: list[tuple[str, str]] = []

    def enviar_aviso_sistema(self, asunto: str, mensaje: str) -> int:
        self.llamadas.append((asunto, mensaje))
        return self._enviados


def test_envia_un_aviso_con_los_ids_del_ranking_global():
    ranking = [
        RankingItem(clase_id=10, vistas_totales=100, promedio_valoracion=4.5),
        RankingItem(clase_id=20, vistas_totales=80, promedio_valoracion=4.0),
    ]
    identity = FakeIdentityClient(enviados=37)
    service = NotificacionRepasoService(
        FakeAnalyticsService(ranking),  # type: ignore[arg-type]
        identity,  # type: ignore[arg-type]
        frontend_base_url="https://yousac.example",
    )

    enviados = service.enviar_notificacion_repaso()

    assert enviados == 37
    assert len(identity.llamadas) == 1
    asunto, mensaje = identity.llamadas[0]
    assert asunto == ASUNTO_REPASO
    assert "https://yousac.example/clase/10" in mensaje
    assert "https://yousac.example/clase/20" in mensaje


def test_no_envia_nada_si_el_ranking_esta_vacio():
    identity = FakeIdentityClient()
    service = NotificacionRepasoService(
        FakeAnalyticsService([]),  # type: ignore[arg-type]
        identity,  # type: ignore[arg-type]
        frontend_base_url="https://yousac.example",
    )

    enviados = service.enviar_notificacion_repaso()

    assert enviados == 0
    assert identity.llamadas == []
