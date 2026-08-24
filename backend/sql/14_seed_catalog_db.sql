-- ============================================================
-- Datos de ejemplo para catalog_db (mismos 6 cursos que usa el
-- catalogo mock del frontend, para poder probar de inmediato).
-- NOTA: catedratico_id_ref = 1 es un ID de ejemplo; ajustalo al
-- usuario_id real de un catedratico en tu identity_catalog_db si
-- quieres que la referencia logica apunte a alguien real (no hay FK
-- fisica, asi que no falla aunque no exista, pero conviene ajustarlo).
-- Requiere haber ejecutado antes: 12_ddl_catalog_db.sql
-- ============================================================

USE catalog_db;

INSERT INTO escuela (nombre) VALUES ('Ciencias y Sistemas');

INSERT INTO semestre (anio, ciclo) VALUES (2024, '2');

INSERT INTO curso (nombre, codigo, creditos, escuela_id) VALUES
    ('Matemática Discreta', 'MADISC', 3, 1),
    ('Algoritmos y Estructuras de Datos', 'AED', 5, 1),
    ('Programación Orientada a Objetos', 'POO', 4, 1),
    ('Bases de Datos 1', 'BD1', 4, 1),
    ('Sistemas Operativos 1', 'SO1', 4, 1),
    ('Redes de Computadoras 1', 'RC1', 4, 1);

INSERT INTO seccion_curso (curso_id, semestre_id, catedratico_id_ref, seccion, horario) VALUES
    (1, 1, 1, 'A', 'Vie 07:00–10:00'),
    (2, 1, 1, 'A', 'Vie 07:00–10:00'),
    (3, 1, 1, 'A', 'Mar 14:00–16:00'),
    (4, 1, 1, 'B', 'Mar/Jue 09:00–10:30'),
    (5, 1, 1, 'A', 'Lun/Mié 07:00–08:30'),
    (6, 1, 1, 'C', 'Lun/Mié 10:30–12:00');

INSERT INTO clase_grabada (seccion_id, titulo, unidad, tema, fecha_impartida, url_video, duracion_segundos) VALUES
    (1, 'Matemática Discreta', 'Unidad 4', 'Teoría de Grafos', '2023-02-15', 'https://www.youtube.com/watch?v=IV1r79nFyzU', 156),
    (2, 'Algoritmos y Estructuras de Datos', 'Unidad 5', 'Grafos', '2024-03-22', 'https://www.youtube.com/watch?v=Df-sgxGzyTg', 654),
    (3, 'Programación Orientada a Objetos', 'Unidad 3', 'Patrones de Diseño', '2023-10-05', 'https://www.youtube.com/watch?v=DlphYPc_HKk', 1196),
    (4, 'Bases de Datos 1', 'Unidad 2', 'Álgebra Relacional', '2024-03-10', 'https://www.youtube.com/watch?v=yoeV4Ex8C8U', 560),
    (5, 'Introducción a los Sistemas Operativos', 'Unidad 3', 'Gestión de Memoria', '2024-02-14', 'https://www.youtube.com/watch?v=sBkpJdysm9k', 512),
    (6, 'Redes de Computadoras 1', 'Unidad 1', 'Modelo OSI', '2023-09-08', 'https://www.youtube.com/watch?v=BrqH4PVyYF4&list=PLomN84AdULIBcoI8Rb98dnompliIktJk9', 1389);

INSERT INTO etiqueta (nombre) VALUES
    ('Lógica'), ('Conjuntos'), ('Combinatoria'),           -- 1,2,3
    ('Algoritmos'), ('Grafos'), ('Árbol'),                 -- 4,5,6
    ('Java'), ('Patrones'), ('SOLID'),                     -- 7,8,9
    ('SQL'), ('ER'), ('Normalización'),                    -- 10,11,12
    ('SO'), ('Procesos'), ('Memoria'),                     -- 13,14,15
    ('TCP/IP'), ('Modelo OSI');                             -- 16,17

INSERT INTO clase_etiqueta (clase_id, etiqueta_id) VALUES
    (1,1), (1,2), (1,3),
    (2,4), (2,5), (2,6),
    (3,7), (3,8), (3,9),
    (4,10), (4,11), (4,12),
    (5,13), (5,14), (5,15),
    (6,16), (6,17);
