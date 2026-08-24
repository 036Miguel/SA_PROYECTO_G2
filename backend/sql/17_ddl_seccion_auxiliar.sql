-- ============================================================
-- Asignacion de Auxiliares a secciones — MySQL 8.0
-- Sin esto no habia forma de saber que Auxiliar apoya que seccion
-- (solo existia catedratico_id_ref, un unico dueño por seccion).
-- Requiere haber ejecutado antes: 12_ddl_catalog_db.sql
-- ============================================================

USE catalog_db;

CREATE TABLE seccion_auxiliar (
    seccion_id      INT NOT NULL,
    usuario_id_ref  INT NOT NULL,  -- referencia logica a identity_catalog_db.usuario
    PRIMARY KEY (seccion_id, usuario_id_ref),
    CONSTRAINT fk_sa_seccion FOREIGN KEY (seccion_id) REFERENCES seccion_curso(seccion_id)
) ENGINE=InnoDB;
