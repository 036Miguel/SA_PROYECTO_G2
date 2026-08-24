-- ============================================================
-- analytics_db (Python) — MySQL 8.0
-- Analitica academica, tendencias, recomendaciones y politicas de cache
-- Nota: usuario_id_ref / clase_id_ref son referencias LOGICAS
-- a identity_catalog_db, sin FK fisica (bases de datos distintas).
-- ============================================================

CREATE DATABASE IF NOT EXISTS analytics_db
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE analytics_db;

CREATE TABLE metrica_visualizacion (
    metrica_id           INT AUTO_INCREMENT PRIMARY KEY,
    clase_id_ref         INT NOT NULL,
    semana               TINYINT NOT NULL,
    anio                 SMALLINT NOT NULL,
    total_vistas         INT DEFAULT 0,
    tiempo_total_visto   INT DEFAULT 0,
    UNIQUE KEY uk_metrica (clase_id_ref, semana, anio)
) ENGINE=InnoDB;

CREATE TABLE valoracion (
    valoracion_id    INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id_ref   INT NOT NULL,
    clase_id_ref     INT NOT NULL,
    puntuacion       TINYINT NOT NULL,
    comentario       VARCHAR(1000),
    fecha            DATE NOT NULL DEFAULT (CURRENT_DATE),
    CONSTRAINT chk_puntuacion CHECK (puntuacion BETWEEN 1 AND 5),
    UNIQUE KEY uk_valoracion (usuario_id_ref, clase_id_ref)
) ENGINE=InnoDB;

CREATE TABLE tendencia_tema (
    tendencia_id       INT AUTO_INCREMENT PRIMARY KEY,
    tema_ref           VARCHAR(150) NOT NULL,
    periodo            VARCHAR(20) NOT NULL,
    semana             TINYINT,
    score_tendencia    DECIMAL(6,2) NOT NULL,
    epoca_examenes     TINYINT(1) DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE ranking_clase (
    ranking_id            INT AUTO_INCREMENT PRIMARY KEY,
    clase_id_ref          INT NOT NULL,
    periodo               VARCHAR(20) NOT NULL,
    promedio_valoracion   DECIMAL(3,2),
    posicion              INT,
    UNIQUE KEY uk_ranking (clase_id_ref, periodo)
) ENGINE=InnoDB;

CREATE TABLE recomendacion_usuario (
    recomendacion_id      INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id_ref        INT NOT NULL,
    clase_id_ref          INT NOT NULL,
    score_recomendacion   DECIMAL(5,2) NOT NULL,
    algoritmo_usado       VARCHAR(50),
    fecha_generada        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE politica_cache (
    policy_id      INT AUTO_INCREMENT PRIMARY KEY,
    patron_clave   VARCHAR(150) NOT NULL UNIQUE,
    ttl_segundos   INT NOT NULL,
    descripcion    VARCHAR(255)
) ENGINE=InnoDB;
