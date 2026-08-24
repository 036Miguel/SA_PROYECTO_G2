-- ============================================================
-- Funciones y vistas para analytics_db — MySQL 8.0
-- Requiere haber ejecutado antes: 04_ddl_analytics_db.sql
-- ============================================================

USE analytics_db;

-- ---------- Funcion: calculo dinamico del promedio de valoracion ----------
-- Requisito del enunciado: "Funciones: para operaciones modulares
-- (ej. calculo dinamico del % de recomendacion academica)".
DELIMITER $$

CREATE FUNCTION fn_promedio_valoracion(p_clase_id BIGINT)
RETURNS DECIMAL(3,2)
DETERMINISTIC
READS SQL DATA
BEGIN
    DECLARE v_promedio DECIMAL(3,2);

    SELECT AVG(puntuacion) INTO v_promedio
    FROM valoracion
    WHERE clase_id_ref = p_clase_id;

    RETURN IFNULL(v_promedio, 0);
END$$

DELIMITER ;

-- ---------- Vista: ranking de clases (vistas totales + promedio) ----------
-- Requisito del enunciado: "Vistas: para simplificar la estructuracion
-- del catalogo y fichas de clases". Agrega automaticamente todas las
-- semanas registradas en metrica_visualizacion y delega el promedio
-- de valoracion a fn_promedio_valoracion().
CREATE OR REPLACE VIEW vw_ranking_clases AS
SELECT
    m.clase_id_ref,
    SUM(m.total_vistas) AS vistas_totales,
    fn_promedio_valoracion(m.clase_id_ref) AS promedio_valoracion
FROM metrica_visualizacion m
GROUP BY m.clase_id_ref;
