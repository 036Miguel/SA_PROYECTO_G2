-- ============================================================
-- Usuario de aplicacion compartido por los 3 microservicios
-- (una sola instancia de MySQL en local, con 3 bases de datos
-- logicamente separadas — patron Database per Microservice a
-- nivel de esquema; en la nube puedes separarlas en instancias
-- distintas si lo requieres).
-- Se ejecuta AL FINAL, cuando las 3 bases ya existen.
-- Se debe de colocar la contraseña en el campo changeme
-- ============================================================

CREATE USER IF NOT EXISTS 'app_user'@'%' IDENTIFIED BY 'changeme';

GRANT ALL PRIVILEGES ON identity_catalog_db.* TO 'app_user'@'%';
GRANT ALL PRIVILEGES ON playback_db.*         TO 'app_user'@'%';
GRANT ALL PRIVILEGES ON analytics_db.*        TO 'app_user'@'%';

FLUSH PRIVILEGES;
