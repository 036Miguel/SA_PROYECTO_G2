-- ============================================================
-- Fase 2 — Foro de Dudas anclado al minuto exacto
-- playback_db (Go) — MySQL 8.0
--
-- Una duda es una pregunta tecnica que un usuario ancla a un
-- segundo exacto de una clase grabada; pertenece a "lo que un
-- usuario hace sobre una grabacion en un instante dado", el
-- mismo dominio que checkpoint_avance y apunte, por eso vive en
-- playback_db y no en catalog_db.
--
-- usuario_id_ref / clase_id_ref son referencias LOGICAS a
-- identity_catalog_db / catalog_db, sin FK fisica (bases
-- distintas — Database per Microservice).
--
-- El GRANT ALL sobre playback_db.* de 05_create_app_user.sql
-- cubre estas tablas nuevas; no hace falta un GRANT por tabla.
-- ============================================================

USE playback_db;

-- Pregunta anclada a un segundo del video.
CREATE TABLE duda (
    duda_id               INT AUTO_INCREMENT PRIMARY KEY,
    clase_id_ref          INT NOT NULL,
    autor_usuario_id_ref  INT NOT NULL,
    segundo_video         INT NOT NULL,
    cuerpo                TEXT NOT NULL,
    resuelta              TINYINT(1) NOT NULL DEFAULT 0,
    fecha_creacion        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_duda_segundo_video CHECK (segundo_video >= 0),
    INDEX idx_duda_clase_segundo (clase_id_ref, segundo_video),
    INDEX idx_duda_clase_fecha (clase_id_ref, fecha_creacion DESC),
    INDEX idx_duda_autor (autor_usuario_id_ref, fecha_creacion DESC)
) ENGINE=InnoDB;

-- Respuestas del hilo de una duda. La marca "Respuesta Verificada"
-- la aplica un catedratico / auxiliar / administrador (el rol lo
-- valida el API Gateway, aqui solo se persiste quien la marco).
CREATE TABLE duda_respuesta (
    respuesta_id                  INT AUTO_INCREMENT PRIMARY KEY,
    duda_id_ref                   INT NOT NULL,
    autor_usuario_id_ref          INT NOT NULL,
    cuerpo                        TEXT NOT NULL,
    es_respuesta_verificada       TINYINT(1) NOT NULL DEFAULT 0,
    verificada_por_usuario_id_ref INT NULL,
    fecha_verificacion            DATETIME NULL,
    fecha_creacion                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_respuesta_duda FOREIGN KEY (duda_id_ref)
        REFERENCES duda(duda_id) ON DELETE CASCADE,
    INDEX idx_respuesta_duda (duda_id_ref, fecha_creacion)
) ENGINE=InnoDB;
