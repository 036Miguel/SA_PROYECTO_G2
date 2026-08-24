-- ============================================================
-- Gestion de Sesiones Seguras — MySQL 8.0
-- Almacena el HASH del refresh token (nunca el valor en claro),
-- para poder revocar sesiones server-side (logout real, no solo
-- borrar la cookie del navegador) y auditar sesiones activas.
-- ============================================================

USE identity_catalog_db;

CREATE TABLE sesion (
    sesion_id            INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id            INT NOT NULL,
    refresh_token_hash    CHAR(64) NOT NULL UNIQUE,  -- SHA-256 en hex
    fecha_creacion        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_expiracion      DATETIME NOT NULL,
    revocada              TINYINT(1) NOT NULL DEFAULT 0,
    user_agent            VARCHAR(255),
    ip_origen             VARCHAR(45),
    CONSTRAINT fk_sesion_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(usuario_id),
    INDEX idx_sesion_usuario (usuario_id),
    INDEX idx_sesion_expiracion (fecha_expiracion)
) ENGINE=InnoDB;
