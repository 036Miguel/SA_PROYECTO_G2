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

class RegisterRequest(_message.Message):
    __slots__ = ("correo_institucional", "nombre", "apellido", "password")
    CORREO_INSTITUCIONAL_FIELD_NUMBER: _ClassVar[int]
    NOMBRE_FIELD_NUMBER: _ClassVar[int]
    APELLIDO_FIELD_NUMBER: _ClassVar[int]
    PASSWORD_FIELD_NUMBER: _ClassVar[int]
    correo_institucional: str
    nombre: str
    apellido: str
    password: str
    def __init__(self, correo_institucional: _Optional[str] = ..., nombre: _Optional[str] = ..., apellido: _Optional[str] = ..., password: _Optional[str] = ...) -> None: ...

class RegisterResponse(_message.Message):
    __slots__ = ("success", "message", "usuario_id")
    SUCCESS_FIELD_NUMBER: _ClassVar[int]
    MESSAGE_FIELD_NUMBER: _ClassVar[int]
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    success: bool
    message: str
    usuario_id: int
    def __init__(self, success: _Optional[bool] = ..., message: _Optional[str] = ..., usuario_id: _Optional[int] = ...) -> None: ...

class LoginRequest(_message.Message):
    __slots__ = ("correo_institucional", "password", "user_agent", "ip_origen")
    CORREO_INSTITUCIONAL_FIELD_NUMBER: _ClassVar[int]
    PASSWORD_FIELD_NUMBER: _ClassVar[int]
    USER_AGENT_FIELD_NUMBER: _ClassVar[int]
    IP_ORIGEN_FIELD_NUMBER: _ClassVar[int]
    correo_institucional: str
    password: str
    user_agent: str
    ip_origen: str
    def __init__(self, correo_institucional: _Optional[str] = ..., password: _Optional[str] = ..., user_agent: _Optional[str] = ..., ip_origen: _Optional[str] = ...) -> None: ...

class LoginResponse(_message.Message):
    __slots__ = ("success", "message", "jwt_token", "usuario_id", "roles", "refresh_token")
    SUCCESS_FIELD_NUMBER: _ClassVar[int]
    MESSAGE_FIELD_NUMBER: _ClassVar[int]
    JWT_TOKEN_FIELD_NUMBER: _ClassVar[int]
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    ROLES_FIELD_NUMBER: _ClassVar[int]
    REFRESH_TOKEN_FIELD_NUMBER: _ClassVar[int]
    success: bool
    message: str
    jwt_token: str
    usuario_id: int
    roles: _containers.RepeatedScalarFieldContainer[str]
    refresh_token: str
    def __init__(self, success: _Optional[bool] = ..., message: _Optional[str] = ..., jwt_token: _Optional[str] = ..., usuario_id: _Optional[int] = ..., roles: _Optional[_Iterable[str]] = ..., refresh_token: _Optional[str] = ...) -> None: ...

class GoogleLoginRequest(_message.Message):
    __slots__ = ("id_token", "user_agent", "ip_origen")
    ID_TOKEN_FIELD_NUMBER: _ClassVar[int]
    USER_AGENT_FIELD_NUMBER: _ClassVar[int]
    IP_ORIGEN_FIELD_NUMBER: _ClassVar[int]
    id_token: str
    user_agent: str
    ip_origen: str
    def __init__(self, id_token: _Optional[str] = ..., user_agent: _Optional[str] = ..., ip_origen: _Optional[str] = ...) -> None: ...

class ValidateTokenRequest(_message.Message):
    __slots__ = ("jwt_token",)
    JWT_TOKEN_FIELD_NUMBER: _ClassVar[int]
    jwt_token: str
    def __init__(self, jwt_token: _Optional[str] = ...) -> None: ...

class ValidateTokenResponse(_message.Message):
    __slots__ = ("valid", "usuario_id", "roles", "message")
    VALID_FIELD_NUMBER: _ClassVar[int]
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    ROLES_FIELD_NUMBER: _ClassVar[int]
    MESSAGE_FIELD_NUMBER: _ClassVar[int]
    valid: bool
    usuario_id: int
    roles: _containers.RepeatedScalarFieldContainer[str]
    message: str
    def __init__(self, valid: _Optional[bool] = ..., usuario_id: _Optional[int] = ..., roles: _Optional[_Iterable[str]] = ..., message: _Optional[str] = ...) -> None: ...

class RefreshTokenRequest(_message.Message):
    __slots__ = ("refresh_token",)
    REFRESH_TOKEN_FIELD_NUMBER: _ClassVar[int]
    refresh_token: str
    def __init__(self, refresh_token: _Optional[str] = ...) -> None: ...

class RefreshTokenResponse(_message.Message):
    __slots__ = ("success", "message", "jwt_token", "refresh_token")
    SUCCESS_FIELD_NUMBER: _ClassVar[int]
    MESSAGE_FIELD_NUMBER: _ClassVar[int]
    JWT_TOKEN_FIELD_NUMBER: _ClassVar[int]
    REFRESH_TOKEN_FIELD_NUMBER: _ClassVar[int]
    success: bool
    message: str
    jwt_token: str
    refresh_token: str
    def __init__(self, success: _Optional[bool] = ..., message: _Optional[str] = ..., jwt_token: _Optional[str] = ..., refresh_token: _Optional[str] = ...) -> None: ...

class LogoutRequest(_message.Message):
    __slots__ = ("refresh_token",)
    REFRESH_TOKEN_FIELD_NUMBER: _ClassVar[int]
    refresh_token: str
    def __init__(self, refresh_token: _Optional[str] = ...) -> None: ...

class LogoutResponse(_message.Message):
    __slots__ = ("success", "message")
    SUCCESS_FIELD_NUMBER: _ClassVar[int]
    MESSAGE_FIELD_NUMBER: _ClassVar[int]
    success: bool
    message: str
    def __init__(self, success: _Optional[bool] = ..., message: _Optional[str] = ...) -> None: ...

class ListUsuariosRequest(_message.Message):
    __slots__ = ("busqueda", "limite")
    BUSQUEDA_FIELD_NUMBER: _ClassVar[int]
    LIMITE_FIELD_NUMBER: _ClassVar[int]
    busqueda: str
    limite: int
    def __init__(self, busqueda: _Optional[str] = ..., limite: _Optional[int] = ...) -> None: ...

class UsuarioAdminItem(_message.Message):
    __slots__ = ("usuario_id", "correo_institucional", "nombre", "apellido", "estado_cuenta", "roles")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    CORREO_INSTITUCIONAL_FIELD_NUMBER: _ClassVar[int]
    NOMBRE_FIELD_NUMBER: _ClassVar[int]
    APELLIDO_FIELD_NUMBER: _ClassVar[int]
    ESTADO_CUENTA_FIELD_NUMBER: _ClassVar[int]
    ROLES_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    correo_institucional: str
    nombre: str
    apellido: str
    estado_cuenta: str
    roles: _containers.RepeatedScalarFieldContainer[str]
    def __init__(self, usuario_id: _Optional[int] = ..., correo_institucional: _Optional[str] = ..., nombre: _Optional[str] = ..., apellido: _Optional[str] = ..., estado_cuenta: _Optional[str] = ..., roles: _Optional[_Iterable[str]] = ...) -> None: ...

class ListUsuariosResponse(_message.Message):
    __slots__ = ("items",)
    ITEMS_FIELD_NUMBER: _ClassVar[int]
    items: _containers.RepeatedCompositeFieldContainer[UsuarioAdminItem]
    def __init__(self, items: _Optional[_Iterable[_Union[UsuarioAdminItem, _Mapping]]] = ...) -> None: ...

class UpdateRolesUsuarioRequest(_message.Message):
    __slots__ = ("usuario_id", "roles")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    ROLES_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    roles: _containers.RepeatedScalarFieldContainer[str]
    def __init__(self, usuario_id: _Optional[int] = ..., roles: _Optional[_Iterable[str]] = ...) -> None: ...

class UpdateEstadoCuentaRequest(_message.Message):
    __slots__ = ("usuario_id", "estado_cuenta")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    ESTADO_CUENTA_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    estado_cuenta: str
    def __init__(self, usuario_id: _Optional[int] = ..., estado_cuenta: _Optional[str] = ...) -> None: ...

class GetPerfilRequest(_message.Message):
    __slots__ = ("usuario_id",)
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    def __init__(self, usuario_id: _Optional[int] = ...) -> None: ...

class PerfilResponse(_message.Message):
    __slots__ = ("found", "usuario_id", "correo_institucional", "nombre", "apellido", "carnet", "carrera", "semestre_actual", "roles")
    FOUND_FIELD_NUMBER: _ClassVar[int]
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    CORREO_INSTITUCIONAL_FIELD_NUMBER: _ClassVar[int]
    NOMBRE_FIELD_NUMBER: _ClassVar[int]
    APELLIDO_FIELD_NUMBER: _ClassVar[int]
    CARNET_FIELD_NUMBER: _ClassVar[int]
    CARRERA_FIELD_NUMBER: _ClassVar[int]
    SEMESTRE_ACTUAL_FIELD_NUMBER: _ClassVar[int]
    ROLES_FIELD_NUMBER: _ClassVar[int]
    found: bool
    usuario_id: int
    correo_institucional: str
    nombre: str
    apellido: str
    carnet: str
    carrera: str
    semestre_actual: int
    roles: _containers.RepeatedScalarFieldContainer[str]
    def __init__(self, found: _Optional[bool] = ..., usuario_id: _Optional[int] = ..., correo_institucional: _Optional[str] = ..., nombre: _Optional[str] = ..., apellido: _Optional[str] = ..., carnet: _Optional[str] = ..., carrera: _Optional[str] = ..., semestre_actual: _Optional[int] = ..., roles: _Optional[_Iterable[str]] = ...) -> None: ...

class UpdatePerfilRequest(_message.Message):
    __slots__ = ("usuario_id", "nombre", "apellido", "carnet", "carrera", "semestre_actual")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    NOMBRE_FIELD_NUMBER: _ClassVar[int]
    APELLIDO_FIELD_NUMBER: _ClassVar[int]
    CARNET_FIELD_NUMBER: _ClassVar[int]
    CARRERA_FIELD_NUMBER: _ClassVar[int]
    SEMESTRE_ACTUAL_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    nombre: str
    apellido: str
    carnet: str
    carrera: str
    semestre_actual: int
    def __init__(self, usuario_id: _Optional[int] = ..., nombre: _Optional[str] = ..., apellido: _Optional[str] = ..., carnet: _Optional[str] = ..., carrera: _Optional[str] = ..., semestre_actual: _Optional[int] = ...) -> None: ...

class ChangePasswordRequest(_message.Message):
    __slots__ = ("usuario_id", "password_actual", "password_nueva")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    PASSWORD_ACTUAL_FIELD_NUMBER: _ClassVar[int]
    PASSWORD_NUEVA_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    password_actual: str
    password_nueva: str
    def __init__(self, usuario_id: _Optional[int] = ..., password_actual: _Optional[str] = ..., password_nueva: _Optional[str] = ...) -> None: ...

class GetUsuariosBasicoRequest(_message.Message):
    __slots__ = ("usuario_ids",)
    USUARIO_IDS_FIELD_NUMBER: _ClassVar[int]
    usuario_ids: _containers.RepeatedScalarFieldContainer[int]
    def __init__(self, usuario_ids: _Optional[_Iterable[int]] = ...) -> None: ...

class UsuarioBasico(_message.Message):
    __slots__ = ("usuario_id", "nombre", "apellido", "correo_institucional")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    NOMBRE_FIELD_NUMBER: _ClassVar[int]
    APELLIDO_FIELD_NUMBER: _ClassVar[int]
    CORREO_INSTITUCIONAL_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    nombre: str
    apellido: str
    correo_institucional: str
    def __init__(self, usuario_id: _Optional[int] = ..., nombre: _Optional[str] = ..., apellido: _Optional[str] = ..., correo_institucional: _Optional[str] = ...) -> None: ...

class GetUsuariosBasicoResponse(_message.Message):
    __slots__ = ("items",)
    ITEMS_FIELD_NUMBER: _ClassVar[int]
    items: _containers.RepeatedCompositeFieldContainer[UsuarioBasico]
    def __init__(self, items: _Optional[_Iterable[_Union[UsuarioBasico, _Mapping]]] = ...) -> None: ...

class NotificarNuevaClaseRequest(_message.Message):
    __slots__ = ("usuario_ids", "curso_id", "titulo_clase", "unidad", "codigo_curso", "nombre_curso", "url_clase")
    USUARIO_IDS_FIELD_NUMBER: _ClassVar[int]
    CURSO_ID_FIELD_NUMBER: _ClassVar[int]
    TITULO_CLASE_FIELD_NUMBER: _ClassVar[int]
    UNIDAD_FIELD_NUMBER: _ClassVar[int]
    CODIGO_CURSO_FIELD_NUMBER: _ClassVar[int]
    NOMBRE_CURSO_FIELD_NUMBER: _ClassVar[int]
    URL_CLASE_FIELD_NUMBER: _ClassVar[int]
    usuario_ids: _containers.RepeatedScalarFieldContainer[int]
    curso_id: int
    titulo_clase: str
    unidad: str
    codigo_curso: str
    nombre_curso: str
    url_clase: str
    def __init__(self, usuario_ids: _Optional[_Iterable[int]] = ..., curso_id: _Optional[int] = ..., titulo_clase: _Optional[str] = ..., unidad: _Optional[str] = ..., codigo_curso: _Optional[str] = ..., nombre_curso: _Optional[str] = ..., url_clase: _Optional[str] = ...) -> None: ...

class NotificarNuevaClaseResponse(_message.Message):
    __slots__ = ("enviados", "omitidos")
    ENVIADOS_FIELD_NUMBER: _ClassVar[int]
    OMITIDOS_FIELD_NUMBER: _ClassVar[int]
    enviados: int
    omitidos: int
    def __init__(self, enviados: _Optional[int] = ..., omitidos: _Optional[int] = ...) -> None: ...

class EnviarAvisoSistemaRequest(_message.Message):
    __slots__ = ("asunto", "mensaje")
    ASUNTO_FIELD_NUMBER: _ClassVar[int]
    MENSAJE_FIELD_NUMBER: _ClassVar[int]
    asunto: str
    mensaje: str
    def __init__(self, asunto: _Optional[str] = ..., mensaje: _Optional[str] = ...) -> None: ...

class EnviarAvisoSistemaResponse(_message.Message):
    __slots__ = ("enviados",)
    ENVIADOS_FIELD_NUMBER: _ClassVar[int]
    enviados: int
    def __init__(self, enviados: _Optional[int] = ...) -> None: ...

class GetPreferenciasNotificacionRequest(_message.Message):
    __slots__ = ("usuario_id", "curso_ids")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    CURSO_IDS_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    curso_ids: _containers.RepeatedScalarFieldContainer[int]
    def __init__(self, usuario_id: _Optional[int] = ..., curso_ids: _Optional[_Iterable[int]] = ...) -> None: ...

class SuscripcionCursoItem(_message.Message):
    __slots__ = ("curso_id", "activo")
    CURSO_ID_FIELD_NUMBER: _ClassVar[int]
    ACTIVO_FIELD_NUMBER: _ClassVar[int]
    curso_id: int
    activo: bool
    def __init__(self, curso_id: _Optional[int] = ..., activo: _Optional[bool] = ...) -> None: ...

class PreferenciasNotificacionResponse(_message.Message):
    __slots__ = ("avisos_sistema", "suscripciones")
    AVISOS_SISTEMA_FIELD_NUMBER: _ClassVar[int]
    SUSCRIPCIONES_FIELD_NUMBER: _ClassVar[int]
    avisos_sistema: bool
    suscripciones: _containers.RepeatedCompositeFieldContainer[SuscripcionCursoItem]
    def __init__(self, avisos_sistema: _Optional[bool] = ..., suscripciones: _Optional[_Iterable[_Union[SuscripcionCursoItem, _Mapping]]] = ...) -> None: ...

class SetSuscripcionCursoRequest(_message.Message):
    __slots__ = ("usuario_id", "curso_id", "activo")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    CURSO_ID_FIELD_NUMBER: _ClassVar[int]
    ACTIVO_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    curso_id: int
    activo: bool
    def __init__(self, usuario_id: _Optional[int] = ..., curso_id: _Optional[int] = ..., activo: _Optional[bool] = ...) -> None: ...

class SetAvisosSistemaRequest(_message.Message):
    __slots__ = ("usuario_id", "activo")
    USUARIO_ID_FIELD_NUMBER: _ClassVar[int]
    ACTIVO_FIELD_NUMBER: _ClassVar[int]
    usuario_id: int
    activo: bool
    def __init__(self, usuario_id: _Optional[int] = ..., activo: _Optional[bool] = ...) -> None: ...
