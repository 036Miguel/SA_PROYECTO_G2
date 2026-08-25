-- ============================================================
-- Otorga permisos sobre catalog_db al usuario de aplicacion
-- compartido (ver 05_create_app_user.sql).
-- ============================================================

GRANT ALL PRIVILEGES ON catalog_db.* TO 'app_user'@'%';
FLUSH PRIVILEGES;
