-- ============================================================
-- Extiende vw_ficha_clase con los IDs de curso/escuela/semestre.
-- Antes solo traia los nombres (codigo_curso, escuela, anio+ciclo),
-- lo cual era suficiente para mostrar la ficha pero no para filtrar
-- el catalogo por ID desde el backend (paginacion con filtros
-- combinados por Semestre/Escuela/Curso/Docente).
-- Requiere haber ejecutado antes: 13_catalog_procedures_views.sql
-- ============================================================

USE catalog_db;

CREATE OR REPLACE VIEW vw_ficha_clase AS
SELECT
    cg.clase_id,
    cg.titulo,
    cg.unidad,
    cg.tema,
    cg.fecha_impartida,
    cg.url_video,
    cg.silabo_url,
    cg.duracion_segundos,
    c.curso_id,
    c.codigo      AS codigo_curso,
    c.nombre      AS nombre_curso,
    c.creditos,
    c.escuela_id,
    s.semestre_id,
    s.anio,
    s.ciclo,
    e.nombre      AS escuela,
    sc.seccion_id,
    sc.seccion,
    sc.horario,
    sc.catedratico_id_ref
FROM clase_grabada cg
JOIN seccion_curso sc ON sc.seccion_id = cg.seccion_id
JOIN curso c ON c.curso_id = sc.curso_id
JOIN semestre s ON s.semestre_id = sc.semestre_id
JOIN escuela e ON e.escuela_id = c.escuela_id;
