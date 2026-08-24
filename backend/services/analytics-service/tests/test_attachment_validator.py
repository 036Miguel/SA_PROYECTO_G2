from app.validation.attachment_validator import MAX_ATTACHMENT_SIZE_BYTES, validate_attachment


def test_acepta_pdf_valido():
    result = validate_attachment("guia_laboratorio.pdf", "application/pdf", 1024 * 1024)
    assert result.valid is True


def test_acepta_zip_valido():
    result = validate_attachment("codigo_fuente.zip", "application/zip", 500)
    assert result.valid is True


def test_acepta_sql_valido():
    result = validate_attachment("seed.sql", "text/plain", 200)
    assert result.valid is True


def test_rechaza_extension_no_permitida():
    result = validate_attachment("virus.exe", "application/x-msdownload", 1024)
    assert result.valid is False
    assert "no permitida" in result.reason


def test_rechaza_script_shell():
    result = validate_attachment("deploy.sh", "application/x-sh", 1024)
    assert result.valid is False


def test_rechaza_archivo_sin_extension():
    result = validate_attachment("README", "text/plain", 100)
    assert result.valid is False


def test_rechaza_mime_que_no_corresponde_a_la_extension():
    result = validate_attachment("malicioso.pdf", "application/x-msdownload", 1024)
    assert result.valid is False
    assert "no corresponde" in result.reason


def test_rechaza_archivo_que_excede_tamano_maximo():
    result = validate_attachment("grande.zip", "application/zip", MAX_ATTACHMENT_SIZE_BYTES + 1)
    assert result.valid is False
    assert "tamaño máximo" in result.reason


def test_rechaza_tamano_invalido():
    assert validate_attachment("archivo.py", "text/x-python", 0).valid is False
    assert validate_attachment("archivo.py", "text/x-python", -5).valid is False


def test_acepta_justo_en_el_limite_de_tamano():
    result = validate_attachment("limite.zip", "application/zip", MAX_ATTACHMENT_SIZE_BYTES)
    assert result.valid is True
