-- ============================================================
-- Procedimiento y vista de catalog_db — MySQL 8.0
-- Requiere haber ejecutado antes: 12_ddl_catalog_db.sql
-- ============================================================

USE catalog_db;

-- ---------- Procedimiento almacenado: inscripcion transaccional ----------
-- Requisito del enunciado: "Procedimientos Almacenados: para flujos
-- transaccionales (ej. asignaciones de cursos...)".
DELIMITER $$

CREATE PROCEDURE sp_inscribir_curso (
    IN p_usuario_id INT,
    IN p_seccion_id INT
)
BEGIN
    DECLARE v_ya_inscrito INT DEFAULT 0;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    SELECT COUNT(*) INTO v_ya_inscrito
    FROM inscripcion
    WHERE usuario_id_ref = p_usuario_id AND seccion_id = p_seccion_id;

    IF v_ya_inscrito > 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El usuario ya esta inscrito en esta seccion.';
    END IF;

    START TRANSACTION;

    INSERT INTO inscripcion (usuario_id_ref, seccion_id, estado_matricula)
    VALUES (p_usuario_id, p_seccion_id, 'INSCRITO');

    COMMIT;
END$$

DELIMITER ;

-- ---------- Vista: ficha completa de una clase grabada ----------
-- Requisito del enunciado: "Vistas: para simplificar la
-- estructuracion del catalogo y fichas de clases".
CREATE OR REPLACE VIEW vw_ficha_clase AS
SELECT
    cg.clase_id,
    cg.titulo,
    cg.unidad,
    cg.tema,
    cg.fecha_impartida,
    cg.url_video,
    cg.silabo_url,
    cg.duracion_segundos,
    c.codigo   AS codigo_curso,
    c.nombre   AS nombre_curso,
    c.creditos,
    s.anio,
    s.ciclo,
    e.nombre   AS escuela,
    sc.seccion_id,
    sc.seccion,
    sc.horario,
    sc.catedratico_id_ref
FROM clase_grabada cg
JOIN seccion_curso sc ON sc.seccion_id = cg.seccion_id
JOIN curso c ON c.curso_id = sc.curso_id
JOIN semestre s ON s.semestre_id = sc.semestre_id
JOIN escuela e ON e.escuela_id = c.escuela_id;
