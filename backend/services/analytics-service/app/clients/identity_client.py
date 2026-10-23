"""Cliente gRPC hacia identity-service (TypeScript).

Analogo a playback_client.py: el Cronjob de Notificacion de Repaso, que
corre dentro de analytics-service, necesita disparar el envio de
correos — pero el envio de correo (SMTP, plantillas, preferencias de
usuario) es responsabilidad exclusiva de identity-service.
"""

import grpc

from app.config.settings import IdentityClientConfig
from app.pb import identity_pb2, identity_pb2_grpc


class IdentityClient:
    def __init__(self, cfg: IdentityClientConfig):
        channel = grpc.insecure_channel(cfg.target)
        self._stub = identity_pb2_grpc.IdentityServiceStub(channel)

    def enviar_aviso_sistema(self, asunto: str, mensaje: str) -> int:
        """Reutiliza el mismo RPC que usa el Gateway para el aviso general
        del Admin. Devuelve cuantos correos se enviaron."""
        response = self._stub.EnviarAvisoSistema(
            identity_pb2.EnviarAvisoSistemaRequest(asunto=asunto, mensaje=mensaje),
            timeout=10,
        )
        return int(response.enviados)
