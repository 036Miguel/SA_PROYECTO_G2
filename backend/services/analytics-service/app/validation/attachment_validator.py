"""Validacion pura (sin acceso a BD ni disco) de un archivo candidato a
Material Adjunto (Fase 2: Repositorio de Material Adjunto).

analytics-service ya es responsable de las metricas de descarga por
archivo (requisito del enunciado), asi que aloja aqui, como validador
independiente y testeable, la MISMA regla de negocio que catalog-service
aplica antes de registrar un adjunto — ver
backend/services/catalog-service/src/utils/attachmentValidator.ts.
"""

from dataclasses import dataclass

MAX_ATTACHMENT_SIZE_BYTES = 50 * 1024 * 1024  # 50 MB

ALLOWED_EXTENSIONS_MIME = {
    ".pdf": {"application/pdf"},
    ".zip": {"application/zip", "application/x-zip-compressed"},
    ".py": {"text/x-python", "text/plain", "application/octet-stream"},
    ".go": {"text/x-go", "text/plain", "application/octet-stream"},
    ".sql": {"application/sql", "text/plain", "application/octet-stream"},
    ".md": {"text/markdown", "text/plain"},
    ".txt": {"text/plain"},
    ".pptx": {"application/vnd.openxmlformats-officedocument.presentationml.presentation"},
    ".docx": {"application/vnd.openxmlformats-officedocument.wordprocessingml.document"},
}


@dataclass
class ValidationResult:
    valid: bool
    reason: str = ""


def _get_extension(nombre_archivo: str) -> str:
    idx = nombre_archivo.rfind(".")
    if idx == -1:
        return ""
    return nombre_archivo[idx:].lower()


def validate_attachment(nombre_original: str, mime_type: str, tamano_bytes: int) -> ValidationResult:
    if not nombre_original or not nombre_original.strip():
        return ValidationResult(False, "El nombre del archivo es obligatorio.")

    extension = _get_extension(nombre_original)
    if not extension or extension not in ALLOWED_EXTENSIONS_MIME:
        permitidas = ", ".join(sorted(ALLOWED_EXTENSIONS_MIME.keys()))
        return ValidationResult(
            False,
            f'Extensión "{extension or "(sin extensión)"}" no permitida. Extensiones válidas: {permitidas}.',
        )

    mimes_permitidos = ALLOWED_EXTENSIONS_MIME[extension]
    if mime_type not in mimes_permitidos:
        return ValidationResult(False, f'El tipo MIME "{mime_type}" no corresponde a la extensión "{extension}".')

    if not isinstance(tamano_bytes, int) or tamano_bytes <= 0:
        return ValidationResult(False, "El tamaño del archivo es inválido.")

    if tamano_bytes > MAX_ATTACHMENT_SIZE_BYTES:
        max_mb = MAX_ATTACHMENT_SIZE_BYTES // (1024 * 1024)
        return ValidationResult(False, f"El archivo excede el tamaño máximo permitido ({max_mb} MB).")

    return ValidationResult(True)
