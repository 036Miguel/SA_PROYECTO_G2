-- ============================================================
-- Ajuste a playback_db (Go) para el microservicio de Reproduccion
-- historial_reciente debe representar UN registro por
-- (usuario, clase) -- la ultima vez que se vio esa clase -- no un
-- log de cada visualizacion. Se agrega el UNIQUE KEY para poder
-- usar INSERT ... ON DUPLICATE KEY UPDATE (upsert atomico) desde Go.
-- Requiere haber ejecutado antes: 03_ddl_playback_db.sql
-- ============================================================

USE playback_db;

ALTER TABLE historial_reciente
    ADD UNIQUE KEY uk_historial_usuario_clase (usuario_id_ref, clase_id_ref);
