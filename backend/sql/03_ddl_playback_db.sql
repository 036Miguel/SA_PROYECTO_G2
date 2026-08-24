-- ============================================================
-- playback_db (Go) — MySQL 8.0
-- Ingesta de alta concurrencia, checkpoints y avance de reproduccion
-- Nota: usuario_id_ref / clase_id_ref son referencias LOGICAS
-- a identity_catalog_db, sin FK fisica (bases de datos distintas).
-- ============================================================

CREATE DATABASE IF NOT EXISTS playback_db
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE playback_db;

CREATE TABLE evento_reproduccion (
    evento_id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    usuario_id_ref     INT NOT NULL,
    clase_id_ref       INT NOT NULL,
    tipo_evento        VARCHAR(20) NOT NULL,
    segundo_actual     INT NOT NULL,
    timestamp_evento   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_evento_usuario_clase (usuario_id_ref, clase_id_ref)
) ENGINE=InnoDB;

CREATE TABLE checkpoint_avance (
    checkpoint_id           INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id_ref          INT NOT NULL,
    clase_id_ref            INT NOT NULL,
    semestre_ref            INT,
    curso_ref               INT,
    unidad                  VARCHAR(100),
    tema                    VARCHAR(150),
    segundo_exacto          INT NOT NULL,
    porcentaje_completado   DECIMAL(5,2),
    fecha_actualizacion     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_checkpoint (usuario_id_ref, clase_id_ref)
) ENGINE=InnoDB;

CREATE TABLE historial_reciente (
    historial_id                  INT AUTO_INCREMENT PRIMARY KEY,
    checkpoint_id                 INT NOT NULL,
    usuario_id_ref                INT NOT NULL,
    clase_id_ref                  INT NOT NULL,
    fecha_ultima_visualizacion    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_hist_checkpoint FOREIGN KEY (checkpoint_id) REFERENCES checkpoint_avance(checkpoint_id)
) ENGINE=InnoDB;
