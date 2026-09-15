USE playback_db;

CREATE TABLE playlist (
    playlist_id          INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id_ref       INT NOT NULL,
    nombre               VARCHAR(120) NOT NULL,
    descripcion          VARCHAR(500) NOT NULL DEFAULT '',
    es_publica           TINYINT(1) NOT NULL DEFAULT 0,
    slug_publico         VARCHAR(80) NULL,
    fecha_creacion       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_playlist_slug (slug_publico),
    INDEX idx_playlist_usuario (usuario_id_ref, fecha_actualizacion DESC)
) ENGINE=InnoDB;

CREATE TABLE playlist_item (
    item_id          INT AUTO_INCREMENT PRIMARY KEY,
    playlist_id      INT NOT NULL,
    clase_id_ref     INT NOT NULL,
    orden            INT NOT NULL,
    fecha_agregado   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_item_playlist FOREIGN KEY (playlist_id)
        REFERENCES playlist(playlist_id) ON DELETE CASCADE,
    UNIQUE KEY uk_item_clase (playlist_id, clase_id_ref),
    INDEX idx_item_playlist_orden (playlist_id, orden)
) ENGINE=InnoDB;
