# Manual de Uso del Sistema — YoUSAC

Proyecto 3 — Software Avanzado, USAC. Este manual documenta el uso funcional de la plataforma **YoUSAC** desplegada en GCP, y del sistema aliado **Academix Pass & CertiHub** con el que se integra mediante federación.

- **YoUSAC (plataforma principal):** `https://136.68.212.13.nip.io`
- **Observabilidad de Métricas (Grafana):** `https://136-111-80-205.nip.io/grafana/`
- **Observabilidad Centralizada de Logs y Auditoría (Kibana / Stack ELK):** `https://<OBS_VM_EXTERNAL_IP>/`
- **Academix Pass & CertiHub:** `https://sa-practica-202101927.vercel.app/`
- **Documentación Operativa Relacionada:** [Manual de Despliegue Completo (Fase 3 + Stack ELK)](Manual_Despliegue.md) · [Informe de Matriz SOLID y Trazabilidad](Informe_Matriz.md)

YoUSAC distingue cuatro roles: **Estudiante**, **Catedrático**, **Auxiliar** y **Administrador**. Cada uno ve un menú lateral distinto según sus permisos (RBAC).

---

## 1. Acceso al sistema

### 1.1 Inicio de sesión / Registro

![Login](../img/manual-uso/01-login.png)

El acceso está restringido a correos institucionales `@ingenieria.usac.edu.gt` o `@ing.usac.edu.gt`. Toda cuenta nueva se crea automáticamente con rol **Estudiante**; los roles adicionales (Catedrático, Auxiliar, Administrador) solo los asigna un Administrador desde el panel de Usuarios (ver sección 4.1).

---

## 2. Rol Estudiante

### 2.1 Catálogo de cursos

![Catálogo](../img/manual-uso/02-estudiante-catalogo.png)

Pantalla de entrada del Estudiante. Lista todos los cursos disponibles, con buscador por nombre o código. Al final de la página aparece la sección **"Grabaciones de grupos aliados"**, correspondiente a la federación con otros grupos del curso (ver sección 2.8).

### 2.2 Detalle de un curso

![Detalle de curso](../img/manual-uso/03-estudiante-detalle-curso.png)

Al entrar a un curso se listan sus unidades y las clases grabadas disponibles en cada una.

### 2.3 Reproductor de clase

![Reproductor](../img/manual-uso/04-estudiante-reproductor.webp)

Reproduce la grabación de la clase. El checkpoint de avance se guarda automáticamente (indicador "Checkpoint guardado automáticamente"), y el estudiante puede calificar la clase. Debajo del reproductor están el Cuaderno de Apuntes y el Foro de Dudas.

### 2.4 Cuaderno de Apuntes y Foro de Dudas

![Apuntes y Foro](../img/manual-uso/05-estudiante-apuntes-foro.png)

- **Cuaderno de apuntes:** editor en Markdown con vista previa en vivo. El botón **"Insertar marca"** ancla el apunte al segundo exacto del video (`[MM:SS]`); al hacer clic sobre esa marca en la vista previa, el reproductor salta a ese punto. Se puede exportar a `.md` o `.pdf`.
- **Foro de Dudas:** permite anclar una pregunta a un segundo exacto de la clase ("Anclada en 1:11").

### 2.5 Publicar y responder dudas

![Dudas publicadas](../img/manual-uso/06-estudiante-foro-dudas-publicadas.png)

Cada duda muestra el segundo donde fue anclada y un enlace **"Responder"**. El sistema valida que el segundo de anclaje esté dentro de la duración real de la clase ("Las marcas deben caer dentro de la duración de la clase"). Catedrático, Auxiliar o Administrador pueden marcar una respuesta como verificada (no capturado en esta sesión).

### 2.6 Playlists de repaso

![Detalle de playlist](../img/manual-uso/07-estudiante-playlist-detalle.png)

Desde el menú **Playlists**, el estudiante agrupa clases de distintos cursos en una lista propia, reordenable con las flechas ↑↓.

![Editar visibilidad](../img/manual-uso/08a-estudiante-playlist-editar-visibilidad.png)
![Enlace público](../img/manual-uso/08b-estudiante-playlist-publica-enlace.png)

Al editar una playlist se puede marcarla como **Pública**: el sistema genera un enlace único con slug (ej. `https://136.68.212.13.nip.io/p/data-zj3`) que cualquier estudiante con sesión institucional puede abrir en modo solo lectura, sin pertenecer a los cursos incluidos.

### 2.7 Analítica académica

![Analítica](../img/manual-uso/09-estudiante-analitica.png)

Muestra vistas por semana, clases más vistas (cacheadas en Redis), recomendaciones personalizadas (basadas en el historial de reproducción vía `analytics-service` + `playback-service` por gRPC) y clases en tendencia. Los paneles se alimentan solo cuando el estudiante tiene historial de reproducción; de lo contrario muestran el estado vacío ilustrado arriba.

### 2.8 Mis Asignaciones

![Asignaciones](../img/manual-uso/10-estudiante-asignaciones.png)

Panel con los cursos en los que el estudiante está inscrito y su estado académico ("Matriculado").

### 2.9 Federación: grabaciones de otros grupos

![Grabación externa federada](../img/manual-uso/27-estudiante-federacion-grabacion-externa.webp)

Una clase marcada **"Grabación Externa - Grupo 10"** proviene del catálogo de otro grupo del curso, consumido vía federación. Aun siendo un video externo, YoUSAC conserva localmente los apuntes, marcadores y el avance de reproducción del estudiante — el reproductor y los capítulos funcionan igual que con una clase propia.

---

## 3. Rol Catedrático / Auxiliar

Ambos roles comparten el mismo panel de gestión de sección (**"Mis Secciones"**); solo cambia la etiqueta de rol mostrada.

### 3.1 Inicio

![Inicio Catedrático](../img/manual-uso/11-catedratico-inicio.png)

Agrega al menú del Estudiante la opción **Mis Secciones**, para administrar las secciones donde el usuario es catedrático titular o auxiliar asignado.

### 3.2 Mis Secciones

![Mis Secciones vacío](../img/manual-uso/12-catedratico-mis-secciones-vacio.png)

Si el usuario no tiene ninguna sección asignada todavía, el panel queda vacío hasta que un Administrador lo asigne (ver sección 4.3).

![Mis Secciones con datos](../img/manual-uso/19-auxiliar-mis-secciones.png)

Una vez asignado, cada tarjeta muestra el curso, la sección, la cantidad de estudiantes y el horario.

### 3.3 Detalle de sección

![Detalle de sección](../img/manual-uso/20-auxiliar-detalle-seccion.png)

Lista las clases de la sección, con pestañas **Clases** / **Estudiantes**, y el botón **Contenido** por clase para gestionar capítulos y material adjunto.

### 3.4 Gestión de capítulos y material adjunto

![Contenido: capítulos y material](../img/manual-uso/21-auxiliar-contenido-capitulos-material.png)

- **Capítulos:** se crean con un título y un segundo de inicio (debe ser menor a la duración total de la clase). Segmentan el video en el reproductor del estudiante.
- **Material Adjunto:** botón **"Subir archivo"** para anexar recursos descargables a la clase.

![Capítulo creado](../img/manual-uso/22-auxiliar-capitulo-creado.png)

Al agregar un capítulo, el sistema confirma **"Capítulo creado exitosamente"** y lo deja listado con su marca de tiempo.

> **Limitación conocida (sin captura):** durante esta sesión, la subida de material adjunto no completó correctamente en el ambiente desplegado. Queda documentada la interfaz, pero el flujo de subida debe validarse aparte antes de la entrega.

---

## 4. Rol Administrador

### 4.1 Inicio y gestión de Usuarios

![Inicio Admin](../img/manual-uso/13-admin-inicio.png)

El Administrador ve tres opciones adicionales en el menú: **Usuarios**, **Catálogo Académico** y **Catálogo de Clases**.

![Gestión de Usuarios](../img/manual-uso/14-admin-usuarios.png)

Permite buscar usuarios por correo o nombre, ver su rol actual y estado (Activo/Suspendido), cambiar su rol o suspender la cuenta. También permite enviar un aviso del sistema a todos los usuarios activos.

### 4.2 Catálogo Académico — Escuelas

![Catálogo Académico](../img/manual-uso/15-admin-catalogo-academico-escuelas.png)

Pestañas **Escuelas / Cursos / Semestres / Secciones** para administrar la estructura académica completa del sistema.

### 4.3 Catálogo Académico — Secciones y asignación de personal

![Secciones](../img/manual-uso/16-admin-catalogo-academico-secciones.png)

Lista todas las secciones existentes con su catedrático titular y horario. Desde aquí se crean nuevas secciones (asignando curso, semestre, letra de sección, horario y catedrático titular) y se asigna un **Auxiliar** a una sección ya existente mediante el panel derecho.

![Auxiliar asignado](../img/manual-uso/17-admin-asignar-auxiliar.png)

Tras seleccionar la sección, buscar al usuario y presionar **Asignar**, el sistema confirma **"Auxiliar asignado"**.

### 4.4 Catálogo de Clases — Carga masiva CSV

![Carga masiva CSV](../img/manual-uso/18-admin-catalogo-clases-carga-csv.png)

Permite registrar en lote las grabaciones de semestres anteriores mediante un archivo `.csv`. Cada fila requiere el `seccion_id` de una sección ya existente; las columnas obligatorias son `seccion_id`, `titulo` y `url_video`. Cada fila se inserta invocando el procedimiento almacenado `sp_registrar_clase` (no un `INSERT` directo), y las filas con errores no detienen el resto del archivo — se reportan al final.

---

## 5. Academix Pass & CertiHub (sistema aliado)

Sistema externo con el que YoUSAC se integra vía `academix-service` para talleres, reservas y certificación digital. Sitio: `https://sa-practica-202101927.vercel.app/`.

### 5.1 Catálogo de eventos

![Catálogo de eventos](../img/manual-uso/29a-academix-catalogo-eventos.png)

Lista talleres, conferencias, laboratorios y certificaciones vinculados a los cursos de YoUSAC, con cupos disponibles y prerrequisitos por evento.

### 5.2 Reservar cupo

![Reservar cupo](../img/manual-uso/29b-academix-reservar-cupo.png)

Flujo de 4 pasos (Elegir evento → Datos → Cola → Ticket). Las reservas se procesan de forma asíncrona mediante un *Message Broker* (Kafka) para garantizar consistencia bajo alta concurrencia; el panel lateral muestra el estado en vivo de los servicios SOA (Talleres, Reservas, Certificados, Message Broker).

### 5.3 Verificar diploma digital

![Verificar diploma](../img/manual-uso/29c-academix-verificar-diploma.png)

Portal público (sin necesidad de sesión) para verificar la autenticidad de un diploma mediante su hash SHA-256 o su ID. Cada diploma se firma digitalmente con claves RSA-4096 de la CA de YoUSAC, y la verificación de revocación se hace en tiempo real vía CRL/OCSP.

### 5.4 Integración dentro de YoUSAC

El frontend de YoUSAC incluye un bloque **"Talleres y eventos de Academix"** dentro de cada clase (no federada) y un enlace **"Mis reservas de Academix"** en la página de Cuenta del Estudiante, pensados para mostrar talleres vinculados al curso sin salir de la plataforma.

> **Limitación conocida (sin captura):** en el ambiente desplegado probado inicialmente, ninguno de los dos puntos de integración se renderizó (ni el bloque de talleres en la clase, ni el enlace en Cuenta), pese a que el código del frontend los contempla sin condiciones bloqueantes evidentes. Se documenta como pendiente de verificación por el equipo — puede deberse a la conexión del `academix-service` con el backend de Academix Pass & CertiHub en este ambiente específico.

### 5.5 Perfil de Cuenta (`/cuenta`), Mis Reservas (`/mis-reservas-academix`) y Billetera de Certificaciones (`/mis-certificaciones-academix`)

![Perfil y Cuenta del Estudiante](../img/manual-uso/24-estudiante-cuenta-perfil.png)

Dentro de la sección **Mi Cuenta (`/cuenta`)** y los flujos integrados con `academix-service` (Go gRPC `:50055`) y `certificates` (Python/FastAPI `:3004`), el Estudiante dispone de las siguientes capacidades nativas:

1. **Registro de Carné Universitario (`RF-065`):**
   - Para solicitar reservas en Academix desde YoUSAC, el estudiante debe tener su número de carné configurado en `perfil_estudiante.carnet` desde la página **Mi Cuenta (`/cuenta`)**.
   - Si intenta reservar sin carné registrado, el sistema responde `422 Unprocessable Entity` e invita al estudiante a completarlo en `/cuenta`.
2. **Reserva en un clic y Seguimiento (`RF-066`, `RF-067`, `RF-068`):**
   - Desde la vista de detalle de curso (`/catalogo/curso/:cursoId`) o de clase propia (`/clase/:claseId`), el bloque **Talleres y eventos de Academix** muestra los talleres cuyo `curso_codigo` coincide con el código del curso (`MADISC`, `AED`, `POO`, `BD1`, `SO1`, `RC1`).
   - Al pulsar **Reservar cupo**, el sistema envía una cabecera `Idempotency-Key` y firma un JWT efímero `HS256` (`sub = carné`), encolando la orden en RabbitMQ (`reservas.solicitudes`) y devolviendo un `trackingId` en estado `pendiente`.
   - La interfaz consulta automáticamente el estado hasta mostrar el ticket confirmado (`ticketId` + `codigoValidacion`) o el motivo de rechazo; todas las solicitudes pueden consultarse en **Mis Reservas de Academix (`/mis-reservas-academix`)** con sus estados `pendiente`, `confirmada`, `rechazada` o `asistida`.
3. **Check-in de Personal y Emisión en CertiHub (`RF-070`, `RF-071`):**
   - Durante el evento, el personal valida el `ticketId` y `codigoValidacion` en la vista de check-in (`POST /api/reservations/checkin` con `X-Staff-Key`).
   - Mediante el patrón **Outbox Transaccional** en PostgreSQL y la cola durable `asistencias.registradas` en RabbitMQ, el microservicio `certificates` emite el diploma digital en `≤ 10 s` únicamente para reservas con asistencia comprobada.
4. **Billetera de Certificaciones y Descarga de Diploma PDF (`RF-072`, `RF-073`, `RF-074`):**
   - En **Billetera de Certificaciones (`/mis-certificaciones-academix`)**, el estudiante visualiza todos sus diplomas emitidos por CertiHub con `diplomaId` (`ACX-AAAA-DIP-NNNNN`), título del taller, curso asociado, créditos, fechas de emisión/expiración, código de autenticidad (`XXXX-XXXX-XXXX-XXXX`) y estado (`valido`, `revocado` o `expirado`).
   - Al pulsar **Descargar PDF**, YoUSAC transmite el archivo en tiempo real (`GET /api/academix/certificados/:certificadoId/pdf` vía gRPC Server-Streaming desde `academix-service`), generado con `ReportLab` e incluyendo firma `HMAC-SHA256` y **código QR** hacia el portal público de verificación (`https://sa-practica-202101927.vercel.app/?codigo=<codigo>`).

---

## 6. Observabilidad (Grafana)

![Dashboards disponibles](../img/manual-uso/28a-grafana-listado-dashboards.png)

La carpeta **"Academix Pass & CertiHub"** en Grafana (`https://136-111-80-205.nip.io/grafana/`) agrupa dos dashboards con tags `academix` / `practica-10`:

### 6.1 Infraestructura

![Dashboard Infraestructura](../img/manual-uso/28b-grafana-dashboard-infraestructura.png)

Métricas de los pods de Kubernetes del clúster: pods por fase (Failed/Pending/Running), pods listos, réplicas disponibles vs. deseadas por servicio (`catalog`, `postgres`, `rabbitmq`, `reservations`, `worker`).

### 6.2 Negocio y Colas

![Dashboard Negocio y Colas](../img/manual-uso/28c-grafana-dashboard-negocio-colas.png)

Métricas de negocio del flujo de reservas: tickets emitidos por segundo, resultado por estado (confirmada/rechazada), tickets en el rango del tablero y longitud de la cola de mensajería.

### 6.3 Observabilidad Centralizada de Logs y Auditoría (Stack ELK / Kibana)

Además de las métricas en Grafana, la Fase 3 incorpora una instancia dedicada **`obs-vm`** (`e2-standard-2`) que ejecuta **Elasticsearch 8.15.0**, **Logstash 8.15.0** (`:5044` TLS) y **Kibana 8.15.0** detrás de **Nginx (`:443` TLS + Basic Auth)**, recolectando los logs de todos los pods de GKE Autopilot (`yousac`), K3s (`academix`) y VMs mediante **Filebeat 8.15.0**:

- **Dashboard *"YoUSAC + Academix — Operación y Seguridad"*:**
  - **Filtro interactivo por severidad (`log.level`):** permite filtrar en tiempo real eventos `INFO`, `WARN` y `ERROR`.
  - **Panel de Intentos de Acceso No Autorizados (`RF-077`, `RF-078`):** grafica y tabula intentos de login fallidos (`login_failed`), accesos denegados (`access_denied` 401/403) y rechazos de llaves de integración (`integration_token_rejected`, `staff_key_rejected`) detallando IP real del cliente (`source.ip`), correo (`user.email`) y motivo (`event.reason`).
  - **Rastreo Distribuido por `correlation_id` (`RF-079`):** al buscar el `correlation_id` de una reserva en **Discover**, se visualiza la traza completa cruzando `api-gateway` → `academix-service` → `reservations` → `worker` → `certificates`.
  - **Políticas de Retención ILM (`RNF-41`):** rotación y purga automática a los **7 días** para índices operativos (`yousac-logs-*`, `academix-logs-*`) y a los **30 días** para el índice de auditoría (`audit-*`).
  - Para los procedimientos detallados de aprovisionamiento con Terraform, configuración con Ansible y verificación del Stack ELK, consulte el [Manual de Despliegue Completo](Manual_Despliegue.md).

---

## 7. Resumen de accesos por rol

| Rol | Acceso exclusivo en el menú |
| :--- | :--- |
| Estudiante | Catálogo, Asignaciones, Analítica, Playlists, Cuenta |
| Catedrático / Auxiliar | Todo lo anterior + **Mis Secciones** (gestión de capítulos y material adjunto) |
| Administrador | Todo lo anterior + **Usuarios**, **Catálogo Académico**, **Catálogo de Clases** |
