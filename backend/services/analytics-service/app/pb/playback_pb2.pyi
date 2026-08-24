from google.protobuf.internal import containers as _containers
from google.protobuf import descriptor as _descriptor
from google.protobuf import message as _message
from collections.abc import Iterable as _Iterable, Mapping as _Mapping
from typing import ClassVar as _ClassVar, Optional as _Optional, Union as _Union

DESCRIPTOR: _descriptor.FileDescriptor

class RegisterEventRequest(_message.Message):
    __slots__ = ("usuario_id", "clase_id", "tipo_evento", "segundo_actual")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    CLASE_ID_FIELD_NUMBER: _ClassVar[int]
    TIPO_EVENTO_FIELD_NUMBER: _ClassVar[int]
    SEGUNDO_ACTUAL_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    clase_id: int
    tipo_evento: str
    segundo_actual: int
    def __init__(self, usuario_id: _Optional[int] = ..., clase_id: _Optional[int] = ..., tipo_evento: _Optional[str] = ..., segundo_actual: _Optional[int] = ...) -> None: ...

class RegisterEventResponse(_message.Message):
    __slots__ = ("success", "message")
    SUCCESS_FIELD_NUMBER: _ClassVar[int]
    MESSAGE_FIELD_NUMBER: _ClassVar[int]
    success: bool
    message: str
    def __init__(self, success: _Optional[bool] = ..., message: _Optional[str] = ...) -> None: ...

class SaveCheckpointRequest(_message.Message):
    __slots__ = ("usuario_id", "clase_id", "semestre_id", "curso_id", "unidad", "tema", "segundo_exacto", "porcentaje_completado")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    CLASE_ID_FIELD_NUMBER: _ClassVar[int]
    SEMESTRE_ID_FIELD_NUMBER: _ClassVar[int]
    CURSO_ID_FIELD_NUMBER: _ClassVar[int]
    UNIDAD_FIELD_NUMBER: _ClassVar[int]
    TEMA_FIELD_NUMBER: _ClassVar[int]
    SEGUNDO_EXACTO_FIELD_NUMBER: _ClassVar[int]
    PORCENTAJE_COMPLETADO_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    clase_id: int
    semestre_id: int
    curso_id: int
    unidad: str
    tema: str
    segundo_exacto: int
    porcentaje_completado: float
    def __init__(self, usuario_id: _Optional[int] = ..., clase_id: _Optional[int] = ..., semestre_id: _Optional[int] = ..., curso_id: _Optional[int] = ..., unidad: _Optional[str] = ..., tema: _Optional[str] = ..., segundo_exacto: _Optional[int] = ..., porcentaje_completado: _Optional[float] = ...) -> None: ...

class SaveCheckpointResponse(_message.Message):
    __slots__ = ("success", "message", "checkpoint_id")
    SUCCESS_FIELD_NUMBER: _ClassVar[int]
    MESSAGE_FIELD_NUMBER: _ClassVar[int]
    CHECKPOINT_ID_FIELD_NUMBER: _ClassVar[int]
    success: bool
    message: str
    checkpoint_id: int
    def __init__(self, success: _Optional[bool] = ..., message: _Optional[str] = ..., checkpoint_id: _Optional[int] = ...) -> None: ...

class GetCheckpointRequest(_message.Message):
    __slots__ = ("usuario_id", "clase_id")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    CLASE_ID_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    clase_id: int
    def __init__(self, usuario_id: _Optional[int] = ..., clase_id: _Optional[int] = ...) -> None: ...

class GetCheckpointResponse(_message.Message):
    __slots__ = ("found", "segundo_exacto", "porcentaje_completado", "unidad", "tema", "fecha_actualizacion")
    FOUND_FIELD_NUMBER: _ClassVar[int]
    SEGUNDO_EXACTO_FIELD_NUMBER: _ClassVar[int]
    PORCENTAJE_COMPLETADO_FIELD_NUMBER: _ClassVar[int]
    UNIDAD_FIELD_NUMBER: _ClassVar[int]
    TEMA_FIELD_NUMBER: _ClassVar[int]
    FECHA_ACTUALIZACION_FIELD_NUMBER: _ClassVar[int]
    found: bool
    segundo_exacto: int
    porcentaje_completado: float
    unidad: str
    tema: str
    fecha_actualizacion: str
    def __init__(self, found: _Optional[bool] = ..., segundo_exacto: _Optional[int] = ..., porcentaje_completado: _Optional[float] = ..., unidad: _Optional[str] = ..., tema: _Optional[str] = ..., fecha_actualizacion: _Optional[str] = ...) -> None: ...

class GetHistorialRecienteRequest(_message.Message):
    __slots__ = ("usuario_id", "limite")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    LIMITE_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    limite: int
    def __init__(self, usuario_id: _Optional[int] = ..., limite: _Optional[int] = ...) -> None: ...

class HistorialItem(_message.Message):
    __slots__ = ("clase_id", "segundo_exacto", "porcentaje_completado", "unidad", "tema", "fecha_ultima_visualizacion")
    CLASE_ID_FIELD_NUMBER: _ClassVar[int]
    SEGUNDO_EXACTO_FIELD_NUMBER: _ClassVar[int]
    PORCENTAJE_COMPLETADO_FIELD_NUMBER: _ClassVar[int]
    UNIDAD_FIELD_NUMBER: _ClassVar[int]
    TEMA_FIELD_NUMBER: _ClassVar[int]
    FECHA_ULTIMA_VISUALIZACION_FIELD_NUMBER: _ClassVar[int]
    clase_id: int
    segundo_exacto: int
    porcentaje_completado: float
    unidad: str
    tema: str
    fecha_ultima_visualizacion: str
    def __init__(self, clase_id: _Optional[int] = ..., segundo_exacto: _Optional[int] = ..., porcentaje_completado: _Optional[float] = ..., unidad: _Optional[str] = ..., tema: _Optional[str] = ..., fecha_ultima_visualizacion: _Optional[str] = ...) -> None: ...

class GetHistorialRecienteResponse(_message.Message):
    __slots__ = ("items",)
    ITEMS_FIELD_NUMBER: _ClassVar[int]
    items: _containers.RepeatedCompositeFieldContainer[HistorialItem]
    def __init__(self, items: _Optional[_Iterable[_Union[HistorialItem, _Mapping]]] = ...) -> None: ...
