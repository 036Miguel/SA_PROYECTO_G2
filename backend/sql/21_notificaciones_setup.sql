-- ============================================================
-- Sistema de notificaciones por correo — soporte de datos
-- ============================================================
-- Las tablas plantilla_correo/notificacion/suscripcion ya existian
-- desde 01_ddl_identity_catalog_db.sql pero nunca se usaban. Esta
-- migracion:
--   1. Agrega la preferencia "avisos del sistema" (no es por curso,
--      asi que no encaja en `suscripcion`, que es per-usuario+curso).
--   2. Siembra las 3 plantillas que el servicio de notificaciones
--      necesita para poder mandar el primer correo.
-- ============================================================

USE identity_catalog_db;

ALTER TABLE usuario
    ADD COLUMN recibir_avisos_sistema TINYINT(1) NOT NULL DEFAULT 1;

INSERT INTO plantilla_correo (tipo, asunto_template, cuerpo_template) VALUES
    ('CONFIRMACION_REGISTRO', 'Bienvenido a AcademicaVOD, {{nombre}}', '<h2>Bienvenido, {{nombre}}!</h2><p>Tu cuenta en AcademicaVOD fue creada exitosamente con el correo <strong>{{correo}}</strong>.</p><p>Ya puedes iniciar sesion y explorar el catalogo de clases grabadas de tus cursos.</p>');
INSERT INTO plantilla_correo (tipo, asunto_template, cuerpo_template) VALUES
    ('NUEVA_CLASE', 'Nueva clase disponible: {{tituloClase}}', '<h2>Nueva clase publicada</h2><p>Hola {{nombre}}, se publico una nueva grabacion en <strong>{{nombreCurso}} ({{codigoCurso}})</strong>:</p><p><strong>{{tituloClase}}</strong> — {{unidad}}</p><p><a href="{{urlClase}}">Ver la clase</a></p><p><small>Puedes desactivar estas notificaciones para este curso desde tu Cuenta.</small></p>');
INSERT INTO plantilla_correo (tipo, asunto_template, cuerpo_template) VALUES
    ('AVISO_SISTEMA', '{{asunto}}', '<h2>{{asunto}}</h2><p>Hola {{nombre}},</p><p>{{mensaje}}</p><p><small>Equipo de AcademicaVOD</small></p>');
