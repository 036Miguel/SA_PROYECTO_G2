-- ============================================================
-- Seed de politicas de cache — documenta los TTL que
-- analytics-service aplica en Redis (ver app/config/settings.py).
-- No es leido en tiempo de ejecucion por el microservicio (los TTL
-- reales se configuran via variables de entorno), sirve como registro
-- explicito de la politica para auditoria/documentacion.
-- Requiere haber ejecutado antes: 04_ddl_analytics_db.sql
-- ============================================================

USE analytics_db;

INSERT INTO politica_cache (patron_clave, ttl_segundos, descripcion) VALUES
    ('analytics:ranking_clases:*', 300, 'Ranking de clases mas vistas — se invalida ademas en cada nueva visualizacion o valoracion'),
    ('analytics:tendencias:*', 600, 'Temas en tendencia (epoca de examenes)');
