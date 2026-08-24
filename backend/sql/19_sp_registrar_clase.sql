-- ============================================================
-- Procedimiento almacenado para registrar una clase grabada.
-- Requisito explicito del enunciado: "Las inserciones de la carga
-- masiva en CSV deben ejecutarse obligatoriamente invocando
-- Procedimientos Almacenados (SPs)". El modulo de ingesta CSV (Admin)
-- llama a este SP UNA VEZ POR FILA valida del archivo — nunca hace
-- INSERT directo.
-- Requiere haber ejecutado antes: 12_ddl_catalog_db.sql
-- ============================================================

USE catalog_db;

DELIMITER $$

CREATE PROCEDURE sp_registrar_clase (
    IN  p_seccion_id          INT,
    IN  p_titulo               VARCHAR(200),
    IN  p_unidad                VARCHAR(100),
    IN  p_tema                  VARCHAR(150),
    IN  p_fecha_impartida       DATE,
    IN  p_url_video             VARCHAR(500),
    IN  p_silabo_url            VARCHAR(500),
    IN  p_duracion_segundos     INT,
    OUT p_clase_id              INT
)
BEGIN
    DECLARE v_existe_seccion INT DEFAULT 0;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    -- Validaciones a nivel de BD (defensa en profundidad: la carga
    -- masiva tambien valida en Node antes de llamar al SP, pero el SP
    -- no confia ciegamente en el llamador).
    SELECT COUNT(*) INTO v_existe_seccion
    FROM seccion_curso
    WHERE seccion_id = p_seccion_id;

    IF v_existe_seccion = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'La seccion especificada no existe.';
    END IF;

    IF p_titulo IS NULL OR TRIM(p_titulo) = '' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El titulo es obligatorio.';
    END IF;

    IF p_url_video IS NULL OR TRIM(p_url_video) = '' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El link de video (url_video) es obligatorio.';
    END IF;

    START TRANSACTION;

    INSERT INTO clase_grabada
        (seccion_id, titulo, unidad, tema, fecha_impartida, url_video, silabo_url, duracion_segundos)
    VALUES
        (p_seccion_id, p_titulo, NULLIF(p_unidad, ''), NULLIF(p_tema, ''),
         p_fecha_impartida, p_url_video, NULLIF(p_silabo_url, ''), p_duracion_segundos);

    SET p_clase_id = LAST_INSERT_ID();

    COMMIT;
END$$

DELIMITER ;
