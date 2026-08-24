-- ============================================================
-- Modulo de Autenticacion Institucional — MySQL 8.0
-- Procedimiento almacenado + Trigger de auditoria + seed de roles
-- Requiere haber ejecutado antes: 01_ddl_identity_catalog_db.sql
-- ============================================================

USE identity_catalog_db;

-- ---------- Seed de roles academicos ----------
INSERT INTO rol (nombre_rol) VALUES ('Estudiante'), ('Catedratico'), ('Auxiliar'), ('Admin');

-- ---------- Procedimiento almacenado: registro transaccional ----------
-- Inserta el usuario y le asigna el rol "Estudiante" por defecto,
-- todo en una sola transaccion (si falla la asignacion de rol,
-- se revierte tambien la creacion del usuario).
DELIMITER $$

CREATE PROCEDURE sp_registrar_usuario (
    IN  p_correo_institucional VARCHAR(150),
    IN  p_nombre               VARCHAR(100),
    IN  p_apellido             VARCHAR(100),
    IN  p_hash_password        VARCHAR(255),
    OUT p_usuario_id           INT
)
BEGIN
    DECLARE v_rol_estudiante_id INT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    -- Defensa en profundidad: se valida el dominio tambien a nivel de BD,
    -- ademas del CHECK constraint y de la validacion en el microservicio.
    IF p_correo_institucional NOT REGEXP '^[A-Za-z0-9._%+-]+@(ingenieria|ing)\\.usac\\.edu\\.gt$' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El correo debe pertenecer al dominio institucional (@ingenieria.usac.edu.gt / @ing.usac.edu.gt).';
    END IF;

    START TRANSACTION;

    INSERT INTO usuario (correo_institucional, nombre, apellido, hash_password, estado_cuenta)
    VALUES (p_correo_institucional, p_nombre, p_apellido, p_hash_password, 'ACTIVO');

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

-- ---------- Trigger de auditoria de credenciales ----------
-- Registra automaticamente cualquier cambio de contrasena o estado de
-- cuenta, tal como exige el requisito de "auditorias automaticas de
-- cambios de credenciales de usuario o permisos".
-- Nota: MySQL no soporta "AFTER UPDATE OF columna" como Oracle,
-- por eso se compara OLD vs NEW manualmente dentro del trigger.
DELIMITER $$

CREATE TRIGGER trg_auditoria_credenciales
AFTER UPDATE ON usuario
FOR EACH ROW
BEGIN
    IF NOT (OLD.hash_password <=> NEW.hash_password) THEN
        INSERT INTO auditoria_credenciales (
            usuario_id, campo_modificado, valor_anterior, valor_nuevo, modificado_por
        ) VALUES (
            NEW.usuario_id, 'hash_password', '(oculto)', '(oculto)', CURRENT_USER()
        );
    END IF;

    IF NOT (OLD.estado_cuenta <=> NEW.estado_cuenta) THEN
        INSERT INTO auditoria_credenciales (
            usuario_id, campo_modificado, valor_anterior, valor_nuevo, modificado_por
        ) VALUES (
            NEW.usuario_id, 'estado_cuenta', OLD.estado_cuenta, NEW.estado_cuenta, CURRENT_USER()
        );
    END IF;
END$$

DELIMITER ;

-- ---------- Vista de apoyo (roles por usuario) ----------
CREATE OR REPLACE VIEW vw_usuario_roles AS
SELECT
    u.usuario_id,
    u.correo_institucional,
    u.nombre,
    u.apellido,
    u.estado_cuenta,
    GROUP_CONCAT(r.nombre_rol ORDER BY r.nombre_rol SEPARATOR ', ') AS roles
FROM usuario u
JOIN usuario_rol ur ON ur.usuario_id = u.usuario_id
JOIN rol r ON r.rol_id = ur.rol_id
GROUP BY u.usuario_id, u.correo_institucional, u.nombre, u.apellido, u.estado_cuenta;
