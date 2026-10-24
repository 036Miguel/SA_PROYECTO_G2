<div align="center">

**Universidad de San Carlos de Guatemala**
**Facultad de Ingeniería**
**Escuela de Ciencias y Sistemas**

Software Avanzado · Laboratorio
Segundo Semestre 2026

---

# YoUSAC
### Plataforma de Video Bajo Demanda Académico, Cloud-Native y Federada

*Arquitectura de microservicios en GKE · Infraestructura como Código · Federación de catálogos*

</div>

---

## Índice
1. Introducción
2. Requerimientos del sistema
3. Modelo de Casos de Uso (UML)
4. Vista de Arquitectura (Modelo 4+1 vistas de Krutchten) 
5. Diagrama de Arquitectura de Alto Nivel / Bloques General
6. Matriz de Decisiones Técnicas (Qué, Por qué y Para qué)
7. Matriz SOLID — Módulos de Federación e Integración
8. Conclusiones
9. Documentación Operativa y Manuales de Fase 3:
   - [Manual de Despliegue Completo (Fase 3 + Stack ELK)](docs/Manual_Despliegue.md)
   - [Manual de Uso del Sistema (YoUSAC + Academix + Observabilidad)](docs/MANUAL_DE_USO.md)
   - [Informe de Matriz SOLID, Patrones de Diseño y Trazabilidad](docs/Informe_Matriz.md)
   - [Informe Técnico del Pipeline CI/CD](docs/Informe_Técnico.md)
   - [Especificación de API de Federación v1](docs/Federacion_Api.md)



---

## Introducción

Las clases grabadas de una facultad se concentran en picos de demanda (exámenes, entregas) y mezclan servicios con necesidades muy distintas: autenticación, catálogo, reproducción y analítica. Un sistema monolítico obliga a escalar todo a la vez y hace que una falla en un módulo afecte a todos.

**YoUSAC** resuelve esto con microservicios independientes en Node.js, Go y Python que se comunican por gRPC detrás de un API Gateway, cada uno con su propia base de datos en Cloud SQL. Se despliega en **GKE** con réplicas, límites de recursos, sondas de salud, Ingress con HTTPS y Redis persistente. Toda la infraestructura se crea con **Terraform**, se configura con **Ansible** y se publica con un pipeline de **GitHub Actions** (tests, build, push a GHCR y despliegue).

El proyecto incorpora capítulos de video, material adjunto en Cloud Storage y un recomendador por popularidad y valoración. Además, se **federa** con el catálogo del Grupo 10: el buscador muestra grabaciones locales y externas con su origen y las reproduce de forma transparente. Convive con el proyecto *Academix Pass & CertiHub*, que comparte el mismo enfoque de infraestructura como código.


---


# Requerimientos del sistema 
### Requerimientos Funcionales (RF) 
Listado formal, numerado y priorizado de todas las funciones de la plataforma. 

## CU1: Gestión de Identidad y Permisos (RBAC)

| No. RF | Descripción | Actores Involucrados |
| :--- | :--- | :--- |
| **RF-001** | El sistema debe restringir el registro y acceso exclusivamente a correos con dominio `@ingenieria.usac.edu.gt` o `@ing.usac.edu.gt`. | Estudiante, Personal Académico, Admin |
| **RF-002** | La plataforma debe permitir la autenticación delegada mediante el protocolo **OAuth 2.0** institucional. | Estudiante, Personal Académico |
| **RF-003** | El sistema debe gestionar sesiones seguras utilizando **JWT** y **Session Cookies** con marcas *HttpOnly* y *Secure*. | Todos los actores |
| **RF-004** | Se debe implementar un control de acceso basado en roles (**RBAC**) que distinga entre Estudiante, Catedrático, Auxiliar y Administrador. | Administrador de TI |
| **RF-005** | El sistema debe ejecutar **Triggers** de base de datos para realizar auditorías automáticas ante cualquier cambio en credenciales o permisos. | Sistema (DB) |

---

## CU2: Exploración y Visualización de Clases (VOD)

| No. RF | Descripción | Actores Involucrados |
| :--- | :--- | :--- |
| **RF-006** | El sistema debe ofrecer una búsqueda avanzada con filtros por Semestre, Año, Escuela, Curso, Catedrático y Temas específicos. | Estudiante, Personal Académico |
| **RF-007** | La plataforma debe mostrar una ficha técnica detallada de cada clase, incluyendo unidad, fecha, sílabo y lista de docentes. | Estudiante |
| **RF-008** | El sistema debe permitir la visualización de grabaciones de clases de semestres anteriores para facilitar el repaso académico. | Estudiante |
| **RF-009** | El sistema debe utilizar **Vistas (Views)** de base de datos para estructurar y presentar el catálogo de clases de forma eficiente. | Sistema (Backend) |
| **RF-010** | El Administrador de TI debe poder realizar la **carga masiva** de datos académicos mediante archivos planos **CSV**. | Administrador de TI |

---

## CU3: Control de Avance y Checkpoints

| No. RF | Descripción | Actores Involucrados |
| :--- | :--- | :--- |
| **RF-011** | El sistema debe registrar el progreso de visualización (segundo/minuto exacto) ligado a la cuenta institucional del estudiante. | Estudiante |
| **RF-012** | La plataforma debe permitir la reanudación inmediata del video desde el último **checkpoint** almacenado. | Estudiante |
| **RF-013** | El sistema debe emplear **Procedimientos Almacenados** para la actualización de marcas de tiempo y datos de avance. | Sistema (Go/DB) |
| **RF-014** | El estudiante debe tener acceso a un historial de reproducción reciente para navegar rápidamente entre clases consultadas. | Estudiante |

---

## CU4: Analítica de Tendencias y Recomendaciones

| No. RF | Descripción | Actores Involucrados |
| :--- | :--- | :--- |
| **RF-015** | El microservicio debe calcular y mostrar las clases más vistas por semana y los temas de tendencia en épocas de exámenes. | Estudiante, Personal Académico |
| **RF-016** | El sistema debe implementar una capa de caché con **Redis (TTL)** para optimizar las consultas frecuentes de tendencias y catálogo. | Sistema (Python/Redis) |
| **RF-017** | La plataforma debe generar un ranking de las clases mejor valoradas por la comunidad estudiantil. | Estudiante |
| **RF-018** | Se deben utilizar **Funciones** en la base de datos para el cálculo dinámico del porcentaje de recomendación académica. | Sistema (DB) |

---

## CU5: Sistema de Notificaciones Automáticas

| No. RF | Descripción | Actores Involucrados |
| :--- | :--- | :--- |
| **RF-019** | El sistema debe enviar correos automáticos de confirmación de registro a la cuenta institucional del usuario. | Sistema |
| **RF-020** | La plataforma debe notificar automáticamente vía correo la publicación de nuevas clases grabadas de los cursos inscritos del estudiante. | Estudiante |
| **RF-021** | El sistema debe emitir avisos generales y alertas de mantenimiento a toda la comunidad universitaria mediante correo electrónico. | Administrador de TI |

---

## CU6: Sistema de Generación de Clases y Carga Masiva

| No. RF | Descripción | Actores Involucrados |
| :--- | :--- | :--- |
| **RF-022** | El sistema debe permitir la creación individual de nuevos cursos en la plataforma. | Administrador de TI |
| **RF-023** | El sistema debe permitir la carga masiva de cursos en lote a partir de archivos externos (carga masiva). | Administrador de TI |
| **RF-024** | El sistema debe permitir realizar la asignación y vinculación de Catedráticos y Auxiliares a sus cursos designados. | Administrador de TI |
| **RF-025** | El sistema debe permitir la creación y publicación del contenido detallado de las clases (grabaciones, recursos, etc.). | Catedrático |
| **RF-026** | El sistema debe permitir la asignación y matriculación manual de estudiantes a un curso específico. | Auxiliar |
| **RF-027** | El sistema debe permitir definir la estructura académica base mediante la creación de Escuelas, Secciones y Semestres. | Administrador de TI |
| **RF-028** | El sistema debe permitir al Catedrático titular asignar **etiquetas temáticas** a una clase al momento de crearla o editarla, para alimentar el filtrado por Temas del catálogo (RF-006). | Catedrático |
| **RF-029** | El sistema debe **normalizar y deduplicar** las etiquetas recibidas, descartando espacios sobrantes y valores vacíos, y reutilizar las ya registradas en el catálogo general de etiquetas sin generar duplicados. | Sistema (DB) |
| **RF-030** | El sistema debe **detectar automáticamente la duración real** de la grabación a partir del enlace de video proporcionado, autocompletando el campo correspondiente y permitiendo su captura manual cuando la detección no sea posible. | Catedrático, Sistema (Backend) |

---

## CU7: Segmentación de Clases por Capítulos Temáticos (Video Chapters)

| No. RF | Descripción | Actores Involucrados |
| :--- | :--- | :--- |
| **RF-031** | El sistema debe permitir al **Catedrático titular** o al **Auxiliar** de la sección dividir una clase grabada en capítulos temáticos, definiendo título, marca de tiempo de inicio en segundos y orden de navegación. | Catedrático, Auxiliar |
| **RF-032** | El sistema debe validar que la marca de tiempo de inicio de un capítulo sea un entero mayor o igual a **0** y estrictamente menor a la **duración total** de la grabación. | Sistema (Backend) |
| **RF-033** | El sistema debe rechazar la creación de capítulos duplicados dentro de una misma clase, tanto por **orden** como por **marca de tiempo de inicio**. | Sistema (Backend) |
| **RF-034** | El sistema debe permitir editar el título, la marca de tiempo y el orden de un capítulo existente, así como eliminarlo, conservando las restricciones de unicidad. | Catedrático, Auxiliar |
| **RF-035** | La plataforma debe presentar al estudiante una **barra de reproducción segmentada** visualmente, con un marcador por capítulo posicionado proporcionalmente sobre la duración total de la clase. | Estudiante |
| **RF-036** | El sistema debe ofrecer un **menú interactivo de salto rápido** que reposicione el reproductor en el segundo exacto de inicio del capítulo seleccionado, sin recargar el video. | Estudiante |
| **RF-037** | El sistema debe eliminar automáticamente los capítulos asociados cuando se elimine la clase grabada, mediante **integridad referencial en cascada** en la base de datos. | Sistema (DB) |
| **RF-038** | Las operaciones de gestión y consulta de capítulos deben exponerse internamente mediante **gRPC** sobre contratos Protocol Buffers, sin exposición REST directa del microservicio. | Sistema (Backend) |
| **RF-039** | El panel de gestión debe mostrar la duración registrada de la clase y **bloquear el envío** de un capítulo cuyo tiempo de inicio la iguale o exceda, notificando la restricción antes de llegar al servidor. | Catedrático, Auxiliar |

---

## CU8: Repositorio de Material Adjunto y Recursos de Laboratorio

| No. RF | Descripción | Actores Involucrados |
| :--- | :--- | :--- |
| **RF-040** | El sistema debe permitir al **Catedrático titular** o al **Auxiliar** de la sección adjuntar a una clase presentaciones, guías en PDF y código fuente de laboratorio. | Catedrático, Auxiliar |
| **RF-041** | El sistema debe aceptar únicamente archivos cuya extensión pertenezca a una **lista blanca** (`.pdf`, `.zip`, `.py`, `.go`, `.sql`, `.md`, `.txt`, `.pptx`, `.docx`), rechazando cualquier otra antes de persistir el archivo. | Sistema (Backend) |
| **RF-042** | El sistema debe verificar que el **tipo MIME** declarado del archivo corresponda a su extensión, bloqueando ejecutables o binarios disfrazados. | Sistema (Backend) |
| **RF-043** | El sistema debe rechazar todo archivo que exceda el tamaño máximo permitido de **50 MB**. | Sistema (Backend) |
| **RF-044** | El sistema debe **versionar automáticamente** los materiales: al subir un archivo con el mismo nombre original sobre la misma clase, se registra como una versión nueva incremental sin sobrescribir la anterior. | Catedrático, Auxiliar |
| **RF-045** | El sistema debe permitir a cualquier usuario autenticado descargar el material adjunto de una clase, entregando el archivo con su **nombre original**. | Estudiante, Personal Académico |
| **RF-046** | El sistema debe llevar un **contador de descargas por archivo**, incrementándolo en cada descarga efectiva como métrica de uso del recurso. | Sistema (DB) |
| **RF-047** | El sistema debe almacenar el **binario del archivo en un volumen de disco dedicado** y persistir únicamente su metadata en la base de datos del catálogo, sin exponer nunca la ruta física al cliente. | Sistema (Backend) |
| **RF-048** | El sistema debe permitir al Catedrático titular o al Auxiliar de la sección eliminar un material adjunto previamente publicado. | Catedrático, Auxiliar |
| **RF-049** | El sistema debe aplicar la validación de extensión, tipo MIME y tamaño en **dos niveles independientes** (API Gateway y microservicio de catálogo), descartando el binario huérfano si la validación de negocio rechaza el archivo. | Sistema (Backend) |
| **RF-050** | El sistema debe resolver la ruta de descarga verificando que el archivo quede **dentro del directorio de almacenamiento autorizado**, bloqueando intentos de recorrido de directorios (*path traversal*). | Sistema (Backend) |

---

## CU9: Cuaderno de Apuntes Markdown con Marcadores de Tiempo

| No. RF | Descripción | Actores Involucrados |
| :--- | :--- | :--- |
| **RF-051** | La plataforma debe ofrecer al estudiante un **editor lateral integrado al reproductor** con soporte de **Markdown enriquecido**: encabezados, listas, bloques de código con resaltado de sintaxis y fórmulas. | Estudiante |
| **RF-052** | El sistema debe permitir **insertar una marca de tiempo `[MM:SS]`** en el apunte mediante atajo de teclado o botón, tomando automáticamente el segundo actual de la reproducción. | Estudiante |
| **RF-053** | Al hacer clic sobre una marca de tiempo dentro del apunte, el reproductor debe **saltar al segundo exacto** indicado, sin recargar el video. | Estudiante |
| **RF-054** | El sistema debe **guardar el apunte ligado al par (estudiante, clase)**, conservando íntegro el contenido Markdown redactado. | Estudiante |
| **RF-055** | El sistema debe **recuperar automáticamente** el apunte previo del estudiante al reabrir la clase en el reproductor. | Estudiante |
| **RF-056** | El sistema debe mantener **un único apunte vigente por estudiante y clase**, actualizándolo en cada guardado mediante una restricción de unicidad en la base de datos. | Sistema (DB) |
| **RF-057** | La plataforma debe ofrecer al estudiante un listado **«Mis Apuntes»** con las clases en las que posee notas, ordenado por fecha de última modificación. | Estudiante |
| **RF-058** | El sistema debe permitir al estudiante **eliminar** un apunte de su propiedad. | Estudiante |
| **RF-059** | El sistema debe **validar las marcas de tiempo** contenidas en el apunte, verificando el formato `[MM:SS]` o `[HH:MM:SS]` y que el valor no exceda la duración de la grabación. | Sistema (Go) |
| **RF-060** | El sistema debe **aislar los apuntes por estudiante**: ningún usuario puede leer, modificar ni eliminar apuntes que no le pertenezcan. | Sistema (Backend) |
| **RF-061** | Las operaciones de gestión de apuntes deben exponerse internamente mediante **gRPC** sobre contratos Protocol Buffers, sin exposición REST directa del microservicio. | Sistema (Backend) |
| **RF-062** | El sistema debe permitir al estudiante **exportar** sus apuntes a un archivo **`.md`** o a **PDF**. | Estudiante |

---

## CU10: Cronjobs Automatizados de Mantenimiento y Analítica

| No. RF | Descripción | Actores Involucrados |
| :--- | :--- | :--- |
| **RF-063** | El sistema debe purgar automáticamente, de forma periódica, las sesiones vencidas o revocadas de la base de datos de identidad. | Sistema |
| **RF-064** | El sistema debe recalcular de forma proactiva (sin esperar la petición de un usuario) el ranking de clases y las tendencias, manteniendo el cache de analítica siempre caliente. | Sistema |
| **RF-065** | El sistema debe enviar periódicamente un correo de repaso a la comunidad, destacando las clases mejor valoradas del catálogo. | Sistema |

---

## CU10, CU11, CU12 y CU13 (Fase 3): Integración Nativa YoUSAC ↔ Academix Pass & CertiHub y Observabilidad Centralizada (Stack ELK)

> **Nota de armonización:** Los códigos `RF-063` a `RF-065` de la sección anterior documentan los *CronJobs* de mantenimiento de YoUSAC, mientras que la siguiente tabla recoge la serie completa **`RF-063` a `RF-079`** de la especificación de **Integración Nativa YoUSAC ↔ Academix Pass & CertiHub + Stack ELK**, seguida de los requerimientos base del sistema satélite (`RF-AP-01` a `RF-AP-11`).

| No. RF | Descripción | Actores Involucrados |
| :--- | :--- | :--- |
| **RF-063** | **[YoUSAC + Academix]** La vista de curso (`/catalogo/curso/:cursoId`) y la de clase (`/clase/:claseId`) deben listar los eventos de Academix cuyo **`curso_codigo`** coincide con `curso.codigo` de YoUSAC (`MADISC`, `AED`, `POO`, `BD1`, `SO1`, `RC1`), ocultando el bloque en clases federadas externas (`origen.tipo = 'EXTERNA'`). | Estudiante, Catedrático, Auxiliar |
| **RF-064** | **[YoUSAC]** Cada evento listado debe mostrar **título, categoría, ponente, fecha, hora, duración, ubicación, créditos y cupos disponibles**, consultados vía `academix-service` (**gRPC `:50055`**) con caché en **Redis**. | Estudiante |
| **RF-065** | **[YoUSAC]** El sistema debe permitir reservar únicamente al rol **Estudiante** con **carné registrado** en `perfil_estudiante.carnet`; sin carné, responde `422 Unprocessable Entity` (`FAILED_PRECONDITION`) y la interfaz solicita completarlo en `/cuenta`. | Estudiante, Sistema (Go) |
| **RF-066** | **[YoUSAC + Academix]** El estudiante debe poder solicitar una reserva con un botón (`POST /api/academix/reservas`), firmando un **JWT de integración HS256** (`sub = carné`), encolando la orden en **RabbitMQ** (`reservas.solicitudes`) y recibiendo un **`trackingId`** con estado `pendiente` (`202 Accepted`). | Estudiante, Sistema (Go/Backend) |
| **RF-067** | **[YoUSAC]** La interfaz debe consultar el estado de la reserva (`GET /api/academix/reservas/:trackingId`) hasta alcanzar un estado final y mostrar el **ticket digital** (`ticketId` + `codigoValidacion`) o el motivo de rechazo (`motivoRechazo`). | Estudiante, Sistema (Frontend/Go) |
| **RF-068** | **[YoUSAC]** El estudiante debe poder visualizar en su perfil (`/mis-reservas-academix`) todas sus reservas de Academix con su estado vigente (`pendiente`, `confirmada`, `rechazada` o `asistida`). | Estudiante |
| **RF-069** | **[Academix]** Un doble clic o un reintento sobre el mismo evento no debe generar dos reservas (**idempotencia** mediante cabecera **`Idempotency-Key`**, restricción única `(estudiante_id_ref, idempotency_key)` y rechazo `409 Conflict` ante reserva activa duplicada). | Sistema (Backend/DB) |
| **RF-070** | **[Academix]** El personal del evento debe poder registrar la asistencia (`POST /api/reservations/checkin` autenticado con **`X-Staff-Key`** en tiempo constante) validando el `ticketId` y `codigoValidacion` en la página de check-in. | Personal Académico, Administrador de TI |
| **RF-071** | **[Academix]** **CertiHub** (`certificates` en Python/FastAPI `:3004`) debe emitir el certificado en estado `valido` al registrarse la asistencia mediante el **Outbox Transaccional** en PostgreSQL y la cola durable `asistencias.registradas` en RabbitMQ; una reserva sin asistencia nunca genera certificado. | Sistema (Python/DB) |
| **RF-072** | **[YoUSAC]** La **Billetera de Certificaciones** (`/mis-certificaciones-academix`) debe listar los certificados del estudiante mostrando diploma (`ACX-AAAA-DIP-NNNNN`), evento, curso, fechas de emisión y expiración, créditos y estado (`valido`, `revocado` o `expirado`). | Estudiante |
| **RF-073** | **[YoUSAC + Academix]** El estudiante debe poder descargar el **PDF** de cada certificado (`GET /api/academix/certificados/:id/pdf`) por **gRPC Server-Streaming**, generado con **ReportLab** e incluyendo código de autenticidad **HMAC-SHA256** y **código QR** hacia la verificación pública. | Estudiante, Sistema (Go/Python) |
| **RF-074** | **[Academix]** Cualquier persona debe poder verificar públicamente un certificado por su código de autenticidad (`GET /api/certificates/verify/:codigo`), recalculando su firma **HMAC-SHA256** sin autenticarse ni exponer el correo del titular. | Público, Sistema (Python) |
| **RF-075** | **[Academix]** El personal autorizado debe poder **revocar** un certificado especificando un motivo (`POST /api/certificates/:id/revocar` con **`X-Staff-Key`**), actualizando su estado a `revocado` en tiempo real. | Personal Académico, Administrador de TI |
| **RF-076** | **[Ambos]** Todos los servicios de YoUSAC y Academix, el API Gateway y las VMs externas deben enviar sus logs a **Logstash (`:5044` TLS)** mediante **Filebeat**; `api-gateway`, `identity-service`, `academix-service` y los servicios de Academix lo hacen en **JSON estructurado (ECS)**. | Sistema (Backend/Infraestructura) |
| **RF-077** | **[YoUSAC]** Cada intento de login fallido (`login_failed`) y cada acceso denegado (`access_denied` `401`/`403`) debe generar un evento de log JSON con la **IP real del cliente** (`source.ip` vía `TRUST_PROXY_HOPS`), el correo y el motivo (`event.reason`). | Sistema (Backend) |
| **RF-078** | **[Ambos]** **Kibana** debe contar con el dashboard *"YoUSAC + Academix — Operación y Seguridad"* con filtro por **`log.level`** (`INFO`/`WARN`/`ERROR`), tabla de auditoría (`audit-*`) e intentos de login no autorizados por tiempo, IP, correo y motivo. | Administrador de TI |
| **RF-079** | **[Ambos]** Un mismo **`correlation_id`** (`X-Correlation-Id` en HTTP, `x-correlation-id` en metadata gRPC y mensaje AMQP) debe permitir seguir en Kibana una reserva de extremo a extremo desde el `api-gateway` de YoUSAC hasta el `worker` y `certificates` de Academix. | Sistema (Backend/Infraestructura) |
| **RF-AP-01** | El sistema Academix Pass debe listar el catálogo general de eventos académicos (talleres, conferencias, laboratorios, certificaciones) y permitir búsqueda/filtrado por categoría, curso o texto libre. | Estudiante, Público |
| **RF-AP-07** | Si el cupo se agota mientras la solicitud está en cola, el `worker` debe persistir el resultado como `rechazada` con su motivo e informar al estudiante sin generar un ticket. | Sistema (Backend) |
| **RF-AP-08** | El Servicio de Certificados (`certificates`) emite diplomas digitales con firma criptográfica `HMAC-SHA256` al registrarse la asistencia del evento, asociados al estudiante (`sub`/carné), el curso y el evento. | Sistema (Python/DB) |
| **RF-AP-09** | El sistema expone el portal público de verificación donde cualquier usuario consulta la validez de un diploma por su código `XXXX-XXXX-XXXX-XXXX` o escaneando su QR. | Público |
| **RF-AP-10** | El resultado de la verificación pública muestra el estado del certificado (**valido**, **revocado** o **expirado**), el titular y los datos académicos asociados, sin exponer el correo institucional. | Sistema (Python) |
| **RF-AP-11** | Los servicios de negocio (`catalog`, `reservations`, `worker`, `certificates` y `academix-service`) se despliegan y escalan de forma independiente entre sí en K3s y GKE Autopilot. | Sistema (Backend) |


---


### Requerimientos NO Funcionales (RNF) 
Especificación cuantitativa de atributos de calidad. Se presentan los RNF organizados por categorías:

### 1. Rendimiento y Eficiencia (Performance)
| Código | Atributo de Calidad | Especificación Cuantitativa |
| :--- | :--- | :--- |
| **RNF-01** | Tiempo de Respuesta (Caché) | Las consultas al catálogo y tendencias almacenadas en **Redis** deben responder en menos de **50ms**. |
| **RNF-02** | Tiempo de Respuesta (API) | El API Gateway debe procesar y redirigir peticiones externas en un tiempo no mayor a **200ms** en condiciones normales. |
| **RNF-03** | Latencia Interna | La comunicación *east-west* vía **gRPC** entre microservicios debe tener una latencia inferior a **10ms**. |
| **RNF-17** | Latencia de Salto por Capítulo | El reposicionamiento del reproductor al seleccionar un capítulo debe ejecutarse en el **cliente**, sin una nueva petición al servidor, en menos de **200ms**. |
| **RNF-19** | Consulta de Índice de Capítulos | La consulta del índice de capítulos de una clase debe resolverse en menos de **50ms**, apoyada en el índice único `(clase_id, orden)`. |
| **RNF-31** | Guardado de Apuntes | La operación de guardado de un apunte debe completarse en menos de **300ms**, para no interrumpir la redacción mientras el estudiante ve la clase. |

### 2. Escalabilidad y Capacidad (Scalability)
| Código | Atributo de Calidad | Especificación Cuantitativa |
| :--- | :--- | :--- |
| **RNF-04** | Concurrencia de Usuarios | El sistema debe soportar al menos **5,000 estudiantes simultáneos** sin degradación de servicio durante periodos de exámenes. |
| **RNF-05** | Escalabilidad de Contenedores | La infraestructura en la nube debe permitir el auto-escalado de nodos cuando el uso de CPU supere el **70%**. |
| **RNF-06** | Ingesta de Datos | El microservicio en **Go** debe ser capaz de procesar al menos **1,000 eventos de checkpoint** por segundo. |
| **RNF-18** | Desacople del Almacenamiento | El **0%** de los binarios de material adjunto debe residir en el motor relacional; la base de datos almacena exclusivamente metadata, permitiendo escalar el volumen de archivos de forma independiente a MySQL. |
| **RNF-21** | Réplicas en Kubernetes | Cada microservicio debe ejecutarse con un mínimo de **2 réplicas** en el entorno de producción, para tolerar la caída de un pod sin pérdida de servicio. |
| **RNF-22** | Límites de Recursos | El **100%** de los *Deployments* debe declarar `requests` y `limits` de **CPU y memoria**, evitando que un pod agote los recursos del nodo. |
| **RNF-32** | Tamaño de Apunte | El sistema debe aceptar apuntes de hasta **64 KB** de texto Markdown por clase, rechazando el excedente antes de persistirlo. |

### 3. Seguridad (Security)
| Código | Atributo de Calidad | Especificación Cuantitativa |
| :--- | :--- | :--- |
| **RNF-07** | Restricción de Dominio | El sistema debe rechazar el 100% de los intentos de registro de dominios externos a `@ingenieria.usac.edu.gt`. |
| **RNF-08** | Cifrado de Sesión | Todas las cookies de sesión deben tener los flags `HttpOnly` y `Secure` activados para prevenir ataques XSS/CSRF. |
| **RNF-09** | Integridad de Datos | El uso de archivos **.env** es obligatorio; el 0% de las credenciales sensibles deben estar en el código fuente del repositorio. |
| **RNF-16** | Filtrado de Carga de Archivos | El sistema debe rechazar el **100%** de los archivos cuya extensión o tipo MIME esté fuera de la lista blanca, sin dejar ningún binario persistido en disco. |
| **RNF-24** | Exposición de la Malla Interna | El **100%** de los *Services* de microservicios debe ser de tipo **ClusterIP**; se prohíbe exponer **0** servicios mediante NodePort o LoadBalancer. |
| **RNF-26** | Gestión de Credenciales en K8s | El **0%** de las credenciales debe aparecer en texto plano en el repositorio o en los manifiestos; la inyección se realiza exclusivamente vía **Secrets** y **ConfigMaps**. |
| **RNF-33** | Aislamiento de Apuntes | El **100%** de las operaciones sobre apuntes debe validar la propiedad del recurso contra la identidad del token; **0** apuntes accesibles por un usuario distinto a su autor. |

### 4. Disponibilidad y Tolerancia a Fallos (Availability)
| Código | Atributo de Calidad | Especificación Cuantitativa |
| :--- | :--- | :--- |
| **RNF-10** | Disponibilidad (Uptime) | La plataforma desplegada en **GCP** debe garantizar una disponibilidad del **99.9%** mensual. |
| **RNF-11** | Recuperación ante Fallos | En caso de caída de un contenedor, el orquestador debe reiniciar el servicio en menos de **30 segundos**. |
| **RNF-20** | Degradación de la Detección de Duración | La detección automática de la duración del video debe abandonarse tras **8 segundos** sin respuesta y habilitar la captura manual, sin bloquear el formulario de creación de clases. |
| **RNF-23** | Health Checks | El **100%** de los *Deployments* debe exponer *liveness* y *readiness probes*; un pod debe reportarse listo para recibir tráfico en menos de **30 segundos**. |
| **RNF-27** | Persistencia Duradera | El **0%** de los datos de **MySQL** y **Redis** debe residir en el sistema de archivos efímero de un pod; se utilizan **PersistentVolumeClaims** o instancias administradas externas al clúster. |
| **RNF-30** | Despliegue sin Interrupción | Las actualizaciones de versión deben aplicarse mediante *rolling update*, con **0 segundos** de indisponibilidad percibida por el usuario final. |

### 5. Mantenibilidad y Portabilidad (Maintainability)
| Código | Atributo de Calidad | Especificación Cuantitativa |
| :--- | :--- | :--- |
| **RNF-12** | Estándares de Código | El 100% del código debe seguir los principios **SOLID** y ser validado mediante revisiones de Pull Requests. |
| **RNF-13** | Portabilidad | El sistema debe ser capaz de inicializarse en cualquier entorno (local o nube) en menos de **5 minutos** usando `docker-compose`. |
| **RNF-15** | Verificación Unitaria | El **100%** de las reglas de negocio puras de la Fase 2 (validación de rangos de capítulos y validación de material adjunto) debe estar cubierto por pruebas unitarias en **Go, TypeScript y Python**, con **0 fallos** en la ejecución de las suites. |
| **RNF-28** | Integración Continua | El pipeline de CI debe ejecutar la totalidad de las suites unitarias en menos de **10 minutos** y **cortocircuitar** ante el primer fallo, impidiendo la publicación de imágenes al Container Registry. |
| **RNF-29** | Empaquetado Inmutable | El **100%** de las imágenes debe publicarse en el **Container Registry** con versionamiento semántico formal; se permiten **0** construcciones manuales de imágenes en el clúster de producción. |

### 6. Interoperabilidad
| Código | Atributo de Calidad | Especificación Cuantitativa |
| :--- | :--- | :--- |
| **RNF-14** | Consistencia de Contratos | El 100% de la comunicación interna debe estar respaldada por contratos **Protocol Buffers (.proto)** estrictos. |
| **RNF-25** | Punto de Entrada Único en K8s | El **100%** del tráfico HTTP/HTTPS externo debe ingresar por el **Ingress Controller** y ser enrutado hacia el API Gateway y el Frontend; ningún pod es alcanzable directamente desde fuera del clúster. |
| **RNF-26** | Rendimiento | El API que recibe una solicitud de reserva debe publicarla en la cola del broker en **menos de 300 ms**, respondiendo `202 Accepted` sin esperar la transacción en base de datos. |
| **RNF-27** | Escalabilidad | El sistema debe soportar ráfagas masivas de solicitudes de reserva concurrentes sin pérdida de mensajes gracias a colas durables en RabbitMQ. |
| **RNF-28** | Disponibilidad | El portal público de verificación y catálogo debe tener alta disponibilidad al no competir por bloqueos transaccionales con el proceso de reservas. |
| **RNF-29** | Latencia | El catálogo de eventos debe responder en **menos de 500 ms** bajo condiciones normales de carga mediante endpoints HTTP directos en Caddy. |
| **RNF-30** | Integridad | Las operaciones de cupo deben ser atómicas (`UPDATE ... WHERE cupos_disponibles > 0`) para prevenir sobreventa o cupos negativos. |
| **RNF-31** | Consistencia | La persistencia de reservas es idempotente mediante UPSERT indexado por `tracking_id`, permitiendo reintentos seguros. |
| **RNF-32** | Desacoplamiento | `reservations` y `worker` se comunican exclusivamente a través del broker; la comunicación entre `worker` y `catalog` es interna mediante contratos binarios gRPC. |
| **RNF-33** | Inmutabilidad | La VM de desarrollo no compila código (`no build`); consume imágenes preconstruidas desde el Container Registry (`ghcr.io`). |

### 7. Integración Nativa YoUSAC ↔ Academix Pass & CertiHub y Observabilidad ELK (Fase 3)
| Código | Atributo de Calidad | Especificación Cuantitativa |
| :--- | :--- | :--- |
| **RNF-34** | Latencia del Listado de Talleres por Curso | La consulta `GET /api/academix/talleres?cursoCodigo=<codigo>` debe responder con **`p95 ≤ 300 ms`** con caché caliente en Redis (`TTL 60 s`) y **`p95 ≤ 1.5 s`** sin caché. |
| **RNF-35** | Latencia de Solicitud de Reserva Asíncrona | El endpoint `POST /api/academix/reservas` debe encolar la orden y responder `202 Accepted` con un **`p95 ≤ 500 ms`**. |
| **RNF-36** | Timeout de Llamadas Salientes hacia Academix | Cada petición HTTP desde `academix-service` hacia Academix y cada llamada gRPC `GetPerfil` debe aplicar un timeout estricto de **`≤ 3 s`** (y **`≤ 10 s`** para el streaming de certificados PDF), con hasta **2 reintentos** y backoff exponencial (`200 ms`, `400 ms`). |
| **RNF-37** | Disponibilidad Degradada y Circuit Breaker | Con Academix detenido o el **Circuit Breaker** abierto (`sony/gobreaker`, `≥ 5` fallos consecutivos, `half-open` a `30 s`), la vista de clase en YoUSAC debe cargar en **`≤ 3.5 s`**, servir copia `:stale` de Redis (`TTL 24 h`) o mostrar *"Talleres no disponibles"* y devolver **0 respuestas `5xx`** en la carga de la clase. |
| **RNF-38** | Latencia de Emisión del Certificado (Check-in → Billetera) | Desde que el personal registra el check-in (`POST /api/reservations/checkin`) hasta que el certificado aparece en estado `valido` en la Billetera de YoUSAC (vía Outbox PostgreSQL + RabbitMQ `asistencias.registradas` + `certificates`) deben transcurrir **`≤ 10 s`**. |
| **RNF-39** | Latencia de Ingesta de Logs en Stack ELK | El tiempo transcurrido desde que un contenedor o VM emite una línea de log hasta que el documento es indexado y consultable en **Kibana** (`obs-vm`) debe ser **`≤ 30 s`**. |
| **RNF-40** | Cobertura de Recolección de Logs | El **100 %** de los pods en GKE Autopilot (`ns: yousac` vía Filebeat DaemonSet sin privilegios), los pods en K3s (`ns: academix` vía Filebeat DaemonSet) y las VMs del inventario (`systemd` Filebeat) deben enviar sus logs a Logstash. |
| **RNF-41** | Retención Automatizada de Índices (ILM) | Las políticas **Index Lifecycle Management (ILM)** en Elasticsearch deben conservar los índices operativos (`yousac-logs-*`, `academix-logs-*`) por **7 días** (`logs-7d`) y los índices de auditoría (`audit-*`) por **30 días** (`audit-30d`). |
| **RNF-42** | Vigencia del Token de Integración y Cifrado TLS | Todo JWT de integración (`HS256`, `iss=yousac`, `aud=academix`, `sub=carné`) debe tener una vigencia máxima de **`≤ 5 minutos`** (`exp - iat ≤ 300 s`); el transporte Filebeat → Logstash usa **TLS en `:5044`** (llave PKCS#8) y Kibana exige **HTTPS (`:443`) + Basic Auth**. |
| **RNF-43** | Cobertura de Pruebas de Servicios de Fase 3 | Las suites de pruebas automatizadas de `academix-service` (Go) y `certificates` (Python/FastAPI) deben cubrir **`≥ 75 %`** de los endpoints y reglas de validación. |
| **RNF-44** | Cero Secretos en Repositorios | El **0 %** de los secretos (`ACADEMIX_JWT_SECRET`, `INTEGRATION_JWT_SECRET`, `STAFF_API_KEY`, `CERT_SIGNING_SECRET`, contraseñas ELK y llaves privadas TLS) debe versionarse en git; solo se permiten plantillas `.env.example`, Ansible Vault y `Secrets` de Kubernetes creados por el pipeline. |

---
---

<!-- ///////////////////////////////////////////////////////// aca inicia otra area///////////////////////////////////////////////////////// -->

# Modelo de Casos de Uso (UML) 

### Diagrama de Contexto de YoUSAC

![Contexto](img/DiagramaContexto.png)

### Diagrama de Contexto de Academix Pass & CertiHub

![Diagrama de Contexto](img/DiagramaContexto_AcademixPass.svg)

### Diagrama de Alto Nivel de YoUSAC

![Alto](img/AltoNivel.png)

### Diagrama de Alto Nivel de Academix Pass & CertiHub

![Diagrama de Alto Nivel](img/DiagramaAltoNivel_AcademixPass.svg)

### Primera Descomposición: YoUSAC

![Contexto](img/PrimeraDescomCDU.png)

### Primera Descomposición: Academix Pass & CertiHub

![Primera Descomposición](img/PrimeraDescomposicion_AcademixPass.svg)


### Casos de uso expandidos: Documentación de todos los casos de uso identificados con flujos principales, alternativos y de excepción con su propio diagrama local.
En esta sección se documentan los casos expandidos, incluyendo descripciones detalladas de los flujos principales, alternativos y de excepción para cada caso de uso identificado en el sistema.

* CDU-1: Gestión de Identidad y Permisos (RBAC)

![CDU1](img/CDU-1Expandido.png)

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU1** |
| **Nombre del caso de uso** | **Gestión de Identidad y Permisos (RBAC)** |
| **Actores** | Estudiante, Personal Académico, Administrador de TI, Sistema OAuth Institucional. |
| **Propósito** | Centralizar el control de acceso, la autenticación segura y la gestión de roles para garantizar que solo usuarios institucionales accedan a la plataforma. |
| **Visión General** | El microservicio de **TypeScript** gestiona el ciclo de vida de la sesión, validando el dominio del correo y asignando permisos específicos (Estudiante, Catedrático, Auxiliar, Admin) mediante una arquitectura de roles (RBAC). |
| **Tipo** | Primario |
| **Referencia** | Requerimiento de Autenticación y Gestión de Inscripción. |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El usuario solicita el inicio de sesión o registro. | 2. El sistema valida el origen de la petición a través del API Gateway. |
| 3. **Sistema OAuth:** Valida las credenciales institucionales del usuario. | 4. El sistema verifica que el correo pertenezca al dominio `@ingenieria.usac.edu.gt`. |
| | 5. El sistema genera el **Token JWT** para comunicación interna y **Session Cookies** (HttpOnly/Secure) para el cliente. |
| 6. El **Administrador de TI** asigna o modifica un rol académico. | 7. El sistema actualiza los permisos en la base de datos y ejecuta un **Trigger** para registrar la auditoría de cambios. |
| **Cursos Alternativos** | |
| **Excepción 1a (Dominio no válido)** | Si el correo electrónico no pertenece al dominio de la facultad, el sistema bloquea el acceso inmediatamente de forma estricta. |
| **Excepción 2a (Fallo en OAuth)** | Si el servidor institucional no responde, el sistema informa al usuario y mantiene la integridad de la sesión local hasta el reintento. |

---
---

* CDU-2: Exploración y Visualización de Clases (VOD)

![CDU2](img/CDU-2Expandido.png)


### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU2** |
| **Nombre del caso de uso** | **Exploración y Visualización de Clases (VOD)** |
| **Actores** | Estudiante, Personal Académico (Catedrático/Auxiliar), Base de Datos. |
| **Propósito** | Facilitar la localización y visualización de grabaciones académicas mediante filtros avanzados y el acceso a material de apoyo detallado. |
| **Visión General** | El microservicio desarrollado en **TypeScript** gestiona la navegación del catálogo, utilizando **Vistas Estructuradas** en la base de datos para presentar de forma eficiente la ficha técnica y la lista de docentes. |
| **Tipo** | Primario |
| **Referencia** | Requerimiento 3: Catálogo, Búsqueda y Detalle de contenido. |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El usuario solicita consultar el catálogo general o utiliza el filtrado avanzado (Semestre, Área, Catedrático, Temas). | 2. El sistema procesa los parámetros de búsqueda e invoca la consulta a las **Vistas Estructuradas** en la base de datos para obtener resultados optimizados. |
| 3. El usuario selecciona una clase para visualizar su Ficha Técnica. | 4. El sistema presenta el detalle de la clase, incluyendo la unidad del programa, fecha, sílabos y la lista de docentes participantes. |
| 5. El usuario inicia la reproducción del video o solicita la descarga de material adjunto. | 6. El sistema habilita el reproductor de video y entrega el material solicitado (extensión `<<extends>>`). |
| **Cursos Alternativos** | |
| **Excepción 1a (Búsqueda sin resultados)** | Si los filtros aplicados no coinciden con ninguna grabación existente, el sistema muestra un aviso de "Sin resultados encontrados" y permite limpiar los filtros. |
| **Excepción 2a (Error en Vistas de Datos)** | Si el motor de base de datos no puede retornar la vista estructurada, el sistema muestra un error de carga y sugiere reintentar la búsqueda para mantener la disponibilidad del catálogo. |

---
---

* CDU-3: Control de Avance y Checkpoints

![CDU3](img/CDU-3Expandido.png)

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU3** |
| **Nombre del caso de uso** | **Control de Avance y Checkpoints** |
| **Actores** | Estudiante, Microservicio de Persistencia (Base de Datos). |
| **Propósito** | Registrar con precisión milimétrica el progreso de visualización de las clases para permitir la reanudación inmediata desde el último punto guardado. |
| **Visión General** | Este módulo, desarrollado en **Go** para soportar ráfagas de eventos, captura el segundo/minuto exacto de reproducción y lo vincula a la cuenta institucional y a la jerarquía académica (Unidad/Tema) mediante procedimientos almacenados. |
| **Tipo** | Primario |
| **Referencia** | Requerimiento 5: Historial de Reproducción Reciente y Checkpoint de Avance. |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El **Estudiante** visualiza una clase grabada de forma continua. | 2. El sistema captura eventos periódicos de reproducción y solicita **Registrar Checkpoint (CU3-1)**. |
| | 3. El sistema vincula el progreso a la cuenta institucional (**CU3-4**) y clasifica el avance por Unidad y Tema (**CU3-6**). |
| | 4. El sistema invoca la ejecución del **Procedimiento Almacenado de Actualización (CU3-5)** para persistir el dato de forma transaccional. |
| 5. El **Estudiante** cierra el video y vuelve a abrirlo posteriormente. | 6. El sistema detecta la solicitud de **Reanudar Visualización Inmediata (CU3-2)**, consulta el último segundo guardado e inicia el streaming en ese punto exacto. |
| 7. El **Estudiante** consulta su **Historial de Reproducción (CU3-3)**. | 8. El sistema presenta la lista cronológica de las clases visualizadas recientemente con su porcentaje de avance. |
| **Cursos Alternativos** | |
| **Excepción 1a (Fallo en Persistencia)** | Si el procedimiento almacenado falla por bloqueo de tabla o concurrencia, el microservicio en Go gestiona un reintento silencioso para asegurar que el progreso no se pierda. |
| **Excepción 2a (Datos Académicos Incompletos)** | Si la clase no tiene asignada una Unidad o Tema en la DB, el sistema registra el checkpoint de tiempo de forma genérica para no interrumpir la experiencia del usuario. |

---
---

* CDU-4: Analítica de Tendencias y Recomendaciones

![CDU4](img/CDU-4Expandido.png)

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU4** |
| **Nombre del caso de uso** | **Analítica de Tendencias y Recomendaciones** |
| **Actores** | Estudiante, Personal Académico, Administrador de TI, Servidor de Caché (Redis), Base de Datos. |
| **Propósito** | Proporcionar métricas de valor y recomendaciones personalizadas mediante el procesamiento de datos históricos y el uso de caché para optimizar el rendimiento. |
| **Visión General** | El microservicio en **Python** analiza la interacción de los usuarios para generar rankings y tendencias, delegando cálculos complejos a la base de datos y utilizando **Redis** para garantizar bajos tiempos de respuesta durante periodos de alta demanda. |
| **Tipo** | Primario |
| **Referencia** | Requerimiento 4: Servicio de Analítica, Tendencias y Recomendaciones. |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El usuario solicita consultar las clases más vistas o los temas de tendencia. | 2. El sistema ejecuta la lógica de **Gestionar Caché de Consultas Frecuentes (CU4-5)** verificando la disponibilidad de datos en **Redis**. |
| 3. El usuario visualiza el **Ranking de Clases Mejor Valoradas (CU4-3)**. | 4. El sistema invoca el **Cálculo de Porcentaje de Recomendación (CU4-4)** ejecutando una **Función** interna en el motor de base de datos. |
| 5. El **Administrador de TI** o el **Personal Académico** solicita acceso a métricas globales. | 6. El sistema genera los **Dashboards de Rendimiento Académico (CU4-6)** consolidando datos de visualización y asignaciones. |
| 7. **Servidor de Caché:** Retorna los datos con la política de TTL (Time To Live) correspondiente. | 8. El sistema presenta la información final al usuario reduciendo la carga sobre la base de datos principal. |
| **Cursos Alternativos** | |
| **Excepción 1a (Cache Miss)** | Si el dato no existe en Redis, el sistema consulta la Base de Datos, procesa la información y actualiza la caché automáticamente para futuras peticiones. |
| **Excepción 2a (Error en Función de Cálculo)** | Si la base de datos no puede calcular el ranking dinámicamente, el sistema muestra el último valor histórico almacenado para no interrumpir la visualización del dashboard. |


---
---

* CDU-5: Sistema de Notificaciones Automáticas

![CDU5](img/CDU-5Expandido.png)

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU5** |
| **Nombre del caso de uso** | **Sistema de Notificaciones Automáticas** |
| **Actores** | Estudiante, Otros Microservicios (Identity, VOD, etc.), Servidor de Correo Externo. |
| **Propósito** | Gestionar y automatizar el envío de alertas y avisos oficiales a la comunidad universitaria de forma segura y confiable. |
| **Visión General** | Este microservicio centraliza las peticiones de notificación de otros componentes vía **gRPC**, valida la pertenencia institucional del destinatario y procesa plantillas dinámicas para su envío final, incluyendo mecanismos de tolerancia a fallos. |
| **Tipo** | Primario. |
| **Referencia** | Requerimiento 6: Sistema de notificaciones por Correo. |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. Un microservicio externo solicita el envío de una notificación (ej. **Confirmación de Registro CU5-1** o **Avisos del Sistema CU5-3**). | 2. El sistema intercepta la petición y procede a **Validar Destinatario Institucional (CU5-4)** para asegurar que el dominio sea `@ingenieria.usac.edu.gt`. |
| | 3. El sistema recupera y procesa la información necesaria mediante el módulo **Gestionar Plantillas de Correo (CU5-5)**. |
| 4. El **Servidor de Correo Externo** recibe la instrucción de despacho del mensaje. | 5. El sistema confirma el envío exitoso y notifica al servicio solicitante mediante el contrato gRPC. |
| **Cursos Alternativos** | |
| **Excepción 1a (Dominio No Válido)** | Si el destinatario utiliza una cuenta personal (ej. @gmail.com), el sistema bloquea el envío inmediatamente por restricción de seguridad. |
| **Excepción 2a (Fallo de Conexión)** | Si el servidor SMTP externo no responde, el sistema activa de forma extendida la lógica de **Reintentar Envío en Caso de Fallo (CU5-6)** para garantizar la entrega. |


---
---


* CDU-6: Sistema de Generación de Clases y Carga Masiva

![CDU6](img/CDU-6Expandido.png)


### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU6** |
| **Nombre del caso de uso** | **Sistema de Generación de Clases y Carga Masiva** |
| **Actores** | Administrador de TI, Catedrático, Auxiliar, Base de Datos. |
| **Propósito** | Centralizar, agilizar y delegar la creación de la estructura académica base, el alta individual o masiva de cursos, y la posterior asignación de docentes y estudiantes en la plataforma. |
| **Visión General** | El microservicio desarrollado en **TypeScript** (encargado del catálogo de cursos y la gestión de roles) permite estructurar el ciclo académico. El Administrador de TI define escuelas, secciones y semestres (`CU6-6`), pudiendo crear cursos de forma individual (`CU6-1`) o en lote mediante archivos planos (`CU6-2`). Además, asocia el personal de cátedra (`CU6-3`), mientras que el Catedrático publica el contenido de las clases (`CU6-4`) y el Auxiliar matricula de forma manual a los estudiantes (`CU6-5`). Al publicar el contenido de una clase, el sistema además detecta automáticamente la duración real de la grabación a partir del enlace de video (`CU6-7`) y sincroniza el conjunto de etiquetas temáticas que alimentan el filtrado del catálogo (`CU6-8`). |
| **Tipo** | Primario |
| **Referencia** | Requerimiento 2: Gestión de Inscripción y permisos; Requerimiento 3: Catálogo, Búsqueda y Detalle de contenido. |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El **Administrador de TI** inicia el proceso de configuración base de semestres, escuelas y secciones (`CU6-6`). | 2. El sistema valida los datos de la estructura e inserta la configuración jerárquica en la base de datos de catálogo. |
| 3. El **Administrador de TI** selecciona la opción de carga masiva de cursos (`CU6-2`) y carga el archivo correspondiente. | 4. El sistema procesa el lote de datos y ejecuta de manera transaccional un **Procedimiento Almacenado** para dar de alta los cursos de forma masiva. |
| 5. El **Administrador de TI** realiza la asignación de docentes y auxiliares a sus respectivos cursos (`CU6-3`). | 6. El sistema vincula las cuentas de los catedráticos y auxiliares a los códigos de curso en la base de datos transaccional. |
| 7. El **Catedrático** ingresa el enlace de la grabación al publicar el contenido de una clase específica (`CU6-4`). | 8. El sistema ejecuta **Detectar Duración de la Grabación (`CU6-7`)** y autocompleta el campo correspondiente, habilitando su captura manual si el video es privado o no responde. |
| 9. El **Catedrático** registra las etiquetas temáticas de la clase y confirma la publicación. | 10. El sistema ejecuta **Sincronizar Etiquetas de la Clase (`CU6-8`)**, normalizando los nombres y reutilizando las etiquetas ya existentes, y registra la clase con su ficha técnica (unidad, tema y material de apoyo) para su posterior despliegue en el catálogo. |
| 11. El **Auxiliar** gestiona la inscripción manual de estudiantes pendientes en la sección (`CU6-5`). | 12. El sistema matricula a los alumnos correspondientes y habilita de inmediato su acceso al contenido del curso. |
| **Cursos Alternativos** | |
| **Excepción 1a (Formato de archivo inválido)** | Si el archivo de carga masiva de cursos tiene un formato corrupto o campos obligatorios vacíos, el sistema interrumpe la carga, aplica un rollback transaccional para mantener la consistencia de los datos y reporta los errores de validación en pantalla. |
| **Excepción 2a (Duplicidad en asignación docente)** | Si el sistema detecta que el catedrático o el auxiliar ya cuenta con una asignación activa en el mismo curso, sección y semestre, bloquea la inserción en la base de datos para evitar conflictos lógicos y notifica el error de duplicidad. |
| **Excepción 3a (Duración no detectable)** | Si el video es privado, ha sido eliminado o no responde dentro del tiempo de espera, el sistema notifica la situación y permite continuar con la duración ingresada manualmente, sin bloquear la publicación de la clase. |


---
---

* CDU-7: Segmentación de Clases por Capítulos Temáticos

![CDU7](img/CDU-7Expandido.png)

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU7** |
| **Nombre del caso de uso** | **Segmentación de Clases por Capítulos Temáticos (Video Chapters)** |
| **Actores** | Catedrático, Auxiliar, Estudiante, Base de Datos (Catálogo). |
| **Propósito** | Permitir que el personal académico divida una grabación extensa en bloques temáticos con marca de tiempo, para que el estudiante localice y repase directamente el tema que necesita sin recorrer el video completo. |
| **Visión General** | El microservicio de **TypeScript** persiste los capítulos en la base de datos del catálogo, aplicando una regla de negocio pura que valida el rango de la marca de tiempo contra la duración de la grabación y contra los capítulos ya existentes. El panel de gestión anticipa esa misma restricción en el cliente, y el reproductor consume el índice ordenado para dibujar una barra segmentada y un menú de salto rápido que reposiciona el video en el segundo exacto. |
| **Tipo** | Primario |
| **Referencia** | Fase 2 — Alcance 2: Segmentación por capítulos y temas (Video Chapter). |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El **Catedrático** o **Auxiliar** abre una clase en el panel de gestión y solicita **Crear Capítulo Temático (`CU7-1`)**. | 2. El sistema muestra la duración registrada de la grabación como límite superior, resuelve la sección a la que pertenece la clase y ejecuta **Verificar Permiso de Gestión sobre la Sección (`CU7-5`)**. |
| 3. El usuario ingresa el título del bloque, la marca de tiempo de inicio y el orden de navegación. | 4. El sistema ejecuta **Validar Rango de Marca de Tiempo (`CU7-2`)**, contrastando el valor contra la duración total de la grabación y contra los capítulos ya registrados. |
| | 5. El sistema persiste el capítulo en la base de datos del catálogo y retorna el identificador asignado. |
| 6. El usuario corrige el título o reordena un capítulo existente (`CU7-3`) o lo elimina (`CU7-4`). | 7. El sistema revalida el rango excluyendo el propio capítulo del control de duplicados y actualiza o elimina el registro de forma definitiva. |
| 8. El **Estudiante** abre la clase en el reproductor. | 9. El sistema entrega el índice de capítulos ordenado y el cliente ejecuta **Renderizar Barra de Reproducción Segmentada (`CU7-7`)**, ubicando cada marcador de forma proporcional a la duración. |
| 10. El **Estudiante** selecciona un tema del menú interactivo. | 11. El sistema ejecuta **Saltar al Capítulo Seleccionado (`CU7-8`)**, reposicionando el reproductor en el segundo exacto de inicio sin recargar el video ni consultar nuevamente al servidor. |
| **Cursos Alternativos** | |
| **Excepción 1a (Sin permiso sobre la sección)** | Si el solicitante no es el catedrático titular ni un auxiliar de la sección a la que pertenece la clase, el sistema rechaza la operación y no realiza ninguna escritura en la base de datos. |
| **Excepción 2a (Marca de tiempo inválida o duplicada)** | Si el tiempo de inicio es negativo, iguala o supera la duración de la grabación, o coincide con el de otro capítulo —o si el orden ya está ocupado—, el sistema aborta la operación e informa el motivo específico; el panel de gestión anticipa esta restricción deshabilitando el envío, y la restricción de unicidad en la base de datos actúa como última barrera de integridad. |
| **Excepción 3a (Clase sin duración registrada)** | Si la grabación no tiene duración registrada (caso de clases importadas por carga masiva CSV), el sistema omite la validación de límite superior y acepta el capítulo, para no bloquear la segmentación del acervo histórico. |

---
---

* CDU-8: Repositorio de Material Adjunto y Recursos de Laboratorio

![CDU8](img/CDU-8Expandido.png)

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU8** |
| **Nombre del caso de uso** | **Repositorio de Material Adjunto y Recursos de Laboratorio** |
| **Actores** | Catedrático, Auxiliar, Estudiante, Personal Académico, Almacenamiento de Archivos, Base de Datos (Catálogo). |
| **Propósito** | Centralizar la publicación, el versionado y la descarga controlada del material de apoyo de cada clase (presentaciones, guías en PDF y código fuente de laboratorio), midiendo su uso real. |
| **Visión General** | El **API Gateway** recibe el archivo por carga multiparte, aplica una primera barrera de extensiones y tamaño, y lo almacena en un volumen de disco dedicado; únicamente la **metadata** viaja por **gRPC** hacia el microservicio de **TypeScript**, que revalida extensión, tipo MIME y tamaño como fuente de verdad de negocio, calcula la versión del archivo y la persiste. El binario nunca ingresa al motor relacional ni al canal gRPC, y su ruta física jamás se expone al cliente. |
| **Tipo** | Primario |
| **Referencia** | Fase 2 — Alcance 3: Repositorio de Material Adjunto y Recursos de laboratorio. |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El **Catedrático** o **Auxiliar** selecciona un archivo y solicita **Subir Material Adjunto (`CU8-1`)**. | 2. El **API Gateway** ejecuta la primera instancia de **Validar Extensión y Tipo MIME (`CU8-4`)** y aplica el límite de tamaño, rechazando el archivo antes de completar la escritura en disco. |
| | 3. El sistema almacena el binario en el volumen de archivos con un nombre único y transmite únicamente la metadata al microservicio de catálogo. |
| | 4. El microservicio ejecuta **Verificar Permiso de Gestión sobre la Sección (`CU8-7`)** y revalida extensión, tipo MIME y tamaño como fuente de verdad de negocio. |
| | 5. El sistema ejecuta **Versionar Automáticamente el Archivo (`CU8-2`)**, consultando la última versión registrada para ese nombre en esa clase y asignando la siguiente, sin sobrescribir el material previo. |
| 6. El **Estudiante** abre la ficha técnica de la clase y consulta **Listar Material de la Clase (`CU8-8`)**. | 7. El sistema devuelve la metadata de cada recurso —nombre, extensión, tamaño y versión— omitiendo deliberadamente la ruta física de almacenamiento. |
| 8. El **Estudiante** solicita **Descargar Material Adjunto (`CU8-3`)**. | 9. El sistema ejecuta **Registrar Métrica de Descarga (`CU8-5`)**, incrementa el contador del archivo, resuelve la ruta verificando que permanezca dentro del directorio autorizado y entrega el archivo con su nombre original. |
| 10. El **Catedrático** o **Auxiliar** retira un recurso obsoleto (`CU8-6`). | 11. El sistema verifica nuevamente el permiso sobre la sección y elimina el registro de metadata del repositorio. |
| **Cursos Alternativos** | |
| **Excepción 1a (Extensión o tipo MIME no permitido)** | Si el archivo no pertenece a la lista blanca o su tipo MIME no corresponde a su extensión, el sistema interrumpe la carga e informa el motivo; si el rechazo ocurre en la validación de negocio, el gateway elimina el binario huérfano del disco para no dejar residuos. |
| **Excepción 2a (Archivo excede el tamaño máximo)** | Si el archivo supera los 50 MB, el sistema aborta la transferencia antes de completarla y notifica el límite permitido, evitando saturar el volumen de almacenamiento. |
| **Excepción 3a (Ruta de almacenamiento inválida)** | Si la ruta resuelta para la descarga quedara fuera del directorio autorizado, el sistema bloquea la entrega del archivo, impidiendo el acceso a rutas ajenas al repositorio. |
| **Excepción 4a (Servicio de catálogo no disponible)** | Si el microservicio de catálogo no responde durante el registro, el sistema elimina el binario ya escrito en disco e informa la indisponibilidad, garantizando que no queden archivos sin metadata asociada. |


---
---

* CDU-9: Cuaderno de Apuntes Markdown con Marcadores de Tiempo

![CDU9](img/CDU-9Expandido.png)

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU9** |
| **Nombre del caso de uso** | **Cuaderno de Apuntes Markdown con Marcadores de Tiempo** |
| **Actores** | Estudiante, Base de Datos (Reproducción), Microservicio de Catálogo. |
| **Propósito** | Permitir que el estudiante redacte notas de estudio en Markdown junto al reproductor, vinculadas a instantes exactos de la grabación, y las conserve ligadas a su cuenta institucional para retomarlas en cualquier momento. |
| **Visión General** | El microservicio desarrollado en **Go** persiste los apuntes en la base de datos de reproducción, junto a los checkpoints de avance, porque el apunte —igual que el checkpoint— pertenece al **estudiante** y no a la clase. Una restricción de unicidad sobre el par (estudiante, clase) garantiza un único apunte vigente por grabación. Antes de persistir, una regla de negocio pura extrae y valida las marcas de tiempo del texto contra la duración de la clase, que se consulta al **microservicio de catálogo** vía **gRPC**. El editor Markdown del cliente inserta las marcas con el segundo actual del reproductor y las convierte en enlaces de salto. |
| **Tipo** | Primario |
| **Referencia** | Fase 2 — Alcance 2: Cuaderno de Apuntes Markdown con Marcadores de Tiempo. |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El **Estudiante** abre una clase en el reproductor y despliega el panel lateral de apuntes. | 2. El sistema ejecuta **Verificar Propiedad del Apunte (`CU9-5`)** y **Recuperar Apunte de la Clase (`CU9-6`)**, devolviendo el contenido previo si existe o un lienzo en blanco si es la primera vez. |
| 3. El **Estudiante** redacta sus notas en Markdown (`CU9-1`) y solicita **Insertar Marca de Tiempo (`CU9-2`)** mediante el atajo o el botón. | 4. El sistema toma el segundo actual de la reproducción y lo inserta en el texto con el formato `[MM:SS]`. |
| 5. El **Estudiante** confirma el guardado del apunte (`CU9-3`). | 6. El sistema ejecuta **Validar Marcas de Tiempo (`CU9-4`)**, comprobando el formato de cada marca y que ninguna exceda la duración de la grabación. |
| | 7. El sistema persiste el apunte asociándolo al par (estudiante, clase); si ya existía uno, lo reemplaza conservando la fecha de creación original. |
| 8. El **Estudiante** hace clic sobre una marca de tiempo dentro de su apunte. | 9. El sistema ejecuta **Saltar al Segundo desde una Marca (`CU9-9`)**, reposicionando el reproductor en ese instante exacto sin recargar el video. |
| 10. El **Estudiante** consulta el listado **Mis Apuntes (`CU9-8`)**. | 11. El sistema devuelve sus apuntes ordenados por última modificación y solicita al microservicio de catálogo los nombres de curso y clase para presentarlos de forma legible. |
| 12. El **Estudiante** solicita **Exportar Apunte (`CU9-10`)** o **Eliminar Apunte (`CU9-7`)**. | 13. El sistema genera el archivo `.md` o PDF correspondiente, o bien verifica la propiedad del recurso y elimina el registro de forma definitiva. |
| **Cursos Alternativos** | |
| **Excepción 1a (Marca de tiempo inválida)** | Si una marca no respeta el formato `[MM:SS]`/`[HH:MM:SS]` o supera la duración de la grabación, el sistema aborta el guardado e indica la marca específica que causó el rechazo, sin descartar el texto redactado. |
| **Excepción 2a (Apunte ajeno)** | Si un usuario intenta leer, modificar o eliminar un apunte que no le pertenece, el sistema deniega la operación sin revelar si el apunte existe, evitando la enumeración de recursos de otros estudiantes. |
| **Excepción 3a (Apunte demasiado extenso)** | Si el contenido supera el tamaño máximo permitido, el sistema rechaza el guardado antes de persistir e informa el límite, protegiendo la base de datos de registros desproporcionados. |
| **Excepción 4a (Catálogo no disponible)** | Si el microservicio de catálogo no responde al construir el listado «Mis Apuntes», el sistema presenta igualmente los apuntes con el identificador de la clase, degradando únicamente los nombres legibles y no el acceso a las notas. |


---
---

* CDU-10: Cronjobs Automatizados de Mantenimiento y Analítica

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU10** |
| **Nombre del caso de uso** | **Cronjobs Automatizados de Mantenimiento y Analítica** |
| **Actores** | Sistema (Scheduler de Kubernetes), Microservicio de Identidad, Microservicio de Analítica. |
| **Propósito** | Mantener la plataforma saludable y actualizada sin intervención manual: liberar recursos de sesiones vencidas, evitar que los usuarios paguen el costo de recalcular analítica en caliente, y recordarle periódicamente a la comunidad el contenido mejor valorado del catálogo. |
| **Visión General** | Tres `CronJob` de Kubernetes, desplegados junto al resto de la plataforma en GKE, reutilizan las mismas imágenes ya publicadas de `identity-service` y `analytics-service` (solo cambia el comando que ejecutan). El de **Purga de Sesiones** (`CU10-1`) corre diariamente contra la base de datos de identidad. El de **Agregación de Tendencias** (`CU10-2`) corre con una frecuencia menor al TTL del cache de Redis, para que el ranking y las tendencias nunca lleguen a expirar sin un valor nuevo ya calculado. El de **Notificación de Repaso** (`CU10-3`) corre semanalmente: calcula el top del ranking global de clases y dispara el envío de correo reutilizando el mismo RPC de aviso general que ya expone el microservicio de Identidad. |
| **Tipo** | Secundario (soporte y mantenimiento de la plataforma). |
| **Referencia** | Proyecto Fase 3 — Gobernanza de Infraestructura y Observabilidad Unificada: Cronjobs Automatizados de Mantenimiento y Analítica. |
| **Curso típico de eventos** | |
| **Acciones del Sistema** | **Respuesta del Sistema** |
| 1. El *scheduler* de Kubernetes dispara el `CronJob` de **Purga de Sesiones (`CU10-1`)** según su calendario (diario). | 2. El sistema elimina de la base de datos de identidad toda sesión revocada o cuya fecha de expiración ya pasó, y registra la cantidad de filas eliminadas. |
| 3. El *scheduler* dispara el `CronJob` de **Agregación de Tendencias (`CU10-2`)** según su calendario (cada pocos minutos). | 4. El sistema recalcula el ranking de clases y las tendencias, y los deja escritos en el cache de Redis con su TTL correspondiente, aunque ningún usuario los haya pedido todavía. |
| 5. El *scheduler* dispara el `CronJob` de **Notificación de Repaso (`CU10-3`)** según su calendario (semanal). | 6. El sistema obtiene el top de clases del ranking global y solicita al microservicio de Identidad el envío del aviso correspondiente a la comunidad institucional. |
| **Cursos Alternativos** | |
| **Excepción 1a (Sin sesiones vencidas)** | Si no hay sesiones que cumplan el criterio de purga, el `CronJob` termina normalmente reportando cero filas eliminadas, sin tratarlo como un error. |
| **Excepción 2a (Ranking vacío)** | Si el ranking global no tiene clases registradas todavía, el `CronJob` de Notificación de Repaso no envía ningún correo en ese ciclo. |
| **Excepción 3a (Conexión a la base de datos no disponible)** | Si el *sidecar* del proxy de Cloud SQL no logra establecer conexión, el `Job` de ese ciclo termina en fallo y Kubernetes lo reintenta según su política, sin afectar a los microservicios que siguen activos. |


---
---

* CDU-11 (CU10 — Fase 3): Consultar talleres de Academix por curso y reservar cupo desde YoUSAC

![CDU-AP-1 Expandido](img/CDU-AP1Expandido.svg)

```mermaid
sequenceDiagram
  participant FE as Frontend YoUSAC
  participant GW as api-gateway (:8080)
  participant INT as academix-service (Go :50055)
  participant ID as identity-service (:50051)
  participant RD as Redis Cache
  participant CAT as Academix catalog (:3001)
  participant RES as Academix reservations (:3002)
  participant MQ as RabbitMQ (reservas.solicitudes)
  participant WK as Academix worker

  FE->>GW: GET /api/academix/talleres?cursoCodigo=AED
  GW->>INT: gRPC ListarTalleresPorCurso(AED) [x-correlation-id]
  INT->>RD: GET academix:talleres:AED
  alt Cache miss
    INT->>CAT: GET /api/catalog/eventos?curso=AED (timeout 3s)
    CAT-->>INT: 200 items[]
    INT->>RD: SET EX 60s + copia :stale EX 24h
  end
  INT-->>GW: ListarTalleresResponse {items, stale}
  GW-->>FE: 200 OK
  FE->>GW: POST /api/academix/reservas {eventoId} + Idempotency-Key
  GW->>INT: gRPC SolicitarReserva(usuarioId, eventoId, key)
  INT->>ID: gRPC GetPerfil(usuarioId)
  ID-->>INT: carnet, correo, nombre
  INT->>RES: POST /api/reservations (Bearer JWT HS256 sub=carné)
  RES->>MQ: Publish reservas.solicitudes (persistent)
  RES-->>INT: 202 Accepted {trackingId, estado: "pendiente"}
  INT-->>GW: SolicitarReservaResponse {trackingId, "pendiente"}
  GW-->>FE: 202 Accepted
  MQ->>WK: Consume solicitud
  WK->>CAT: gRPC ReservarCupo(eventoId)
  WK->>WK: Genera ticketId + codigoValidacion
```

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU10 (Fase 3) / CDU-AP-1** |
| **Nombre del caso de uso** | **Consultar talleres de Academix y reservar cupo con un clic** |
| **Actores** | Estudiante, Microservicio `academix-service` (Go), Microservicio de Identidad, Redis, Servicios `catalog`, `reservations` y `worker` de Academix, Message Broker (RabbitMQ). |
| **Propósito** | Permitir que el estudiante visualice dentro de YoUSAC los talleres y conferencias de Academix vinculados al código de su curso y reserve un cupo con un solo clic de forma asíncrona, idempotente y resiliente ante fallos. |
| **Visión General** | Al abrir el detalle de un curso o una clase propia (`origen.tipo != 'EXTERNA'`), el frontend solicita a `/api/academix/talleres?cursoCodigo=<codigo>` los eventos asociados. El API Gateway propaga `x-correlation-id` por metadata gRPC hacia **`academix-service` (Go `:50055`)**, el cual consulta la caché **Redis** (`academix:talleres:<codigo>`, TTL `60 s`) o invoca a Academix con timeout de `3 s`, reintentos con backoff y **Circuit Breaker (`sony/gobreaker`)**. Cuando el estudiante pulsa **Reservar**, `academix-service` obtiene su `carnet` mediante `GetPerfil` en `identity-service` (cacheado `5 min`), firma un **JWT efímero `HS256`** (`sub = carné`, vigencia `≤ 5 min`) y envía `POST /api/reservations` con `Idempotency-Key`. El servicio `reservations` encola el mensaje en **RabbitMQ** (`reservas.solicitudes`) respondiendo `202 Accepted` con un `trackingId`, mientras `worker` descuenta el cupo vía gRPC `ReservarCupo` y emite `ticketId` + `codigoValidacion`. |
| **Tipo** | Primario |
| **Referencia** | Proyecto Fase 3 — Alcance 2: Integración Nativa con Academix Pass (`RF-063` a `RF-069`, `RNF-34` a `RNF-37`, `RNF-42`). |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El **Estudiante** ingresa al detalle de un curso (`/catalogo/curso/:id`) o de una clase local (`/clase/:id`). | 2. El sistema ejecuta **Listar Talleres por Curso (`CU10-1`)**: `academix-service` verifica `academix:talleres:<codigo>` en Redis; en caso de *miss*, consulta `GET /api/catalog/eventos?curso=<codigo>`, almacena la respuesta en Redis (`TTL 60 s` y copia `:stale` `24 h`) y retorna los talleres con sus cupos disponibles. |
| 3. El **Estudiante** pulsa el botón **Reservar cupo** en un taller con disponibilidad (`CU10-2`). | 4. El cliente genera una cabecera `Idempotency-Key` (UUID v4) y envía `POST /api/academix/reservas` al API Gateway, que invoca `SolicitarReserva` por gRPC en `academix-service`. |
| | 5. `academix-service` obtiene el perfil del estudiante vía gRPC `GetPerfil(usuarioId)`, verifica que posea `carnet` registrado, firma un token JWT `HS256` (`iss=yousac`, `aud=academix`, `sub=carné`) e invoca `POST /api/reservations` en Academix. |
| | 6. El servicio `reservations` valida la idempotencia en PostgreSQL, publica la orden en la cola durable `reservas.solicitudes` de **RabbitMQ** y devuelve `202 Accepted` con `{ trackingId, estado: "pendiente" }`; `academix-service` invalida la caché del curso en Redis. |
| | 7. El **Worker** consume el mensaje de RabbitMQ, ejecuta el descuento atómico de cupo vía gRPC `ReservarCupo` contra `catalog`, genera el `ticketId` y `codigoValidacion` (`16 bytes hex`) y actualiza la reserva a `confirmada`. |
| 8. La interfaz de YoUSAC consulta periódicamente `GET /api/academix/reservas/:trackingId` (`CU10-3`) o el estudiante abre **Mis Reservas (`/mis-reservas-academix`)**. | 9. El sistema retorna el estado final `confirmada` junto con el `ticketId` y `codigoValidacion` para asistir al evento. |
| **Cursos Alternativos** | |
| **Excepción 1a (Estudiante sin carné registrado — `422`)** | Si `GetPerfil` devuelve un `carnet` vacío o nulo, `academix-service` aborta la llamada externa y retorna `FAILED_PRECONDITION`, que el API Gateway traduce a `422 Unprocessable Entity` redirigiendo al estudiante a `/cuenta` para registrar su carné (`RF-065`). |
| **Excepción 2a (Doble clic o reserva activa duplicada — Idempotencia / `409`)** | Si llegan dos peticiones con la misma `Idempotency-Key`, `reservations` retorna el mismo `trackingId` sin duplicar filas ni mensajes AMQP (`RF-069`). Si el estudiante intenta reservar nuevamente el mismo evento con otra llave teniendo ya una reserva `pendiente` o `confirmada`, responde `409 Conflict`. |
| **Excepción 3a (Cupos agotados durante el encolamiento)** | Si al procesar el mensaje en el `worker` el evento ya no cuenta con cupos (`cupos_disponibles = 0`), el `worker` marca la reserva como `rechazada` con `motivoRechazo = "Cupos agotados"` sin emitir ticket (`RF-AP-07`). |
| **Excepción 4a (Academix no disponible o Circuit Breaker abierto — Degradación elegante)** | Si Academix excede el timeout de `3 s` o acumula `≥ 5` fallos consecutivos, `sony/gobreaker` abre el circuito por `30 s`, registra `circuit_opened` en ELK y `academix-service` sirve la copia `academix:talleres:<codigo>:stale` (`stale = true`) o muestra *"Talleres no disponibles"* en `≤ 3.5 s` sin afectar el reproductor de video (`RNF-37`). |


---
---


* CDU-12 (CU11 — Fase 3): Consultar Billetera de Certificaciones, descargar diploma PDF y verificar autenticidad pública

![CDU-AP-2 Expandido](img/CDU-AP2Expandido.svg)

```mermaid
sequenceDiagram
  participant FE as Estudiante / Público
  participant GW as api-gateway (:8080)
  participant INT as academix-service (Go :50055)
  participant CERT as Academix certificates (FastAPI :3004)
  participant DB as PostgreSQL (esquema certificados)

  FE->>GW: GET /api/academix/certificados
  GW->>INT: gRPC ListarCertificados(usuarioId)
  INT->>CERT: GET /api/certificates (Bearer JWT sub=carné)
  CERT->>DB: SELECT certificados WHERE estudiante_id_ref = sub
  DB-->>CERT: filas (calcula expirado si fecha_expiracion < now())
  CERT-->>INT: 200 items[]
  INT-->>GW: ListarCertificadosResponse
  GW-->>FE: 200 OK (Billetera de Certificaciones)
  FE->>GW: GET /api/academix/certificados/:id/pdf
  GW->>INT: gRPC stream DescargarCertificado(usuarioId, id)
  INT->>CERT: GET /api/certificates/:id/pdf (timeout 10s)
  CERT->>CERT: Genera PDF con ReportLab + QR (?codigo=XXXX-...)
  CERT-->>INT: stream application/pdf
  INT-->>GW: stream FragmentoArchivo (32 KB chunks)
  GW-->>FE: 200 application/pdf
  FE->>CERT: GET /api/certificates/verify/:codigo (Público, sin auth)
  CERT->>DB: Busca por codigo_autenticidad y recalcula HMAC-SHA256
  CERT-->>FE: 200 {valido, estado, diplomaId, titular, evento, fechaEmision}
```

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU11 (Fase 3) / CDU-AP-2** |
| **Nombre del caso de uso** | **Consultar Billetera de Certificaciones, descargar certificado PDF y verificar autenticidad pública** |
| **Actores** | Estudiante, Público (verificador externo sin autenticación), `academix-service` (Go), Servicio `certificates` (Python/FastAPI `:3004`). |
| **Propósito** | Permitir que el estudiante consulte en YoUSAC los diplomas obtenidos en CertiHub, descargue su representación PDF con código QR bajo demanda y que cualquier tercero valide públicamente su autenticidad criptográfica. |
| **Visión General** | Desde **Billetera de Certificaciones (`/mis-certificaciones-academix`)**, YoUSAC consulta sin caché (`GET /api/academix/certificados`) los certificados asociados al carné del estudiante en el servicio **`certificates` (Python/FastAPI)**, para reflejar revocaciones al instante. Al solicitar la descarga del diploma, `certificates` verifica que el titular del JWT (`sub`) sea el propietario del registro (`estudiante_id_ref`), genera en memoria el PDF mediante **`ReportLab`** con un código QR que apunta a `{CERT_VERIFY_BASE_URL}/?codigo=<codigo>` y lo transmite hacia `academix-service`, el cual lo reenvía al API Gateway mediante **gRPC Server-Streaming (`stream FragmentoArchivo`)**. El endpoint público `GET /api/certificates/verify/:codigo` recalcula el `HMAC_SHA256(CERT_SIGNING_SECRET, certificado_id + estudiante_id + evento_id + fecha_emision)` en tiempo constante y devuelve los metadatos académicos sin exponer el correo del estudiante. |
| **Tipo** | Primario |
| **Referencia** | Proyecto Fase 3 — Alcance 2: Billetera de Certificaciones y Verificación Pública (`RF-072` a `RF-075`, `RNF-36`, `RNF-38`). |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El **Estudiante** accede a **Billetera de Certificaciones (`/mis-certificaciones-academix`)** desde su perfil en YoUSAC. | 2. El sistema ejecuta **Listar Certificados (`CU11-1`)**: `academix-service` resuelve el carné del estudiante, firma el JWT de integración y consulta `GET /api/certificates`, devolviendo la lista de diplomas con `diplomaId`, evento, curso, créditos, fechas, `codigoAutenticidad` y `estado` (`valido`, `revocado` o `expirado`). |
| 3. El **Estudiante** pulsa **Descargar PDF** sobre un certificado (`CU11-2`). | 4. El API Gateway invoca el RPC de streaming `DescargarCertificado`; `certificates` valida la titularidad (`estudiante_id_ref = sub`), construye el documento PDF con `ReportLab` incluyendo el código `XXXX-XXXX-XXXX-XXXX` y el QR de verificación, y transmite los fragmentos binarios hasta el navegador. |
| 5. Un **Verificador Público** escanea el código QR del PDF o ingresa el código en el portal de verificación (`CU11-3`). | 6. El servicio `certificates` procesa `GET /api/certificates/verify/:codigo`, recalcula el hash `HMAC-SHA256` contra los campos originales, registra `certificate_verified` en ELK y responde con `{ valido: true, estado: "valido", diplomaId, titular, evento, fechaEmision }`. |
| **Cursos Alternativos** | |
| **Excepción 1a (Intento de descarga de certificado ajeno — Anti-IDOR `404`)** | Si el estudiante `A` solicita el PDF de un `certificadoId` cuyo `estudiante_id_ref` pertenece al estudiante `B`, `certificates` devuelve `404 Not Found` (y `academix-service` retorna gRPC `NOT_FOUND`), impidiendo enumerar o descargar diplomas de terceros (`CA-11`). |
| **Excepción 2a (Código inexistente o firma HMAC alterada)** | Si el código consultado en `/verify/:codigo` no existe o el recálculo de `HMAC-SHA256` no coincide con la columna `hash`, el servicio retorna `{ valido: false, estado: "invalido" }`. |
| **Excepción 3a (Certificado revocado o expirado)** | Si el personal revocó el diploma (`POST /api/certificates/:id/revocar` con `X-Staff-Key`) o `fecha_expiracion < now()`, la verificación pública y la billetera informan `valido: false` y `estado: "revocado"` (o `"expirado"`), mostrando la fecha y motivo correspondiente (`CA-10`). |
| **Excepción 4a (Titular sin nombre en evento de origen)** | Si el mensaje de asistencia original no incluía `nombre` (o era vacío), `certificates` rotula explícitamente al titular en el PDF y en el verificador como **`Carné: <estudianteId>`**, sin inventar nombres ficticios ni bloquear la descarga. |


---
---


* CDU-13 (CU12 — Fase 3): Registrar asistencia en Check-in (Outbox Transaccional) y emitir certificado en CertiHub

![CDU-AP-3 Expandido](img/CDU-AP3Expandido.svg)

```mermaid
sequenceDiagram
  participant ST as Personal del Evento (CheckIn.tsx)
  participant RES as Academix reservations (:3002)
  participant PG as PostgreSQL (reservas + outbox)
  participant MQ as RabbitMQ (asistencias.registradas)
  participant CERT as Academix certificates (FastAPI :3004)
  participant CAT as Academix catalog (gRPC :50051)

  ST->>RES: POST /api/reservations/checkin {ticketId, codigoValidacion} + X-Staff-Key
  RES->>RES: Valida X-Staff-Key (timingSafeEqual) y consulta evento por gRPC
  RES->>PG: BEGIN; SELECT ... FOR UPDATE (ticketId); valida codigoValidacion y estado='confirmada'
  RES->>PG: UPDATE reserva SET estado='asistida', fecha_asistencia=NOW()
  RES->>PG: INSERT INTO reservas.outbox_asistencia (evento_id, payload, publicado=false)
  PG-->>RES: COMMIT
  RES-->>ST: 200 OK (asistencia registrada sin bloquear por RabbitMQ)
  loop Publicador Asíncrono Outbox
    RES->>PG: Reclama lote pendiente de outbox_asistencia
    RES->>MQ: Publish asistencias.registradas (messageId estable + confirm)
    MQ-->>RES: Broker ACK
    RES->>PG: UPDATE outbox_asistencia SET publicado=true
  end
  MQ->>CERT: Consume asistencias.registradas (prefetch=1)
  CERT->>CAT: gRPC ObtenerEvento(eventoId)
  CAT-->>CERT: titulo, curso_codigo, creditos, fecha
  CERT->>PG: INSERT certificados.certificado (reserva_id_ref UNIQUE, diploma_id, HMAC-SHA256)
  CERT-->>MQ: Basic.Ack
```

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU12 (Fase 3) / CDU-AP-3** |
| **Nombre del caso de uso** | **Registrar asistencia (Check-in con Outbox Transaccional) y emitir certificado en CertiHub** |
| **Actores** | Personal de Academix (actor externo autenticado con `X-Staff-Key`), Servicio `reservations` (TypeScript), PostgreSQL (`reservas.outbox_asistencia`), Message Broker (RabbitMQ), Servicio `certificates` (Python/FastAPI), Servicio `catalog` (gRPC). |
| **Propósito** | Garantizar que únicamente los estudiantes cuya asistencia presencial/virtual sea validada mediante su ticket reciban un certificado digital verificable en `≤ 10 s`, asegurando consistencia atómica entre la base de datos y el broker de mensajería. |
| **Visión General** | El personal del evento ingresa `ticketId` y `codigoValidacion` en la vista `CheckIn.tsx`, que invoca `POST /api/reservations/checkin` con la cabecera **`X-Staff-Key`** (comparada con `timingSafeEqual`). En una única **transacción SQL** en PostgreSQL, `reservations` bloquea la fila (`FOR UPDATE`), verifica `codigoValidacion` en tiempo constante, exige `estado = 'confirmada'`, actualiza a `estado = 'asistida'` e inserta el evento en la tabla **`reservas.outbox_asistencia`**. Tras el `COMMIT`, responde `200 OK` de inmediato. Un **publicador asíncrono** despacha los registros pendientes del outbox hacia la cola durable **`asistencias.registradas`** en RabbitMQ usando confirmaciones del broker y `messageId` estable. El servicio **`certificates`** consume la cola (`prefetch=1`, ack manual), obtiene los datos del curso/evento por gRPC `ObtenerEvento`, calcula el `diploma_id` (`ACX-AAAA-DIP-NNNNN`) y la firma `HMAC-SHA256`, e inserta el certificado en `estado = 'valido'` con restricción `reserva_id_ref UNIQUE`. |
| **Tipo** | Primario (Implementado en Fase 3 — Decisión `D11` y `D14`) |
| **Referencia** | Proyecto Fase 3 — Alcance 2: Emisión de Certificados en Check-in y Outbox Transaccional (`RF-070`, `RF-071`, `RNF-38`). |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El **Personal del Evento** abre el portal de Check-in e introduce el `ticketId`, el `codigoValidacion` del estudiante y su llave `X-Staff-Key` (`CU12-1`). | 2. El servicio `reservations` verifica `X-Staff-Key` en tiempo constante, consulta el evento por gRPC a `catalog` y abre una transacción en PostgreSQL bloqueando la reserva por `ticketId`. |
| | 3. `reservations` comprueba que `estado == 'confirmada'` y que `codigoValidacion` coincida, actualiza la reserva a `asistida` con `fecha_asistencia = NOW()`, inserta el evento en `reservas.outbox_asistencia` en la misma transacción y ejecuta `COMMIT`, respondiendo `200 OK` al personal y emitiendo el log `attendance_registered`. |
| | 4. El **publicador asíncrono de Outbox** reclama los eventos pendientes en lotes acotados, los publica en la cola durable `asistencias.registradas` con `messageId` estable y, tras recibir la confirmación de RabbitMQ, marca `publicado = true` (`CU12-2`). |
| | 5. El consumidor Pika en **`certificates`** recibe el mensaje, invoca `ObtenerEvento` por gRPC a `catalog` para obtener título, `curso_codigo` y créditos, genera `diploma_id` y `codigo_autenticidad` (`HMAC-SHA256`), persiste el certificado en `certificados.certificado` con `estado = 'valido'`, registra `certificate_issued` en ELK y envía `ACK` al broker (`CU12-3`). |
| **Cursos Alternativos** | |
| **Excepción 1a (Llave de personal o código de validación inválido — `401` / `403`)** | Si `X-Staff-Key` es inválida, el middleware rechaza la petición con `401` y emite el log de seguridad `staff_key_rejected`. Si `codigoValidacion` no coincide con el del ticket, la transacción hace rollback y responde `403`/`422` sin modificar la reserva. |
| **Excepción 2a (Check-in duplicado sobre el mismo ticket — `409`)** | Si la reserva ya se encuentra en estado `asistida`, `POST /api/reservations/checkin` responde `409 Conflict` y no inserta ningún evento adicional en el outbox (`CA-09`). |
| **Excepción 3a (Caída temporal de RabbitMQ durante el check-in — Resiliencia Outbox `D14`)** | Si RabbitMQ está caído al momento del check-in, la transacción SQL confirma igualmente la asistencia (`200 OK`) y deja el evento durable en `outbox_asistencia`. Cuando el broker se recupera, el publicador asíncrono reenvía el evento y `certificates` emite el diploma sin pérdida de datos. |
| **Excepción 4a (Reentrega de mensaje AMQP — Consumidor idempotente)** | Si un mensaje se entrega más de una vez (entrega *at-least-once*), `certificates` detecta la colisión en la restricción `reserva_id_ref UNIQUE`, evita duplicar el certificado y envía `ACK` de forma segura. |


---
---


* CDU-14 (CU13 — Fase 3): Auditar eventos de negocio, trazabilidad distribuida y accesos no autorizados en Kibana (Stack ELK)

```mermaid
flowchart LR
  subgraph GKE["GKE Autopilot (ns: yousac)"]
    GW["api-gateway
(pino JSON + TRUST_PROXY_HOPS=2)"]
    ID["identity-service
(pino JSON login_failed)"]
    ACX["academix-service
(slog JSON ECS)"]
    FB1["Filebeat DaemonSet
(readOnly /var/log, non-root)"]
    GW & ID & ACX --> FB1
  end
  subgraph K3S["K3s Academix + VMs"]
    SVCS["catalog / reservations /
worker / certificates
(pino & structlog JSON)"]
    FB2["Filebeat DaemonSet
+ systemd Filebeat"]
    SVCS --> FB2
  end
  subgraph OBS["obs-vm (e2-standard-2 / Docker Compose)"]
    LS["Logstash :5044
(TLS PKCS#8 + filtro campos sensibles)"]
    ES[("Elasticsearch :9200
ILM: logs-7d / audit-30d")]
    KB["Kibana :5601
Dashboard Operación y Seguridad"]
    NG["Nginx :443
TLS + Basic Auth"]
    LS --> ES --> KB --> NG
  end
  FB1 -->|"Beats TLS :5044"| LS
  FB2 -->|"Beats TLS :5044"| LS
```

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CU13 (Fase 3)** |
| **Nombre del caso de uso** | **Auditar eventos de negocio, trazabilidad distribuida y accesos no autorizados en Kibana (Stack ELK)** |
| **Actores** | Administrador de TI / DevOps, Filebeat (DaemonSets en GKE/K3s y demonios systemd en VMs), Logstash (`:5044` TLS), Elasticsearch (`:9200` ILM), Kibana (`:5601`) detrás de Nginx (`:443` TLS + Basic Auth). |
| **Propósito** | Centralizar en tiempo real (`≤ 30 s`) los logs de todos los contenedores y máquinas virtuales de YoUSAC y Academix, permitiendo filtrar por severidad, auditar intentos de acceso no autorizados con la IP real del cliente y rastrear transacciones entre plataformas mediante `correlation_id`. |
| **Visión General** | Los contenedores en GKE Autopilot (`ns: yousac`) y K3s (`ns: academix`) emiten logs en stdout/stderr que son recolectados por **Filebeat 8.15.0 DaemonSet** (montando `/var/log/containers` en modo `readOnly` sin privilegios en Autopilot) y enviados con cifrado TLS (`ca.crt`) hacia **Logstash (`:5044`)** en `obs-vm`. Logstash normaliza `log.level` (`INFO`, `WARN`, `ERROR`), elimina campos sensibles por defensa en profundidad (`password`, `token`, `cookie`, `codigoValidacion`, `x-staff-key`) y etiqueta los eventos con `event.category` en `["audit", "authentication", "authorization"]` para indexarlos tanto en **`audit-YYYY.MM.dd`** (retención ILM de `30 días`) como en **`yousac-logs-YYYY.MM.dd`** o **`academix-logs-YYYY.MM.dd`** (retención ILM de `7 días`). **Kibana** importa automáticamente los *data views* y el dashboard *"YoUSAC + Academix — Operación y Seguridad"*. |
| **Tipo** | Primario (Gobernanza y Observabilidad Unificada — Fase 3) |
| **Referencia** | Proyecto Fase 3 — Requisitos Stack ELK (`RF-076` a `RF-079`, `RNF-39` a `RNF-41`). |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. Los microservicios de **YoUSAC** y **Academix** procesan peticiones de negocio o intentos de autenticación, propagando `X-Correlation-Id` / `x-correlation-id` (`CU13-1`). | 2. Cada servicio escribe en stdout una línea JSON conforme al contrato ECS (`@timestamp`, `log.level`, `service.name`, `service.system`, `correlation_id`, `event.category`, `event.action`, `source.ip`). |
| | 3. Los **Filebeat DaemonSets** (GKE y K3s) y agentes `systemd` (VMs) leen los contenedores, decodifican el JSON (`decode_json_fields`), enriquecen con metadata de Kubernetes y transmiten los lotes por **TLS (`:5044`)** hacia Logstash en `obs-vm`. |
| | 4. **Logstash** sanea posibles secretos, clasifica la severidad en mayúsculas y envía cada documento a **Elasticsearch**, que aplica las políticas ILM `logs-7d` y `audit-30d`. |
| 5. El **Administrador de TI / DevOps** ingresa a `https://<OBS_VM_EXTERNAL_IP>/` autenticándose con **Basic Auth** en Nginx y abre el dashboard *"YoUSAC + Academix — Operación y Seguridad"* (`CU13-2`). | 6. **Kibana** presenta los 7 paneles: eventos por severidad (`INFO`/`WARN`/`ERROR`), errores top-N por servicio, línea de tiempo y tabla de intentos de acceso no autorizados (`login_failed`, `access_denied`, `integration_token_rejected`, `staff_key_rejected`) con `source.ip` real, top IPs con fallos, búsqueda de auditoría (`audit-*`), métricas de reservas/certificados y salud de la integración (`duration_ms`, `circuit_opened`). |
| 7. El **Administrador de TI** filtra en **Discover** por el `correlation_id` de una reserva (`CU13-3`). | 8. **Kibana** retorna en orden cronológico los documentos de `api-gateway`, `academix-service`, `reservations`, `worker` y `certificates` correspondientes a esa misma transacción distribuida (`CA-13`). |
| **Cursos Alternativos** | |
| **Excepción 1a (Servicios con logs en texto plano fuera del alcance JSON)** | Cuando Filebeat recolecta líneas no JSON (p. ej. `catalog-service`, `playback-service`, `analytics-service`, Redis, RabbitMQ o Traefik), Logstash aplica `skip_on_invalid_json => true`, asigna `log.level = "INFO"` y conserva el mensaje íntegro junto con `service.name` extraído de Kubernetes. |
| **Excepción 2a (Filtrado de campos confidenciales en Logstash)** | Si por error un componente incluye `password`, `token`, `authorization`, `cookie`, `codigoValidacion` o `x-staff-key` en el JSON, el filtro `mutate { remove_field => [...] }` de Logstash los purga antes de indexar en Elasticsearch. |
| **Excepción 3a (Múltiples intentos de login fallidos detrás del Load Balancer de GKE)** | Gracias a `TRUST_PROXY_HOPS=2` en el `api-gateway`, Express resuelve la IP real del cliente desde `X-Forwarded-For` en lugar de la IP interna del balanceador de GCP, permitiendo identificar en Kibana la `source.ip` exacta del atacante (`CA-12`). |



<!-- ///////////////////////////////////////////////////////// aca inicia otra area///////////////////////////////////////////////////////// -->
---
---

# Vista de Arquitectura (Modelo 4+1 vistas de Krutchten) 
Documentación completa de las 5 vistas: Vista Lógica, Vista de Procesos,  Vista Física, Componentes y Despliegue. En esta primera vista se muestra de manera general la arquitectura de la plataforma **YoUSAC**, incluyendo los microservicios, bases de datos y flujos de comunicación entre ellos.

* CDU-1: Gestión de Identidad y Permisos (RBAC)

![CDU1](img/Modelo4+1VistasCDU1.svg)

* CDU-2: Exploración y Visualización de Clases (VOD)

![CDU2](img/Modelo4+1VistasCDU2.svg)

* CDU-3: Control de Avance y Checkpoints

![CDU3](img/Modelo4+1VistasCDU3.svg)

* CDU-4: Analítica de Tendencias y Recomendaciones

![CDU4](img/Modelo4+1VistasCDU4.svg)

* CDU-5: Sistema de Notificaciones Automáticas

![CDU5](img/Modelo4+1VistasCDU5.svg)

* CDU-6: Sistema de Generación de Clases y Carga Masiva

![CDU6](img/Modelo4+1VistasCDU6.svg)

* CDU-7: Segmentación de Clases por Capítulos Temáticos

![CDU7](img/Modelo4+1VistasCDU7.svg)

* CDU-8: Repositorio de Material Adjunto y Recursos de Laboratorio

![CDU8](img/Modelo4+1VistasCDU8.svg)

* CDU-11: Explorar catálogo y reservar cupo
![Modelo 4+1 — CDU-AP-1](img/Modelo4+1VistasCDU-AP1.png)

* CDU-12: Verificar credencial o diploma
![Modelo 4+1 — CDU-AP-2](img/Modelo4+1VistasCDU-AP2.png)

* CDU-13: Emitir certificado
![Modelo 4+1 — CDU-AP-3](img/Modelo4+1VistasCDU-AP3.png)



---

## Vista de Despliegue (Física) — Kubernetes / GKE

Representa la topología objetivo del **entorno de producción** sobre Google Kubernetes Engine, con la que se satisfacen los RNF-21 a RNF-27 y RNF-30.

![VistaDespliegueK8s](img/Vista_Despliegue_K8s.png)

| Elemento | Decisión de diseño | RNF que satisface |
| :--- | :--- | :--- |
| **Ingress Controller** | Único punto de entrada HTTP/HTTPS del clúster; enruta hacia el Frontend y el API Gateway. Ningún pod es alcanzable directamente desde fuera. | RNF-25 |
| **Deployments** | Cada microservicio con **mínimo 2 réplicas**, `requests`/`limits` de CPU y memoria declarados, y *liveness* + *readiness probes*. | RNF-21, RNF-22, RNF-23 |
| **Services ClusterIP** | La malla gRPC interna (`:50051` a `:50054`) se expone **solo dentro del clúster**. Sin NodePort ni LoadBalancer. | RNF-24 |
| **ConfigMaps y Secrets** | Las credenciales, URLs de servicio y el secreto JWT se inyectan como variables de entorno; nada en texto plano en los manifiestos. | RNF-26 |
| **MySQL y Redis fuera de los pods** | La persistencia vive en instancias administradas o `PersistentVolumeClaims`, nunca en el sistema de archivos efímero de un pod. | RNF-27 |
| **Container Registry** | Las imágenes se construyen y publican desde el pipeline de CI con versionado semántico; los nodos solo hacen *pull*. Está prohibido construir imágenes dentro del clúster. | RNF-29 |
| **Rolling updates** | Las actualizaciones se aplican sin indisponibilidad percibida por el usuario final. | RNF-30 |



## Vista de Despliegue (Física) - Docker Compose / VM de desarrollo

![Vista de Despliegue](img/VistaDespliegue_AcademixPass.png)

Topología física de la VM de desarrollo y actores externos:
- **VM de desarrollo (/opt/academix):** Instancia con Docker Engine y Docker Compose que ejecuta 6 contenedores:
  - `caddy:2`: Reverse proxy y terminador TLS público (puertos `:80` y `:443`).
  - `academix-catalog`: Servicio de catálogo (`:3001` HTTP, `:50051` gRPC internos).
  - `academix-reservations`: Servicio productor de reservas (`:3002` HTTP interno).
  - `academix-worker`: Consumidor asíncrono (`:3003` healthcheck interno).
  - `rabbitmq:3.13-management`: Message Broker AMQP (`:5672` interno).
  - `postgres:16`: Base de datos relacional (`:5432` interno) con esquemas `catalogo` y `reservas`.
- **Borde único (Regla R9):** Solo los puertos 80, 443 (web) y 22 (SSH administrativo) están abiertos en el firewall; la comunicación inter-servicios ocurre exclusivamente dentro de la red privada puente de Docker.
- **Volúmenes persistentes:** `caddy_data` (certificados TLS), `rabbitmq_data` (mensajes durables) y `pg_data` (almacenamiento de base de datos).
- **Despliegue inmutable (Regla R8):** Prohibido el uso de la directiva `build:` en la VM. Las imágenes se descargan directamente desde el Container Registry (`ghcr.io`).

---

## Síntesis de las 4+1 Vistas de Kruchten en la Fase 3 (YoUSAC ↔ Academix Pass & CertiHub + Stack ELK)

| Vista de Kruchten | Componentes Incorporados en Fase 3 | Contratos y Mecanismos Clave |
| :--- | :--- | :--- |
| **Vista Lógica** | Microservicio `academix-service` (Go `:50055`) en YoUSAC; microservicio `certificates` (Python/FastAPI `:3004`) y extensión de `catalog`, `reservations` y `worker` en Academix; páginas `MisReservasPage`, `MisCertificacionesPage` y bloque `TalleresAcademix` en React. | Contrato `backend/proto/academix.proto` (`IntegracionAcademixService`), API REST `/api/academix/*` en Gateway, API `/api/certificates/*` y `/api/reservations/checkin` en Academix, esquemas PostgreSQL `catalogo`, `reservas` (`outbox_asistencia`) y `certificados`. |
| **Vista de Procesos** | Flujos asíncronos e idempotentes entre ambos clústeres y recolección continua de telemetría de logs. | Reserva asíncrona vía cola durable `reservas.solicitudes` en RabbitMQ (`202 Accepted`); emisión de certificado desacoplada mediante **Outbox Transaccional** (`reservas.outbox_asistencia` → cola `asistencias.registradas`); Circuit Breaker (`sony/gobreaker`), caché Redis con copia `:stale` (`24 h`) y streaming gRPC de PDFs. |
| **Vista de Desarrollo** | Organización políglota por capas e inyección de dependencias (`cmd/server`, `internal/service`, `internal/clients`, `internal/cache` en Go; `app/routers`, `app/services`, `app/repositories`, `app/messaging` en FastAPI). | Pipeline CI/CD en `.github/workflows/ci-cd.yml` con jobs de pruebas unitarias (`test-academix-service`, `pytest`), construcción multi-servicio hacia `ghcr.io`, Terraform (`infra/terraform/obs-vm.tf`) y playbooks Ansible (`site.yml`, `observability.yml`). |
| **Vista de Despliegue (Física)** | Tres dominios de ejecución en GCP interconectados por HTTPS y Beats TLS: (1) **GKE Autopilot** (`yousac-gke`, `ns: yousac`), (2) **K3s** (`vm-production-k3s`, `ns: academix` y `ns: logging`), y (3) **`obs-vm`** (`e2-standard-2` con Docker Compose `/opt/elk`). | Comunicación saliente GKE → K3s por HTTPS (`:443`) con JWT `HS256` (`sub=carné`); recolección de logs desde Filebeat DaemonSets (GKE y K3s) y `systemd` (VMs) hacia Logstash (`:5044` TLS PKCS#8) → Elasticsearch (`127.0.0.1:9200` ILM) → Kibana (`127.0.0.1:5601`) → Nginx (`:443` TLS + Basic Auth). |
| **Vista de Escenarios (+1)** | Casos de uso integrados `CU10` a `CU13` y criterios de aceptación `CA-01` a `CA-15`. | Trazabilidad extremo a extremo con `correlation_id` desde el navegador hasta el worker y el emisor de certificados, auditable en Kibana en `≤ 30 s`. |

---

## Vista de Despliegue (Física) — Integración Fase 3 (GKE Autopilot + K3s Academix + Stack ELK en `obs-vm`)

> Para consultar los procedimientos paso a paso de aprovisionamiento con Terraform, configuración automatizada con Ansible, despliegue en K3s y GKE Autopilot, variables de entorno y comandos de verificación, revise el **[Manual de Despliegue Completo (Fase 3 + Stack ELK)](docs/Manual_Despliegue.md)** y el **[Manual de Uso del Sistema](docs/MANUAL_DE_USO.md)**.

![Vista de Despliegue Fase 3 y Stack ELK](img/Vista_Despliegue_Fase3_ELK.png)

### Flujo de Aprovisionamiento y Despliegue Automatizado (Terraform + Ansible + K3s + GKE)

![Flujo de Aprovisionamiento y Despliegue Fase 3](img/Flujo_Despliegue_Fase3_ELK.png)

| Dominio / Nodo Físico | Componentes Desplegados | Decisiones de Seguridad y Resiliencia | RNF que satisface |
| :--- | :--- | :--- | :--- |
| **GKE Autopilot (`yousac-gke`, `ns: yousac`)** | `api-gateway` (`TRUST_PROXY_HOPS=2`), `academix-service` (Go `:50055`), `identity-service` (`:50051`), `catalog-service`, `playback-service`, `analytics-service`, `federation-service`, `redis:7-alpine`, sidecar `cloud-sql-proxy` → Cloud SQL MySQL 8.0, y `filebeat` DaemonSet (`ns: yousac`). | `academix-service` opera sin base de datos propia (*stateless*), firma JWT `HS256` (`exp ≤ 5 min`), protege llamadas salientes con timeout (`3 s`), Circuit Breaker y caché Redis `:stale` (`24 h`). Filebeat corre sin privilegios (`readOnly: true` sobre `/var/log/containers` y `emptyDir`). | RNF-34, RNF-35, RNF-36, RNF-37, RNF-40, RNF-42, RNF-44 |
| **Clúster K3s (`vm-production-k3s`, `ns: academix` y `ns: logging`)** | Ingress Traefik (`:80/:443` + `cert-manager` Let's Encrypt), `catalog` (`:3001`/`:50051`), `reservations` (`:3002` + Outbox), `worker` (`:3003`), `certificates` (FastAPI `:3004`), `rabbitmq:3.13`, `postgres:16`, y `filebeat` DaemonSet (`ns: logging`) + Filebeat `systemd`. | Check-in atómico en PostgreSQL con tabla `reservas.outbox_asistencia` y publicación asíncrona confirmada hacia `asistencias.registradas`; emisión idempotente de diplomas con firma `HMAC-SHA256` y PDF `ReportLab` con QR. | RNF-35, RNF-38, RNF-40, RNF-43, RNF-44 |
| **VM de Observabilidad (`obs-vm`, `e2-standard-2`, `/opt/elk`)** | Contenedores Docker Compose: `logstash` (`:5044` Beats TLS con llave PKCS#8), `elasticsearch` (`127.0.0.1:9200`, `xpack.security.enabled=true`, heap `2 GB`), `kibana` (`127.0.0.1:5601`) y `nginx` (`:443` TLS + Basic Auth). | Firewall GCP restringe `5044/tcp` exclusivamente al CIDR de pods de GKE (`10.20.0.0/14`) e IPs públicas de las VMs de Academix; `9200` y `5601` escuchan solo en `loopback`; políticas ILM `logs-7d` y `audit-30d` purgan índices automáticamente. | RNF-39, RNF-40, RNF-41, RNF-42, RNF-44 |

---
---


<!-- ///////////////////////////////////////////////////////// aca inicia otra area///////////////////////////////////////////////////////// -->

# Diagrama de Arquitectura de Alto Nivel / Bloques General 
Esquema macro integrado que ilustra la topología completa (VPC, Ingress, Pods gRPC, BD externa, ELK, Prometheus, Grafana, Catálogo federado y conexión con Academix Pass). 

![Limpieza](img/diagrama-arquitectura-general.svg)




<!-- ///////////////////////////////////////////////////////// aca inicia otra area///////////////////////////////////////////////////////// -->
***


## Diagrama de flujo del Pipeline CI/CD

El ciclo de integración y entrega está automatizado con **GitHub Actions**, en el workflow `.github/workflows/ci-cd.yml`. El diagrama representa el flujo completo, desde el disparador hasta la publicación de las imágenes en el Container Registry.

![PipelineCICD](img/diagrama-pipeline-cicd.svg)



***


<!-- ///////////////////////////////////////////////////////// aca inicia otra area///////////////////////////////////////////////////////// -->

# Matriz de Decisiones Técnicas (Qué, Por qué y Para qué)

Justificación técnica de las decisiones de infraestructura, observabilidad, calidad y analítica de **YoUSAC**, que convive con **Academix Pass & CertiHub**.


| Decisión | Qué | Por qué | Para qué | Alternativas descartadas | Estado |
|---|---|---|---|---|---|
| **Terraform** (IaC) | Describe en archivos `.tf` la VPC, subredes pública y privada, Cloud NAT, firewall, IP global estática y el clúster GKE Autopilot de YoUSAC. El estado vive en un bucket de GCS con prefijo propio y bloqueo. El bucket de Material Adjunto se adopta con `import`. | La consigna prohíbe crear recursos por consola. Un archivo declarativo es versionable, revisable en un PR y **idempotente**: aplicarlo dos veces no duplica nada. El estado remoto permite que el runner efímero de GitHub Actions sepa qué ya existe. | Reproducir el entorno completo desde cero con un tag, evitar la deriva entre lo desplegado y lo documentado, y poder destruir y recrear el ambiente para ahorrar costo. | Consola web (no reproducible ni auditable); scripts `gcloud` imperativos (no detectan cambios ni deriva); Deployment Manager (específico de GCP y en desuso). |  YoUSAC y Academix, con estados separados |
| **Ansible** | Configura de forma desatendida lo que Terraform crea. En YoUSAC aplica Secrets, ConfigMap, Deployments, Services, Redis con PVC e Ingress en GKE con el módulo `kubernetes.core`. En Academix instala Docker, Docker Compose, K3s, usuarios de despliegue y SSH seguro en las 2 VMs. | Terraform aprovisiona recursos pero no es la herramienta adecuada para configurar su interior. Ansible no necesita agente, es declarativo y reejecutable, y los secretos llegan por variables de entorno sin escribirse en el repo. | Dejar los entornos listos y homogéneos sin pasos manuales, y separar responsabilidades: Terraform crea, Ansible configura y despliega. | Scripts bash con `envsubst` (frágiles, sin control de estado); Helm (más piezas para una app de tamaño académico); configurar a mano por SSH (no reproducible). | implementado |
| **ELK Stack + Filebeat (`D7`, `D8`, `D9`)** | **Elasticsearch 8.15.0**, **Logstash 8.15.0** (`:5044` TLS con llave PKCS#8) y **Kibana 8.15.0** detrás de **Nginx (`:443` TLS + Basic Auth)** en una VM dedicada **`obs-vm` (`e2-standard-2`)** aprovisionada con Terraform y configurada con Ansible (`observability.yml`). Recolección mediante **Filebeat 8.15.0 DaemonSet sin privilegios** en GKE Autopilot (`/var/log/containers` en `readOnly`, registro en `emptyDir`), DaemonSet en K3s y servicio `systemd` en VMs. | GKE Autopilot no es adecuado para alojar Elasticsearch (heap fijo y almacenamiento) y prohíbe contenedores privilegiados, pero permite montar `/var/log` en solo lectura. Además, `obs-vm` con IP estática y firewall acotado recibe por `:5044` TLS los logs tanto de GKE como del clúster K3s de Academix ubicado en otro proyecto GCP. | Centralizar el 100 % de los logs en `≤ 30 s`, auditar accesos fallidos (`login_failed`, `access_denied`) con IP real, correlacionar trazas entre sistemas mediante `correlation_id` y aplicar retención automática ILM (`logs-7d` y `audit-30d`). | Fluent Bit privilegiado (rechazado por GKE Autopilot sin allowlist); Elasticsearch dentro de Autopilot (costo y restricciones de kernel/memoria); solo `kubectl logs` (efímero y sin correlación). | ✅ Implementado (`obs-vm` + GKE + K3s) |
| **`academix-service` (`D1`, `D2`, `D3`, `D4`)** | Microservicio *stateless* en **Go 1.23** expuesto por **gRPC en `:50055`** dentro de YoUSAC, sin base de datos propia. Resuelve el carné en `identity-service` (`GetPerfil`), firma un **JWT efímero `HS256`** (`sub=carné`, `exp ≤ 5 min`), une cursos por `curso.codigo` (`MADISC`, `AED`, `POO`, `BD1`, `SO1`, `RC1`), cachea talleres en Redis (`TTL 60 s` + copia `:stale` `24 h`) y protege las llamadas HTTP hacia Academix con timeout (`3 s`), reintentos y **Circuit Breaker (`sony/gobreaker`)**. | La integración saliente requiere resiliencia (caché, timeouts, circuit breaker y transformación de identidad) concentrada en un único punto que respete la regla de comunicación interna por **gRPC** desde el API Gateway y no confunda responsabilidades con `federation-service`. | Permitir que el estudiante consulte talleres, reserve cupo con `Idempotency-Key` y descargue certificados PDF por streaming sin que una caída de Academix degrade el reproductor de video de YoUSAC. | Llamar a Academix directo desde el frontend (expone secretos y rompe CORS/autenticación); llamar por HTTP desde el API Gateway sin servicio gRPC (viola la arquitectura interna gRPC); compartir base de datos entre sistemas (acoplamiento prohibido). | ✅ Implementado |
| **Servicio `certificates` y Emisión en Check-in (`D5`, `D6`, `D11`)** | Nuevo microservicio en **Python 3.12 + FastAPI (`:3004`)** en Academix (CertiHub) con esquema propio `certificados` en PostgreSQL (`psycopg` sin joins entre esquemas). Consume la cola `asistencias.registradas`, consulta `catalog` por gRPC (`ObtenerEvento`), emite diplomas únicamente tras el **check-in del ticket**, firma códigos de autenticidad con **`HMAC-SHA256`** y genera PDFs bajo demanda con **`ReportLab` + QR** hacia el verificador público. | Emitir el certificado al confirmar la reserva certificaría a quien reservó pero no asistió; emitirlo en el check-in valida un hecho comprobado usando el `codigoValidacion` del ticket. Python + `ReportLab` resuelve la generación gráfica del PDF y el código QR sin dependencias pesadas. | Entregar al estudiante en su Billetera de YoUSAC (`≤ 10 s` tras el check-in) un diploma descargable en PDF y verificable públicamente sin sesión ni exposición de datos sensibles. | Emitir al reservar (certifica inasistencias); emitir por lote al final del semestre (no demostrable en tiempo real); almacenar PDFs pregenerados en disco (costo e inconsistencia si cambia el estado a `revocado`). | ✅ Implementado |
| **Outbox Transaccional de Asistencia (`D14`)** | Tabla `reservas.outbox_asistencia` en PostgreSQL escrita en la **misma transacción SQL** que actualiza la reserva a `estado = 'asistida'` durante `POST /reservations/checkin`, acompañada de un publicador asíncrono con confirmaciones de RabbitMQ (`messageId` estable) hacia `asistencias.registradas` y deduplicación por `reserva_id_ref UNIQUE` en `certificates`. | PostgreSQL y RabbitMQ no comparten una transacción atómica: publicar antes del `COMMIT` podría emitir un diploma si SQL falla, y publicar después sin outbox perdería el certificado si RabbitMQ está caído durante el check-in. | Garantizar entrega *at-least-once* sin pérdida de certificados aunque el broker sufra caídas transitorias, respondiendo `200 OK` al personal inmediatamente después del `COMMIT`. | Publicación directa sin outbox (pierde el evento de asistencia si RabbitMQ falla tras el `COMMIT`); transacciones distribuidas XA/2PC (complejidad y bloqueo entre motores); aplicar outbox a solicitudes de reserva (descartado: allí se mantiene `503 Retry-After` inmediato). | ✅ Implementado |
| **Trazabilidad `correlation_id` y `TRUST_PROXY_HOPS` (`D12`, `D13`)** | Middleware en `api-gateway` que genera o preserva `X-Correlation-Id`, lo inyecta en la metadata gRPC (`x-correlation-id`) hacia los microservicios y lo propaga hasta RabbitMQ; configuración `TRUST_PROXY_HOPS=2` en GKE (`1` en Compose con Caddy). | Detrás del Load Balancer externo de GKE hay dos saltos de proxy antes de Express; sin `TRUST_PROXY_HOPS=2`, `req.ip` e `ip_origen` registraban la IP interna del balanceador en vez de la del cliente. | Auditar con precisión la IP real en intentos de login fallidos (`CA-12`) y reconstruir en Kibana la traza completa de una reserva a través de los 5 servicios (`CA-13`) sin alterar los mensajes `.proto` existentes. | Pasar `correlation_id` dentro de cada mensaje `.proto` (obligaría a romper y regenerar todos los contratos existentes); dejar `trust proxy` desactivado (oculta la IP real del atacante en auditoría). | ✅ Implementado |
| **Prometheus** | Recolector de métricas por *scraping* de `/metrics` de pods y nodos, con serie temporal y reglas de alerta. En Academix se despliega con un HelmChart de K3s y se verifica que los *targets* estén arriba. | Un modelo *pull* encaja con Kubernetes: descubre pods solo y no exige que cada servicio sepa dónde reportar. Permite alertar por estado real (disponibilidad, reinicios, consumo). | Medir la salud y la capacidad de los servicios y disparar alertas antes de que un usuario note la falla; base cuantitativa para dimensionar réplicas y recursos. | Solo Cloud Monitoring (menos portable); agentes *push* tipo StatsD (más configuración por servicio); sin métricas (decidir a ciegas). | implementado |
| **Grafana** | Visualización de las métricas de Prometheus con dashboards provisionados desde código (infraestructura y negocio). | Los datos de Prometheus son difíciles de leer en crudo. Provisionar dashboards como código evita configurarlos a mano en la interfaz y los hace reproducibles con cada despliegue. | Dar a quien opera y a quien evalúa una vista única del estado del sistema: CPU y memoria por pod, reinicios, solicitudes y, en el negocio, uso del catálogo y reproducciones. | Gráficas manuales en la consola de GCP (no versionadas); Kibana para métricas (no es su fortaleza). | implementado |
| **Smoke Tests** | Verificaciones rápidas después del despliegue: la URL pública responde 200 por HTTPS, la API de federación contesta y un login de prueba funciona; si fallan, el job falla y se revierte con `kubectl rollout undo`. En Academix son `curl` con reintentos y espera a que el certificado esté listo. | Los tests unitarios prueban código en aislamiento, no que el entorno desplegado funcione de punta a punta (Ingress, certificado, secretos, conexión a Cloud SQL). Un Deployment puede quedar «Running» y aun así devolver errores. | Detectar al instante un despliegue roto antes de que lo vea un usuario, y que el pipeline tenga un criterio objetivo de éxito. | Verificación manual (lenta y olvidable); basarse solo en `rollout status` (no prueba la ruta completa); tests E2E completos (más lentos y frágiles para cada despliegue). | implementado |
| **Algoritmo de Recomendación** (`popularidad_valoracion_v2`) | Filtrado colaborativo simplificado en `analytics-service`. Para cada clase candidata calcula `score = (vistas / máx. vistas) × 0.6 + (promedio de valoración / 5) × 0.4`, escalado a 0–100. Excluye lo que el usuario ya vio, toma un grupo 5 veces mayor que el límite para que una clase menos vista pero mejor valorada pueda competir, ordena y devuelve las mejores. El ranking se cachea en Redis y cada recomendación se guarda en `recomendacion_usuario`. | La versión 1 ordenaba solo por popularidad y premiaba clases muy vistas pero mal valoradas. Combinar popularidad con calidad percibida da mejores resultados sin necesitar un modelo entrenado. Los pesos 0.6 y 0.4 son constantes explícitas y fáciles de ajustar. Es determinista y se prueba con tests unitarios. | Sugerir contenido relevante a cada estudiante y mejorar la retención, con respuesta rápida gracias a la caché y con trazabilidad de qué se recomendó, a quién, cuándo y con qué versión del algoritmo. | Orden solo por vistas (v1: sesgado a lo popular); filtrado colaborativo personalizado o modelos de ML (requieren más datos de los que hay y más infraestructura); aleatorio (sin valor). Limitación conocida: no personaliza por historial individual ni incluye aún las clases federadas. | implementado |






***
<!-- ///////////////////////////////////////////////////////// aca inicia otra area///////////////////////////////////////////////////////// -->

# Matriz SOLID — Módulos de Federación e Integración

Análisis de dónde, cómo y por qué se aplicaron los cinco principios en los módulos que integran YoUSAC con el catálogo del Grupo 10 y exponen el catálogo propio.

**Módulos analizados**

| Módulo | Ruta | Responsabilidad |
|---|---|---|
| `federation-service` | `backend/services/federation-service/src/` (`server.ts`, `peerClient.ts`, `mapper.ts`) | Único componente que habla con el aliado |
| Adaptador del gateway | `backend/api-gateway/src/federation/externalCatalog.ts` | Convierte clases externas al formato de las locales |
| API de federación | `backend/api-gateway/src/routes/federationRoutes.ts` | Expone el catálogo de YoUSAC al aliado |
| Buscador unificado | `backend/api-gateway/src/routes/catalogRoutes.ts` (`/buscar`) | Mezcla clases locales y externas |
| Interfaz | `frontend/src/components/OrigenBadge.tsx`, `ResultadosClases.tsx` | Etiqueta de origen y resultados |

| Principio | Dónde | Cómo | Por qué | Límite honesto / mejora |
|---|---|---|---|---|
| **S — Responsabilidad única** | `mapper.ts`, `peerClient.ts` y `server.ts` en `federation-service`; `externalCatalog.ts`; `federationRoutes.ts`; `OrigenBadge` y `ResultadosClases` | Cada archivo cambia por una sola razón. `mapper.ts` solo traduce el contrato del aliado al formato interno con funciones puras, sin red. `peerClient.ts` solo hace HTTP con timeout y caché. `server.ts` solo enruta y degrada con elegancia cuando el aliado falla. En el gateway, `externalCatalog.ts` solo convierte ids y formatos; la validación de la llave (`requireFederationKey`) está separada de los manejadores de ruta. En el frontend, `OrigenBadge` solo pinta la etiqueta y `ResultadosClases` solo busca y pagina. | Si el aliado cambia su contrato, solo se toca el mapper; si cambia la política de reintentos o caché, solo el cliente. Las funciones puras se prueban sin servidor: las 8 pruebas del mapper corren en milisegundos. | `catalogRoutes.ts` ya concentra muchas rutas y la de `/buscar` suma lógica de mezcla; sería más limpio extraerla a un servicio de búsqueda. |
| **O — Abierto/cerrado** | Gateway (`esClaseExterna` en las rutas de detalle, capítulos y materiales); `catalog-service`, `playback-service` y `analytics-service`; `OrigenBadge` | La integración se agregó **extendiendo** sin modificar los servicios existentes: no cambió el `.proto` de catálogo, ni la base de datos, ni los servicios de reproducción y analítica. Una clase externa recibe un id sintético (`1.000.000.000 + id del aliado`) y por eso apuntes, marcadores, avance y foro funcionan sin tocar su código. `OrigenBadge` pinta cualquier origen por `tipo` y `etiqueta`, así que un tercer origen no exige cambiar la interfaz. | Evita regresiones en módulos ya probados y desplegados: añadir federación no pone en riesgo el catálogo local. | **Parcial.** Las rutas del gateway sí se editaron con una rama `if` por clase externa, y el id sintético asume un solo aliado. Para varios aliados convendría un registro de proveedores (patrón estrategia) en lugar de ramas. |
| **L — Sustitución de Liskov** | `detalleExternoComoLocal`, `capitulosExternosComoLocal`, `materialesExternosComoLocal` | Una clase externa se entrega con **la misma forma** que una local (`resumen`, `fechaImpartida`, capítulos, materiales). `ClaseDetailPage`, `YouTubePlayer`, `NotesEditor` y `ChapterMarkers` la consumen sin saber de dónde viene; solo la agrupan con un campo extra `origen`. | Se puede sustituir una clase local por una externa sin que los consumidores se rompan, que es lo que hace posible la «reproducción híbrida» transparente. | **Parcial.** La sustitución no es total: la página debe consultar `origen.tipo` para ocultar «Inscribirme» (no hay sección local), y el material externo trae `urlExterna` en lugar de descarga propia. Es una excepción localizada y documentada. |
| **I — Segregación de interfaces** | Contrato de federación v1 (`docs/federacion-api.md`); API interna de `federation-service`; `OrigenBadge` | El contrato público tiene solo 3 operaciones de lectura (`/info`, `/clases`, `/clases/{id}`): el aliado no ve nada del resto del sistema. El `federation-service` ofrece al gateway solo `/health`, `/clases` y `/clases/:id`, sin exponer la llave ni los detalles HTTP del aliado. `OrigenBadge` recibe únicamente el objeto `origen`, no la clase completa. | Cada consumidor depende solo de lo que usa; reduce el acoplamiento y la superficie de ataque (solo `GET`, autenticación por llave). Cambiar el catálogo interno no obliga a cambiar el contrato. | El gateway recibe las respuestas del servicio como `any`; tipar los DTO compartidos reforzaría el contrato. |
| **D — Inversión de dependencias** | Gateway → `federation-service`; `federation-service` → configuración; frontend → `catalogApi`; Kubernetes (ConfigMap y Secret) | El gateway depende de una **URL abstracta** (`FEDERATION_SERVICE_URL`), no del aliado concreto. El servicio depende de `FEDERATION_PEER_URL` y `FEDERATION_PEER_KEY`, inyectados por entorno: cambiar de Grupo 10 a otro grupo es un cambio de configuración, no de código. La llave vive solo en un Secret. El mapper depende de la **forma del contrato**, no del cliente HTTP. La interfaz consume `catalogApi`, no `fetch` directo. | Los módulos de alto nivel (búsqueda, reproducción) no dependen de los detalles de bajo nivel (URL, formato, llave del aliado). Permite desplegar el mismo código en cualquier entorno y probar sin red. | **Parcial.** `peerClient.ts` importa la configuración y `fetch` directamente, sin una interfaz inyectable; por eso las pruebas cubren el mapper pero no el cliente. Definir una interfaz `PeerClient` e inyectarla en `server.ts` permitiría simular al aliado en las pruebas. |


***

## Conclusión

El proyecto demuestra que un diseño desacoplado permite escalar y desplegar cada módulo por separado, y que la infraestructura reproducible desde un tag reduce los errores manuales. La federación se integró sin modificar los servicios existentes, gracias a un servicio de integración y a un identificador sintético que reutiliza notas, marcadores y avance.

El diseño aplica los principios SOLID tanto en la federación de catálogos como en la integración nativa de la Fase 3 con **Academix Pass & CertiHub** (`academix-service` en Go `:50055` con interfaces segregadas `WorkshopProvider`, `ReservationGateway`, `CertificateProvider`, `ProfileProvider` y `Cache`; `certificates` en Python/FastAPI `:3004` con protocolos inyectables y generación de PDFs desacoplada). Con la culminación de la Fase 3, quedan implementados y verificados la integración completa de talleres, reservas asíncronas e idempotentes, check-in con **Outbox Transaccional** en PostgreSQL, emisión y descarga de certificados con firma **HMAC-SHA256** y QR en la Billetera de YoUSAC, la **cobertura de pruebas unitarias ≥ 75 %** y la observabilidad unificada mediante el **Stack ELK (`obs-vm`) + Filebeat DaemonSets** en GKE Autopilot y K3s.
