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

## CU11, CU12 y CU13: Sistema de Reservas de Cupo, Emisión de Certificados y Portal Público de Verificación

| No. RF | Descripción | Actores Involucrados |
| :--- | :--- | :--- |
| **RF-066** | El sistema debe listar los eventos académicos disponibles (talleres, conferencias, laboratorios, certificaciones), mostrando ponente, curso asociado, fecha, duración, cupos totales/disponibles y prerrequisitos. | Estudiante |
| **RF-067** | El sistema debe permitir filtrar/buscar el catálogo de eventos por categoría, curso o texto libre. | Estudiante |
| **RF-068** | El estudiante autenticado debe poder iniciar una solicitud de reserva de cupo para un evento con disponibilidad. | Estudiante |
| **RF-069** | Toda solicitud de reserva debe **encolarse de forma asíncrona** en el Message Broker (Servicio de Reservas/Ticketing) en vez de bloquear la petición del cliente hasta confirmar el cupo. | Sistema (Backend) |
| **RF-070** | El sistema debe informar al estudiante el estado de su solicitud mediante un identificador de seguimiento único (`trackingId`) y consulta periódica o polling. | Sistema (Backend) |
| **RF-071** | Una vez procesada la solicitud, el sistema debe emitir un **ticket de reserva** con identificador único y código de validación, decrementando el cupo disponible del evento de forma atómica. | Sistema (Backend) |
| **RF-AP-07** | Si el cupo se agota mientras la solicitud está en cola, el sistema debe persistir el resultado como rechazado e informar al estudiante sin generar un ticket. | Sistema (Backend) |
| **RF-AP-08** | El Servicio de Certificados debe emitir diplomas digitales con firma criptográfica al completar un evento de certificación, asociados al estudiante, el curso y el evento (`<<planificado>>`). | Sistema (Backend) |
| **RF-AP-09** | El sistema debe exponer un portal **público** donde cualquiera pueda ingresar el identificador o hash de un diploma y consultar su validez. | Público |
| **RF-AP-10** | El resultado de la verificación debe mostrar el estado del certificado (**vigente**, **revocado** o **expirado**), la firma y los datos académicos asociados, sin exponer información sensible. | Sistema (Backend) |
| **RF-AP-11** | Los servicios de negocio (`catalog`, `reservations`, `worker`) deben poder desplegarse y escalar de forma independiente entre sí. | Sistema (Backend) |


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

* CDU-11: Explorar catálogo y reservar cupo

![CDU-AP-1 Expandido](img/CDU-AP1Expandido.svg)

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CDU-AP-1** |
| **Nombre del caso de uso** | **Explorar catálogo y reservar cupo** |
| **Actores** | Estudiante, Catedrático/Auxiliar, Message Broker (RabbitMQ). |
| **Propósito** | Permitir que el estudiante explore los eventos académicos disponibles y reserve un cupo sin bloqueo de conexión, garantizando equidad y persistencia. |
| **Visión General** | El **Servicio de Catálogo** expone los eventos y cupos en tiempo real. Al solicitar reserva, la petición llega al **Servicio de Reservas**, el cual valida el formato y encola la solicitud en RabbitMQ retornando `202 Accepted` de inmediato. El **Worker** extrae la solicitud, valida y descuenta el cupo atómicamente vía gRPC contra Catálogo, genera el ticket y persiste el resultado en PostgreSQL. |
| **Tipo** | Primario |


---
---


* CDU-12: Verificar credencial o diploma

![CDU-AP-2 Expandido](img/CDU-AP2Expandido.svg)

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CDU-AP-2** |
| **Nombre del caso de uso** | **Verificar credencial o diploma** |
| **Actores** | Público (sin autenticación), Administrador de Talleres y Certificados. |
| **Propósito** | Permitir validar públicamente la legitimidad de un diploma emitido sin requerir autenticación. |
| **Tipo** | Primario |


---
---

* CDU-13: Emitir certificado

![CDU-AP-3 Expandido](img/CDU-AP3Expandido.svg)

### **Descripción**

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CDU-AP-3** |
| **Nombre del caso de uso** | **Emitir certificado** |
| **Actores** | Catedrático/Auxiliar, Administrador, Estudiante. |
| **Propósito** | Generar un diploma digital con firma criptográfica al completarse satisfactoriamente un taller o certificación. |
| **Tipo** | Secundario (`planificado`) |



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
| **ELK Stack** | Elasticsearch, un recolector de logs (Fluent Bit como DaemonSet) y Kibana para centralizar los logs de todos los pods de YoUSAC. | Con 8 servicios y 2 réplicas cada uno, `kubectl logs` pod por pod no escala: hay que correlacionar una petición que cruza gateway, gRPC y base de datos. Los logs de un pod se pierden al reiniciarse. | Buscar y correlacionar errores entre servicios, auditar eventos (login, descargas, federación) y diagnosticar fallas después de ocurridas. | Solo `kubectl logs` (efímero, sin búsqueda); Cloud Logging (válido, pero acopla la observabilidad a GCP); Loki (más ligero, pero la consigna pide ELK). | 🔲 Por implementar |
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

El diseño aplica los principios SOLID, aunque en forma parcial en tres puntos que quedaron documentados (ramas en el gateway, una excepción en la interfaz y un cliente sin interfaz inyectable). Quedan como trabajo futuro la **cobertura de pruebas del 75 %**, los **smoke tests** y la **telemetría** (Prometheus, Grafana y ELK) en YoUSAC, que ya existen parcialmente en Academix, y la integración concreta con Academix Pass.
