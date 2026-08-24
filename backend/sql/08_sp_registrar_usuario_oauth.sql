-- ============================================================
-- Registro de usuarios via OAuth 2.0 (Google) — MySQL 8.0
-- Requiere haber ejecutado antes: 01_ddl_identity_catalog_db.sql,
-- 02_auth_procedures_triggers.sql y 07_alter_usuario_oauth.sql
-- ============================================================

USE identity_catalog_db;

-- Igual que sp_registrar_usuario, pero sin password local
-- (hash_password queda NULL) y guardando el proveedor + subject id externo.
DELIMITER $$

CREATE PROCEDURE sp_registrar_usuario_oauth (
    IN  p_correo_institucional VARCHAR(150),
    IN  p_nombre               VARCHAR(100),
    IN  p_apellido             VARCHAR(100),
    IN  p_proveedor_oauth      VARCHAR(50),
    IN  p_oauth_sub            VARCHAR(150),
    OUT p_usuario_id           INT
)
BEGIN
    DECLARE v_rol_estudiante_id INT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    IF p_correo_institucional NOT REGEXP '^[A-Za-z0-9._%+-]+@(ingenieria|ing)\\.usac\\.edu\\.gt$' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El correo debe pertenecer al dominio institucional (@ingenieria.usac.edu.gt / @ing.usac.edu.gt).';
    END IF;

    START TRANSACTION;

    INSERT INTO usuario (
        correo_institucional, nombre, apellido, hash_password,
        estado_cuenta, proveedor_oauth, oauth_sub
    )
    VALUES (
        p_correo_institucional, p_nombre, p_apellido, NULL,
        'ACTIVO', p_proveedor_oauth, p_oauth_sub
    );

    SET p_usuario_id = LAST_INSERT_ID();

    SELECT rol_id INTO v_rol_estudiante_id
    FROM rol
    WHERE nombre_rol = 'Estudiante'
    LIMIT 1;

    INSERT INTO usuario_rol (usuario_id, rol_id)
    VALUES (p_usuario_id, v_rol_estudiante_id);

    COMMIT;
END$$

DELIMITER ;
