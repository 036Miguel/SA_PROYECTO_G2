-- ============================================================
-- catalog_db (TypeScript) — MySQL 8.0
-- Catalogo de cursos/clases, secciones e inscripciones.
-- Separado de identity_catalog_db para que Catalogo sea un
-- microservicio independiente (Database per Microservice).
-- Las referencias a usuario (catedratico_id_ref, usuario_id_ref) son
-- LOGICAS: identity_catalog_db vive en un esquema distinto.
-- ============================================================

CREATE DATABASE IF NOT EXISTS catalog_db
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE catalog_db;

CREATE TABLE escuela (
    escuela_id  INT AUTO_INCREMENT PRIMARY KEY,
    nombre      VARCHAR(150) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE curso (
    curso_id    INT AUTO_INCREMENT PRIMARY KEY,
    nombre      VARCHAR(150) NOT NULL,
    codigo      VARCHAR(20) NOT NULL UNIQUE,
    creditos    TINYINT NOT NULL DEFAULT 3,
    escuela_id  INT NOT NULL,
    CONSTRAINT fk_curso_escuela FOREIGN KEY (escuela_id) REFERENCES escuela(escuela_id)
) ENGINE=InnoDB;

CREATE TABLE semestre (
    semestre_id  INT AUTO_INCREMENT PRIMARY KEY,
    anio         SMALLINT NOT NULL,
    ciclo        VARCHAR(10) NOT NULL,
    UNIQUE KEY uk_semestre (anio, ciclo)
) ENGINE=InnoDB;

CREATE TABLE seccion_curso (
    seccion_id           INT AUTO_INCREMENT PRIMARY KEY,
    curso_id             INT NOT NULL,
    semestre_id          INT NOT NULL,
    catedratico_id_ref   INT NOT NULL,  -- referencia logica a identity_catalog_db.usuario
    seccion              VARCHAR(5) NOT NULL DEFAULT 'A',
    horario              VARCHAR(50),
    CONSTRAINT fk_sc_curso FOREIGN KEY (curso_id) REFERENCES curso(curso_id),
    CONSTRAINT fk_sc_semestre FOREIGN KEY (semestre_id) REFERENCES semestre(semestre_id)
) ENGINE=InnoDB;

CREATE TABLE inscripcion (
    inscripcion_id      INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id_ref       INT NOT NULL,  -- referencia logica a identity_catalog_db.usuario
    seccion_id           INT NOT NULL,
    estado_matricula     VARCHAR(20) NOT NULL DEFAULT 'INSCRITO',
    fecha_inscripcion    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_inscripcion (usuario_id_ref, seccion_id),
    CONSTRAINT fk_insc_seccion FOREIGN KEY (seccion_id) REFERENCES seccion_curso(seccion_id)
) ENGINE=InnoDB;

CREATE TABLE clase_grabada (
    clase_id           INT AUTO_INCREMENT PRIMARY KEY,
    seccion_id         INT NOT NULL,
    titulo             VARCHAR(200) NOT NULL,
    unidad             VARCHAR(100),
    tema               VARCHAR(150),
    fecha_impartida    DATE NOT NULL,
    url_video          VARCHAR(500) NOT NULL,  -- link completo de YouTube
    silabo_url         VARCHAR(500),
    duracion_segundos  INT,
    CONSTRAINT fk_clase_seccion FOREIGN KEY (seccion_id) REFERENCES seccion_curso(seccion_id)
) ENGINE=InnoDB;

CREATE TABLE clase_participante (
    clase_id            INT NOT NULL,
    usuario_id_ref       INT NOT NULL,  -- referencia logica (catedratico o auxiliar)
    rol_participacion   VARCHAR(30) NOT NULL,
    PRIMARY KEY (clase_id, usuario_id_ref),
    CONSTRAINT fk_cp_clase FOREIGN KEY (clase_id) REFERENCES clase_grabada(clase_id)
) ENGINE=InnoDB;

CREATE TABLE etiqueta (
    etiqueta_id  INT AUTO_INCREMENT PRIMARY KEY,
    nombre       VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE clase_etiqueta (
    clase_id     INT NOT NULL,
    etiqueta_id  INT NOT NULL,
    PRIMARY KEY (clase_id, etiqueta_id),
    CONSTRAINT fk_ce_clase FOREIGN KEY (clase_id) REFERENCES clase_grabada(clase_id),
    CONSTRAINT fk_ce_etiqueta FOREIGN KEY (etiqueta_id) REFERENCES etiqueta(etiqueta_id)
) ENGINE=InnoDB;
