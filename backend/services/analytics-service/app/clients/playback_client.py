"""Cliente gRPC hacia playback-service (Go).

Esta es la pieza que hace la arquitectura VERDADERAMENTE poliglota en
tiempo de ejecucion: el microservicio de Python (Analitica) llama por
gRPC al microservicio de Go (Reproduccion) para saber que clases ya vio
un usuario, y asi no recomendarle algo que ya termino.
"""

import grpc

from app.config.settings import PlaybackClientConfig
from app.pb import playback_pb2, playback_pb2_grpc


class PlaybackClient:
    def __init__(self, cfg: PlaybackClientConfig):
        channel = grpc.insecure_channel(cfg.target)
        self._stub = playback_pb2_grpc.PlaybackServiceStub(channel)

    def obtener_clases_vistas(self, usuario_id: int) -> set[int]:
        """Devuelve el conjunto de clase_id que el usuario ya tiene en su
        historial reciente. Si playback-service no responde, se
        degrada de forma segura devolviendo un set vacio (mejor
        recomendar algo repetido que romper todo el flujo)."""
        try:
            response = self._stub.GetHistorialReciente(
                playback_pb2.GetHistorialRecienteRequest(usuario_id=usuario_id, limite=50),
                timeout=3,
            )
            return {int(item.clase_id) for item in response.items}
        except grpc.RpcError as err:
            print(f"[analytics-service] playback-service no disponible: {err}")
            return set()
