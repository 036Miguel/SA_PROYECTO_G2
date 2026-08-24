-- ============================================================
-- Fase 2 — Segmentacion por capitulos (Video Chapters)
-- catalog_db (TypeScript) — MySQL 8.0
-- Cada clase_grabada puede dividirse en bloques tematicos con
-- marca de tiempo de inicio (ej. 00:00 Introduccion, 12:30
-- Fundamentos Teoricos). El "orden" desambigua el indice de
-- navegacion cuando dos capitulos compartieran el mismo minuto.
-- ============================================================

USE catalog_db;

CREATE TABLE clase_capitulo (
    capitulo_id             INT AUTO_INCREMENT PRIMARY KEY,
    clase_id                INT NOT NULL,
    titulo                  VARCHAR(150) NOT NULL,
    tiempo_inicio_segundos  INT NOT NULL,
    orden                   INT NOT NULL,
    CONSTRAINT fk_capitulo_clase FOREIGN KEY (clase_id)
        REFERENCES clase_grabada(clase_id) ON DELETE CASCADE,
    CONSTRAINT uq_capitulo_orden UNIQUE (clase_id, orden),
    CONSTRAINT chk_capitulo_tiempo_inicio CHECK (tiempo_inicio_segundos >= 0)
) ENGINE=InnoDB;
