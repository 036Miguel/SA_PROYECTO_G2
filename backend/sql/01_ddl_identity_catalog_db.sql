-- ============================================================
-- identity_catalog_db (TypeScript) — MySQL 8.0
-- Identidad, roles academicos, catalogo de cursos, clases
-- y notificaciones por correo (consolidado en un solo microservicio)
-- ============================================================

CREATE DATABASE IF NOT EXISTS identity_catalog_db
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE identity_catalog_db;

CREATE TABLE usuario (
    usuario_id            INT AUTO_INCREMENT PRIMARY KEY,
    correo_institucional   VARCHAR(150) NOT NULL UNIQUE,
    nombre                 VARCHAR(100) NOT NULL,
    apellido               VARCHAR(100) NOT NULL,
    hash_password          VARCHAR(255) NOT NULL,
    estado_cuenta          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVO',
    proveedor_oauth        VARCHAR(50),
    oauth_sub              VARCHAR(150),
    fecha_registro         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_correo_institucional CHECK (
        correo_institucional REGEXP '^[A-Za-z0-9._%+-]+@(ingenieria|ing)\\.usac\\.edu\\.gt$'
    )
) ENGINE=InnoDB;

CREATE TABLE rol (
    rol_id      INT AUTO_INCREMENT PRIMARY KEY,
    nombre_rol  VARCHAR(30) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE usuario_rol (
    usuario_id  INT NOT NULL,
    rol_id      INT NOT NULL,
    PRIMARY KEY (usuario_id, rol_id),
    CONSTRAINT fk_ur_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(usuario_id),
    CONSTRAINT fk_ur_rol FOREIGN KEY (rol_id) REFERENCES rol(rol_id)
) ENGINE=InnoDB;

CREATE TABLE perfil_estudiante (
    usuario_id       INT PRIMARY KEY,
    carnet           VARCHAR(20) NOT NULL UNIQUE,
    carrera          VARCHAR(100),
    semestre_actual  TINYINT,
    CONSTRAINT fk_perfil_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(usuario_id)
) ENGINE=InnoDB;

CREATE TABLE escuela (
    escuela_id  INT AUTO_INCREMENT PRIMARY KEY,
    nombre      VARCHAR(150) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE curso (
    curso_id    INT AUTO_INCREMENT PRIMARY KEY,
    nombre      VARCHAR(150) NOT NULL,
    codigo      VARCHAR(20) NOT NULL UNIQUE,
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
    seccion_id      INT AUTO_INCREMENT PRIMARY KEY,
    curso_id        INT NOT NULL,
    semestre_id     INT NOT NULL,
    catedratico_id  INT NOT NULL,
    CONSTRAINT fk_sc_curso FOREIGN KEY (curso_id) REFERENCES curso(curso_id),
    CONSTRAINT fk_sc_semestre FOREIGN KEY (semestre_id) REFERENCES semestre(semestre_id),
    CONSTRAINT fk_sc_catedratico FOREIGN KEY (catedratico_id) REFERENCES usuario(usuario_id)
) ENGINE=InnoDB;

CREATE TABLE inscripcion (
    inscripcion_id      INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id          INT NOT NULL,
    seccion_id          INT NOT NULL,
    estado_matricula    VARCHAR(20) NOT NULL DEFAULT 'INSCRITO',
    fecha_inscripcion   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_inscripcion (usuario_id, seccion_id),
    CONSTRAINT fk_insc_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(usuario_id),
    CONSTRAINT fk_insc_seccion FOREIGN KEY (seccion_id) REFERENCES seccion_curso(seccion_id)
) ENGINE=InnoDB;

CREATE TABLE clase_grabada (
    clase_id           INT AUTO_INCREMENT PRIMARY KEY,
    seccion_id         INT NOT NULL,
    titulo             VARCHAR(200) NOT NULL,
    unidad             VARCHAR(100),
    tema               VARCHAR(150),
    fecha_impartida    DATE NOT NULL,
    url_video          VARCHAR(500) NOT NULL,
    silabo_url         VARCHAR(500),
    duracion_segundos  INT,
    CONSTRAINT fk_clase_seccion FOREIGN KEY (seccion_id) REFERENCES seccion_curso(seccion_id)
) ENGINE=InnoDB;

CREATE TABLE clase_participante (
    clase_id            INT NOT NULL,
    usuario_id          INT NOT NULL,
    rol_participacion   VARCHAR(30) NOT NULL,
    PRIMARY KEY (clase_id, usuario_id),
    CONSTRAINT fk_cp_clase FOREIGN KEY (clase_id) REFERENCES clase_grabada(clase_id),
    CONSTRAINT fk_cp_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(usuario_id)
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

CREATE TABLE auditoria_credenciales (
    auditoria_id       INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id         INT NOT NULL,
    campo_modificado   VARCHAR(60) NOT NULL,
    valor_anterior     VARCHAR(255),
    valor_nuevo        VARCHAR(255),
    fecha              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    modificado_por     VARCHAR(100),
    CONSTRAINT fk_audit_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(usuario_id)
) ENGINE=InnoDB;

CREATE TABLE plantilla_correo (
    plantilla_id      INT AUTO_INCREMENT PRIMARY KEY,
    tipo              VARCHAR(50) NOT NULL UNIQUE,
    asunto_template   VARCHAR(255) NOT NULL,
    cuerpo_template   TEXT NOT NULL
) ENGINE=InnoDB;

CREATE TABLE notificacion (
    notificacion_id   INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id        INT NOT NULL,
    plantilla_id      INT NOT NULL,
    tipo              VARCHAR(50) NOT NULL,
    asunto             VARCHAR(255) NOT NULL,
    cuerpo             TEXT,
    estado_envio       VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',
    fecha_creacion     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_envio        DATETIME NULL,
    CONSTRAINT fk_notif_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(usuario_id),
    CONSTRAINT fk_notif_plantilla FOREIGN KEY (plantilla_id) REFERENCES plantilla_correo(plantilla_id)
) ENGINE=InnoDB;

CREATE TABLE suscripcion (
    suscripcion_id   INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id       INT NOT NULL,
    curso_id         INT NOT NULL,
    activo           TINYINT(1) NOT NULL DEFAULT 1,
    UNIQUE KEY uk_suscripcion (usuario_id, curso_id),
    CONSTRAINT fk_susc_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(usuario_id),
    CONSTRAINT fk_susc_curso FOREIGN KEY (curso_id) REFERENCES curso(curso_id)
) ENGINE=InnoDB;
