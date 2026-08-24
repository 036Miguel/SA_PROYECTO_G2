-- ============================================================
-- Soporte para OAuth 2.0 institucional (Google)
-- Las cuentas creadas via OAuth no tienen contrasena local
-- (hash_password queda NULL), por lo que la columna debe
-- permitir NULL. Se agrega tambien un indice unico sobre
-- (proveedor_oauth, oauth_sub) para no duplicar la misma
-- identidad externa si el usuario inicia sesion dos veces.
-- Requiere haber ejecutado antes: 01_ddl_identity_catalog_db.sql
-- ============================================================

USE identity_catalog_db;

ALTER TABLE usuario
  MODIFY hash_password VARCHAR(255) NULL;

ALTER TABLE usuario
  ADD UNIQUE KEY uk_usuario_oauth (proveedor_oauth, oauth_sub);
