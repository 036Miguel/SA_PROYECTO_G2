from google.protobuf.internal import containers as _containers
from google.protobuf import descriptor as _descriptor
from google.protobuf import message as _message
from collections.abc import Iterable as _Iterable, Mapping as _Mapping
from typing import ClassVar as _ClassVar, Optional as _Optional, Union as _Union

DESCRIPTOR: _descriptor.FileDescriptor

class Ack(_message.Message):
    __slots__ = ("success", "message")
    SUCCESS_FIELD_NUMBER: _ClassVar[int]
    MESSAGE_FIELD_NUMBER: _ClassVar[int]
    success: bool
    message: str
    def __init__(self, success: _Optional[bool] = ..., message: _Optional[str] = ...) -> None: ...

class RegisterVisualizacionRequest(_message.Message):
    __slots__ = ("clase_id",)
    CLASE_ID_FIELD_NUMBER: _ClassVar[int]
    clase_id: int
    def __init__(self, clase_id: _Optional[int] = ...) -> None: ...

class GetRankingRequest(_message.Message):
    __slots__ = ("limite",)
    LIMITE_FIELD_NUMBER: _ClassVar[int]
    limite: int
    def __init__(self, limite: _Optional[int] = ...) -> None: ...

class RankingItem(_message.Message):
    __slots__ = ("clase_id", "vistas_totales", "promedio_valoracion")
    CLASE_ID_FIELD_NUMBER: _ClassVar[int]
    VISTAS_TOTALES_FIELD_NUMBER: _ClassVar[int]
    PROMEDIO_VALORACION_FIELD_NUMBER: _ClassVar[int]
    clase_id: int
    vistas_totales: int
    promedio_valoracion: float
    def __init__(self, clase_id: _Optional[int] = ..., vistas_totales: _Optional[int] = ..., promedio_valoracion: _Optional[float] = ...) -> None: ...

class GetRankingResponse(_message.Message):
    __slots__ = ("items", "from_cache")
    ITEMS_FIELD_NUMBER: _ClassVar[int]
    FROM_CACHE_FIELD_NUMBER: _ClassVar[int]
    items: _containers.RepeatedCompositeFieldContainer[RankingItem]
    from_cache: bool
    def __init__(self, items: _Optional[_Iterable[_Union[RankingItem, _Mapping]]] = ..., from_cache: _Optional[bool] = ...) -> None: ...

class GetTendenciasRequest(_message.Message):
    __slots__ = ("limite",)
    LIMITE_FIELD_NUMBER: _ClassVar[int]
    limite: int
    def __init__(self, limite: _Optional[int] = ...) -> None: ...

class TendenciaItem(_message.Message):
    __slots__ = ("tema", "periodo", "score_tendencia", "epoca_examenes")
    TEMA_FIELD_NUMBER: _ClassVar[int]
    PERIODO_FIELD_NUMBER: _ClassVar[int]
    SCORE_TENDENCIA_FIELD_NUMBER: _ClassVar[int]
    EPOCA_EXAMENES_FIELD_NUMBER: _ClassVar[int]
    tema: str
    periodo: str
    score_tendencia: float
    epoca_examenes: bool
    def __init__(self, tema: _Optional[str] = ..., periodo: _Optional[str] = ..., score_tendencia: _Optional[float] = ..., epoca_examenes: _Optional[bool] = ...) -> None: ...

class GetTendenciasResponse(_message.Message):
    __slots__ = ("items", "from_cache")
    ITEMS_FIELD_NUMBER: _ClassVar[int]
    FROM_CACHE_FIELD_NUMBER: _ClassVar[int]
    items: _containers.RepeatedCompositeFieldContainer[TendenciaItem]
    from_cache: bool
    def __init__(self, items: _Optional[_Iterable[_Union[TendenciaItem, _Mapping]]] = ..., from_cache: _Optional[bool] = ...) -> None: ...

class GetRecomendacionesRequest(_message.Message):
    __slots__ = ("usuario_id", "limite")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    LIMITE_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    limite: int
    def __init__(self, usuario_id: _Optional[int] = ..., limite: _Optional[int] = ...) -> None: ...

class RecomendacionItem(_message.Message):
    __slots__ = ("clase_id", "score")
    CLASE_ID_FIELD_NUMBER: _ClassVar[int]
    SCORE_FIELD_NUMBER: _ClassVar[int]
    clase_id: int
    score: float
    def __init__(self, clase_id: _Optional[int] = ..., score: _Optional[float] = ...) -> None: ...

class GetRecomendacionesResponse(_message.Message):
    __slots__ = ("items",)
    ITEMS_FIELD_NUMBER: _ClassVar[int]
    items: _containers.RepeatedCompositeFieldContainer[RecomendacionItem]
    def __init__(self, items: _Optional[_Iterable[_Union[RecomendacionItem, _Mapping]]] = ...) -> None: ...

class RegisterValoracionRequest(_message.Message):
    __slots__ = ("usuario_id", "clase_id", "puntuacion", "comentario")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    CLASE_ID_FIELD_NUMBER: _ClassVar[int]
    PUNTUACION_FIELD_NUMBER: _ClassVar[int]
    COMENTARIO_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    clase_id: int
    puntuacion: int
    comentario: str
    def __init__(self, usuario_id: _Optional[int] = ..., clase_id: _Optional[int] = ..., puntuacion: _Optional[int] = ..., comentario: _Optional[str] = ...) -> None: ...

class GetVistasPorSemanaRequest(_message.Message):
    __slots__ = ("limite_semanas",)
    LIMITE_SEMANAS_FIELD_NUMBER: _ClassVar[int]
    limite_semanas: int
    def __init__(self, limite_semanas: _Optional[int] = ...) -> None: ...

class SemanaVistas(_message.Message):
    __slots__ = ("semana", "anio", "total_vistas")
    SEMANA_FIELD_NUMBER: _ClassVar[int]
    ANIO_FIELD_NUMBER: _ClassVar[int]
    TOTAL_VISTAS_FIELD_NUMBER: _ClassVar[int]
    semana: int
    anio: int
    total_vistas: int
    def __init__(self, semana: _Optional[int] = ..., anio: _Optional[int] = ..., total_vistas: _Optional[int] = ...) -> None: ...

class GetVistasPorSemanaResponse(_message.Message):
    __slots__ = ("items",)
    ITEMS_FIELD_NUMBER: _ClassVar[int]
    items: _containers.RepeatedCompositeFieldContainer[SemanaVistas]
    def __init__(self, items: _Optional[_Iterable[_Union[SemanaVistas, _Mapping]]] = ...) -> None: ...

class GetTendenciasClasesRequest(_message.Message):
    __slots__ = ("limite",)
    LIMITE_FIELD_NUMBER: _ClassVar[int]
    limite: int
    def __init__(self, limite: _Optional[int] = ...) -> None: ...

class TendenciaClaseItem(_message.Message):
    __slots__ = ("clase_id", "score", "vistas_semana_actual")
    CLASE_ID_FIELD_NUMBER: _ClassVar[int]
    SCORE_FIELD_NUMBER: _ClassVar[int]
    VISTAS_SEMANA_ACTUAL_FIELD_NUMBER: _ClassVar[int]
    clase_id: int
    score: float
    vistas_semana_actual: int
    def __init__(self, clase_id: _Optional[int] = ..., score: _Optional[float] = ..., vistas_semana_actual: _Optional[int] = ...) -> None: ...

class GetTendenciasClasesResponse(_message.Message):
    __slots__ = ("items",)
    ITEMS_FIELD_NUMBER: _ClassVar[int]
    items: _containers.RepeatedCompositeFieldContainer[TendenciaClaseItem]
    def __init__(self, items: _Optional[_Iterable[_Union[TendenciaClaseItem, _Mapping]]] = ...) -> None: ...
