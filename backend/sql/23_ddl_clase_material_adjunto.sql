-- ============================================================
-- Fase 2 — Repositorio de Material Adjunto y Recursos de Lab
-- catalog_db (TypeScript) — MySQL 8.0
-- Guarda solo METADATA del archivo (nombre, extension, mime,
-- URL publica, tamano, version, contador de descargas). El
-- binario vive fuera de MySQL, en un bucket de Google Cloud
-- Storage (ver backend/api-gateway/src/storage/gcsClient.ts) —
-- ruta_almacenamiento paso de ser una ruta relativa en disco a
-- ser la URL publica completa del objeto en el bucket; se
-- mantiene el nombre de columna para no requerir una migracion
-- (ambas son solo un string opaco para catalog-service).
--
-- Los permisos ya quedan cubiertos por el GRANT ALL sobre
-- catalog_db.* aplicado en 16_grant_catalog_db.sql (MySQL
-- extiende ese privilegio a cualquier tabla nueva del esquema,
-- no hace falta un GRANT adicional por tabla).
-- ============================================================

USE catalog_db;

CREATE TABLE clase_material_adjunto (
    adjunto_id           INT AUTO_INCREMENT PRIMARY KEY,
    clase_id             INT NOT NULL,
    nombre_original      VARCHAR(255) NOT NULL,
    extension            VARCHAR(10) NOT NULL,
    mime_type            VARCHAR(100) NOT NULL,
    ruta_almacenamiento  VARCHAR(500) NOT NULL,
    tamano_bytes         INT NOT NULL,
    version              INT NOT NULL DEFAULT 1,
    subido_por           INT NOT NULL,  -- referencia logica a identity_catalog_db.usuario
    fecha_subida         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    contador_descargas   INT NOT NULL DEFAULT 0,
    CONSTRAINT fk_adjunto_clase FOREIGN KEY (clase_id)
        REFERENCES clase_grabada(clase_id) ON DELETE CASCADE
) ENGINE=InnoDB;
