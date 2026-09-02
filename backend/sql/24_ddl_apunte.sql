USE playback_db;

CREATE TABLE apunte (
    apunte_id            INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id_ref       INT NOT NULL,
    clase_id_ref         INT NOT NULL,
    contenido_markdown   TEXT NOT NULL,
    fecha_creacion       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_apunte_usuario_clase (usuario_id_ref, clase_id_ref),
    INDEX idx_apunte_usuario_fecha (usuario_id_ref, fecha_actualizacion DESC)
) ENGINE=InnoDB;
