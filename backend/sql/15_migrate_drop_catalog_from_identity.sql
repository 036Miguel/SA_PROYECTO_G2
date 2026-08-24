-- ============================================================
-- Migracion: separacion de Catalogo como microservicio independiente.
-- Elimina de identity_catalog_db las tablas que se movieron a
-- catalog_db (ver 12_ddl_catalog_db.sql). El orden respeta las FK
-- (tablas hijas primero).
--
-- IMPORTANTE: esto BORRA datos existentes en esas tablas dentro de
-- identity_catalog_db. Si tenias datos de prueba de catalogo ahi,
-- reinsertalos en catalog_db (ver 14_seed_catalog_db.sql como ejemplo).
-- ============================================================

USE identity_catalog_db;

-- suscripcion.curso_id tenia una FK fisica hacia curso (que se va a
-- eliminar de esta base). Se convierte en referencia LOGICA hacia
-- catalog_db.curso, igual patron que usuario_id_ref en otras bases.
ALTER TABLE suscripcion DROP FOREIGN KEY fk_susc_curso;
ALTER TABLE suscripcion CHANGE COLUMN curso_id curso_id_ref INT NOT NULL;

DROP TABLE IF EXISTS clase_etiqueta;
DROP TABLE IF EXISTS clase_participante;
DROP TABLE IF EXISTS clase_grabada;
DROP TABLE IF EXISTS inscripcion;
DROP TABLE IF EXISTS seccion_curso;
DROP TABLE IF EXISTS etiqueta;
DROP TABLE IF EXISTS semestre;
DROP TABLE IF EXISTS curso;
DROP TABLE IF EXISTS escuela;
