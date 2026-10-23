"""NotificacionRepasoService: arma y dispara el aviso de repaso.

Es un digest simple (no personalizado por estudiante ni por curso):
toma el top N del ranking global por popularidad+valoracion, que ya
calcula AnalyticsService/obtener_ranking, y lo manda como un aviso del
sistema reutilizando el RPC EnviarAvisoSistema que ya existe (el mismo
que usa el Admin para avisos generales) — sin agregar ningun RPC nuevo.
"""

from app.clients.identity_client import IdentityClient
from app.services.analytics_service import AnalyticsService

LIMITE_CLASES_REPASO = 5
ASUNTO_REPASO = "Repasa antes de tu proximo examen"


def _construir_mensaje(clase_ids: list[int], frontend_base_url: str) -> str:
    enlaces = "".join(
        f'<li><a href="{frontend_base_url}/clase/{clase_id}">Clase #{clase_id}</a></li>'
        for clase_id in clase_ids
    )
    return (
        "Estas son algunas de las clases mejor valoradas del catalogo. "
        f"Te pueden servir para repasar antes de tu proximo examen:<ul>{enlaces}</ul>"
    )


class NotificacionRepasoService:
    def __init__(
        self,
        analytics_service: AnalyticsService,
        identity_client: IdentityClient,
        frontend_base_url: str,
    ):
        self._analytics_service = analytics_service
        self._identity_client = identity_client
        self._frontend_base_url = frontend_base_url

    def enviar_notificacion_repaso(self) -> int:
        ranking, _ = self._analytics_service.obtener_ranking(LIMITE_CLASES_REPASO)
        if not ranking:
            print("[analytics-service] Notificacion de repaso: sin clases en el ranking, no se envia nada.")
            return 0

        clase_ids = [item.clase_id for item in ranking]
        mensaje = _construir_mensaje(clase_ids, self._frontend_base_url)

        enviados = self._identity_client.enviar_aviso_sistema(ASUNTO_REPASO, mensaje)
        print(f"[analytics-service] Notificacion de repaso: {enviados} correo(s) enviado(s).")
        return enviados
