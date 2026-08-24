-- ============================================================
-- Correccion de mojibake (UTF-8 leido como Latin-1) en catalog_db
-- ============================================================
-- SINTOMA: nombres de curso/escuela, titulos/unidades/temas de clase
-- y etiquetas se ven como "IntroducciÃ³n" en vez de "Introducción".
--
-- CAUSA: los .sql de semilla se cargaron con un cliente `mysql` que
-- uso un charset distinto de utf8mb4 (tipico al correr
-- `docker exec -i mysql-db mysql -uroot -p... < archivo.sql` desde
-- una terminal de Windows sin `--default-character-set=utf8mb4`).
-- El texto UTF-8 correcto del archivo se interpreto byte-a-byte como
-- Latin-1 y luego se re-codifico como UTF-8 al guardarlo — quedo
-- "doblemente codificado" dentro de la columna.
--
-- FIX: revertir la doble codificacion es matematicamente reversible
-- SOLO SI se aplica exactamente una vez. Cada UPDATE trae un WHERE
-- ... LIKE '%Ã%' para que sea seguro re-correr este archivo sin
-- dañar filas que ya esten correctas (si no encuentra el patron
-- de corrupcion, no las toca).
--
-- Uso:
--   docker exec -i mysql-db mysql -uroot -prootpassword \
--     --default-character-set=utf8mb4 catalog_db < 20_fix_encoding_catalog_db.sql
-- ============================================================

USE catalog_db;

-- MySQL Workbench (y algunos clientes) traen "safe updates" activado
-- por defecto, que bloquea UPDATE/DELETE cuyo WHERE no referencia una
-- columna llave — aunque el WHERE exista, como aqui. Se desactiva solo
-- para esta sesion y se restaura al final del script.
SET SQL_SAFE_UPDATES = 0;

UPDATE escuela
SET nombre = CONVERT(CAST(CONVERT(nombre USING latin1) AS BINARY) USING utf8mb4)
WHERE nombre LIKE '%Ã%';

UPDATE curso
SET nombre = CONVERT(CAST(CONVERT(nombre USING latin1) AS BINARY) USING utf8mb4)
WHERE nombre LIKE '%Ã%';

UPDATE clase_grabada
SET titulo = CONVERT(CAST(CONVERT(titulo USING latin1) AS BINARY) USING utf8mb4)
WHERE titulo LIKE '%Ã%';

UPDATE clase_grabada
SET unidad = CONVERT(CAST(CONVERT(unidad USING latin1) AS BINARY) USING utf8mb4)
WHERE unidad LIKE '%Ã%';

UPDATE clase_grabada
SET tema = CONVERT(CAST(CONVERT(tema USING latin1) AS BINARY) USING utf8mb4)
WHERE tema LIKE '%Ã%';

UPDATE etiqueta
SET nombre = CONVERT(CAST(CONVERT(nombre USING latin1) AS BINARY) USING utf8mb4)
WHERE nombre LIKE '%Ã%';

-- El guion largo "–" (usado en horarios tipo "10:30–12:00") tambien
-- quedo doblemente codificado, pero con un patron distinto al de las
-- tildes: "â€”" en vez de "Ã..." (porque el guion ocupa 3 bytes en
-- UTF-8, no 2). Se detecta buscando 'â' en vez de 'Ã'.
UPDATE seccion_curso
SET horario = CONVERT(CAST(CONVERT(horario USING latin1) AS BINARY) USING utf8mb4)
WHERE horario LIKE '%â%';

SET SQL_SAFE_UPDATES = 1;

-- Verificacion rapida: no deberia devolver ninguna fila si todo quedo corregido.
SELECT 'escuela' AS tabla, nombre AS valor FROM escuela WHERE nombre LIKE '%Ã%'
UNION ALL
SELECT 'curso', nombre FROM curso WHERE nombre LIKE '%Ã%'
UNION ALL
SELECT 'clase_grabada.titulo', titulo FROM clase_grabada WHERE titulo LIKE '%Ã%'
UNION ALL
SELECT 'clase_grabada.unidad', unidad FROM clase_grabada WHERE unidad LIKE '%Ã%'
UNION ALL
SELECT 'clase_grabada.tema', tema FROM clase_grabada WHERE tema LIKE '%Ã%'
UNION ALL
SELECT 'etiqueta', nombre FROM etiqueta WHERE nombre LIKE '%Ã%'
UNION ALL
SELECT 'seccion_curso.horario', horario FROM seccion_curso WHERE horario LIKE '%â%';
