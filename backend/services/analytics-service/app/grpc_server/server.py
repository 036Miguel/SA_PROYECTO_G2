"""Implementa AnalyticsServiceServicer (generado por protoc)."""

from app.pb import analytics_pb2, analytics_pb2_grpc
from app.services.analytics_service import AnalyticsService


class AnalyticsServicer(analytics_pb2_grpc.AnalyticsServiceServicer):
    def __init__(self, service: AnalyticsService):
        self._service = service

    def RegisterVisualizacion(self, request, context):
        try:
            self._service.registrar_visualizacion(request.clase_id)
            return analytics_pb2.Ack(success=True, message="Visualizacion registrada.")
        except Exception as err:  # noqa: BLE001
            return analytics_pb2.Ack(success=False, message=str(err))

    def GetRankingClases(self, request, context):
        limite = request.limite or 10
        items, from_cache = self._service.obtener_ranking(limite)
        return analytics_pb2.GetRankingResponse(
            items=[
                analytics_pb2.RankingItem(
                    clase_id=i.clase_id,
                    vistas_totales=i.vistas_totales,
                    promedio_valoracion=i.promedio_valoracion,
                )
                for i in items
            ],
            from_cache=from_cache,
        )

    def GetTendencias(self, request, context):
        limite = request.limite or 10
        items, from_cache = self._service.obtener_tendencias(limite)
        return analytics_pb2.GetTendenciasResponse(
            items=[
                analytics_pb2.TendenciaItem(
                    tema=i.tema,
                    periodo=i.periodo,
                    score_tendencia=i.score_tendencia,
                    epoca_examenes=i.epoca_examenes,
                )
                for i in items
            ],
            from_cache=from_cache,
        )

    def GetRecomendaciones(self, request, context):
        limite = request.limite or 5
        items = self._service.obtener_recomendaciones(request.usuario_id, limite)
        return analytics_pb2.GetRecomendacionesResponse(
            items=[analytics_pb2.RecomendacionItem(clase_id=i.clase_id, score=i.score) for i in items]
        )

    def RegisterValoracion(self, request, context):
        try:
            self._service.registrar_valoracion(
                request.usuario_id, request.clase_id, request.puntuacion, request.comentario
            )
            return analytics_pb2.Ack(success=True, message="Valoracion registrada.")
        except ValueError as err:
            return analytics_pb2.Ack(success=False, message=str(err))
        except Exception as err:  # noqa: BLE001
            return analytics_pb2.Ack(success=False, message=str(err))

    def GetVistasPorSemana(self, request, context):
        limite = request.limite_semanas or 8
        items, from_cache = self._service.obtener_vistas_por_semana(limite)
        return analytics_pb2.GetVistasPorSemanaResponse(
            items=[
                analytics_pb2.SemanaVistas(semana=i["semana"], anio=i["anio"], total_vistas=i["total_vistas"])
                for i in items
            ]
        )

    def GetTendenciasClases(self, request, context):
        limite = request.limite or 5
        items, from_cache = self._service.obtener_tendencias_clases(limite)
        return analytics_pb2.GetTendenciasClasesResponse(
            items=[
                analytics_pb2.TendenciaClaseItem(
                    clase_id=i["clase_id_ref"],
                    score=i["score"],
                    vistas_semana_actual=i["vistas_semana_actual"],
                )
                for i in items
            ]
        )
