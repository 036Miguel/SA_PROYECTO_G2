## Índice
1. Introducción
2. Requerimientos del sistema
3. Casos de Uso UML Expandidos
4. Vista de Arquitectura (Modelo 4+1 vistas de Krutchten)
5. Diagrama Entidad-Relación (DER)
6. Mockups UI/UX
7. Matriz de Decisiones Técnicas (Qué, Por qué y Para qué)
8. Conclusiones


## Introducción
**Academix Pass & CertiHub** tiene como propósito implementar un planteamiento arquitectónico basado en servicios (SOA), junto con la documentación técnica y el frontend desplegado en Vercel. Así, se busca ofrecer una solución integral para la gestión de certificados y pases académicos, asegurando la escalabilidad, mantenibilidad y eficiencia del sistema.

## Requerimientos del sistema

### Requerimientos Funcionales (RF)

| No. RF | Descripción | Actores Involucrados |
| :--- | :--- | :--- |
| **RF-AP-01** | El sistema debe listar los eventos académicos disponibles (talleres, conferencias, laboratorios, certificaciones), mostrando ponente, curso asociado, fecha, duración, cupos totales/disponibles y prerrequisitos. | Estudiante |
| **RF-AP-02** | El sistema debe permitir filtrar/buscar el catálogo de eventos por categoría, curso o texto libre. | Estudiante |
| **RF-AP-03** | El estudiante autenticado debe poder iniciar una solicitud de reserva de cupo para un evento con disponibilidad. | Estudiante |
| **RF-AP-04** | Toda solicitud de reserva debe **encolarse de forma asíncrona** en el Message Broker (Servicio de Reservas/Ticketing) en vez de bloquear la petición del cliente hasta confirmar el cupo. | Sistema (Backend) |
| **RF-AP-05** | El sistema debe informar al estudiante, en tiempo real, la posición de su solicitud en la cola mientras se procesa. | Sistema (Backend) |
| **RF-AP-06** | Una vez procesada la solicitud, el sistema debe emitir un **ticket de reserva** con identificador único, y decrementar el cupo disponible del evento. | Sistema (Backend) |
| **RF-AP-07** | Si el cupo se agota mientras la solicitud está en cola, el sistema debe rechazar la reserva e informar al estudiante sin generar un ticket. | Sistema (Backend) |
| **RF-AP-08** | El Servicio de Certificados debe emitir diplomas digitales con firma criptográfica al completar un evento de certificación, asociados al estudiante, el curso y el evento. | Sistema (Backend) |
| **RF-AP-09** | El sistema debe exponer un portal **público** (sin autenticación) donde cualquiera pueda ingresar el identificador o hash de un diploma y consultar su validez. | Público |
| **RF-AP-10** | El resultado de la verificación debe mostrar el estado del certificado (**vigente**, **revocado** o **expirado**), la firma y los datos académicos asociados, sin exponer información sensible adicional del estudiante. | Sistema (Backend) |
| **RF-AP-11** | Los tres servicios de negocio (Talleres, Reservas/Ticketing, Certificados) deben poder desplegarse y escalar de forma independiente entre sí. | Sistema (Backend) |

### Requerimientos No Funcionales (RNF)

| No. RNF | Categoría | Descripción |
| :--- | :--- | :--- |
| **RNF-AP-01** | Rendimiento | El API que recibe una solicitud de reserva debe publicarla en la cola del broker en **menos de 300 ms**, sin esperar a que se procese, para no bloquear al cliente. |
| **RNF-AP-02** | Escalabilidad | El sistema debe soportar al menos **1,000 solicitudes de reserva concurrentes** en ráfaga (apertura de inscripciones) sin pérdida de mensajes en la cola. |
| **RNF-AP-03** | Disponibilidad | El portal público de verificación de certificados debe tener una disponibilidad objetivo de **99.5%**, al ser consultado por terceros (empleadores, otras instituciones) sin depender de que el estudiante esté autenticado. |
| **RNF-AP-04** | Latencia | El catálogo de eventos debe responder en **menos de 500 ms** bajo condiciones normales de carga. |
| **RNF-AP-05** | Integridad | La firma criptográfica de un certificado debe ser verificable de forma determinística: dos verificaciones del mismo hash deben devolver siempre el mismo resultado (no repudio). |
| **RNF-AP-06** | Consistencia | El cupo disponible de un evento nunca debe quedar en negativo, incluso bajo solicitudes concurrentes en ráfaga (control de concurrencia a nivel de cola). |
| **RNF-AP-07** | Desacoplamiento | El Servicio de Talleres, el de Reservas/Ticketing y el de Certificados no deben tener llamadas síncronas directas entre sí para las operaciones críticas de reserva; toda comunicación crítica pasa por el broker. |
| **RNF-AP-08** | Portabilidad | El frontend debe ejecutarse como aplicación serverless en Vercel sin depender de un servidor propio para servirlo. |

## Casos de Uso UML Expandidos

### Diagrama de Contexto

![Diagrama de Contexto — Academix Pass & CertiHub](../img/DiagramaContexto_AcademixPass.svg)

Actores externos: **Estudiante**, **Catedrático/Auxiliar** (proveedor de talleres), **Público** (sin sesión), **Message Broker (RabbitMQ)**, **Administrador de Talleres y Certificados**, y **YOUSAC** (integración futura, Proyecto Fase 3).

### Diagrama de Alto Nivel

![Diagrama de Alto Nivel — Academix Pass & CertiHub](../img/DiagramaAltoNivel_AcademixPass.svg)


### Primera Descomposición

![Primera Descomposición — Academix Pass & CertiHub](../img/PrimeraDescomposicion_AcademixPass.svg)


### CDU expandidas

#### CDU-AP-1: Explorar catálogo y reservar cupo

![CDU-AP-1 Expandido](../img/CDU-AP1Expandido.svg)

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CDU-AP-1** |
| **Nombre del caso de uso** | **Explorar catálogo y reservar cupo** |
| **Actores** | Estudiante, Catedrático/Auxiliar, Message Broker (RabbitMQ). |
| **Propósito** | Permitir que el estudiante explore los eventos académicos disponibles y reserve un cupo sin que la petición quede bloqueada esperando el resultado, incluso bajo alta concurrencia. |
| **Visión General** | El **Servicio de Talleres** expone el catálogo con la disponibilidad de cupos, alimentado por lo que publica el Catedrático/Auxiliar. Al solicitar una reserva, el cliente no habla directo con la base de datos de cupos: la solicitud se publica como mensaje en una cola del **Message Broker**. Un consumidor del **Servicio de Reservas/Ticketing** la procesa en orden de llegada, valida el cupo restante de forma atómica y, si hay disponibilidad, genera el ticket; si no, la rechaza. El estudiante ve el avance de su posición en la cola mientras espera. |
| **Tipo** | Primario |
| **Referencia** | Práctica 7 — Academix Pass & CertiHub, Alcance 1 y 2. |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El **Estudiante** consulta el catálogo de eventos (`CDU-AP-1.1`). | 2. El **Servicio de Talleres** devuelve los eventos con cupos disponibles, ponente, prerrequisitos y categoría. |
| 3. El **Estudiante** selecciona un evento y solicita **Reservar Cupo** (`CDU-AP-1.2`). | 4. El sistema valida que el estudiante cumpla los prerrequisitos y publica la solicitud como mensaje en la cola del **Message Broker** (`CDU-AP-1.3`), devolviendo de inmediato un acuse de "solicitud encolada" — sin bloquear al cliente. |
| | 5. El **Servicio de Reservas/Ticketing** consume el mensaje en orden de llegada y ejecuta **Validar y Descontar Cupo** (`CDU-AP-1.4`) de forma atómica. |
| 6. El **Estudiante** observa el avance de su posición en la cola. | 7. Si hay cupo, el sistema genera un **ticket de reserva** único y lo asocia al estudiante y al evento (`CDU-AP-1.5`). |
| | 8. El sistema notifica al estudiante el resultado (ticket confirmado o cupo agotado). |
| **Cursos Alternativos** | |
| **Excepción 1a (Cupo agotado durante el encolado)** | Si el cupo se agota entre el momento en que la solicitud entra a la cola y el momento en que se procesa, el sistema rechaza la reserva, no genera ticket, e informa al estudiante que el evento ya no tiene disponibilidad. |
| **Excepción 2a (Prerrequisito no cumplido)** | Si el estudiante no cumple los prerrequisitos del evento, el sistema rechaza la solicitud antes de encolarla, sin consumir un turno de la cola. |
| **Excepción 3a (Message Broker no disponible)** | Si el broker no responde al publicar el mensaje, el sistema informa que la reserva no pudo iniciarse y no genera ningún estado intermedio inconsistente (ni ticket, ni descuento de cupo). |

#### CDU-AP-2: Verificar credencial o diploma

![CDU-AP-2 Expandido](../img/CDU-AP2Expandido.svg)

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CDU-AP-2** |
| **Nombre del caso de uso** | **Verificar credencial o diploma** |
| **Actores** | Público (sin autenticación), Administrador de Talleres y Certificados. |
| **Propósito** | Permitir que cualquier persona (empleador, otra institución, el propio estudiante) confirme la autenticidad de un diploma emitido por CertiHub sin necesidad de una cuenta. |
| **Visión General** | El portal de verificación es de acceso público. Recibe un identificador o hash y consulta al **Servicio de Certificados**, que compara la firma criptográfica almacenada y el estado del certificado (vigente/revocado/expirado) — estado que el **Administrador** puede modificar (revocar) — devolviendo solo la información académica relevante, nunca datos sensibles adicionales del estudiante. |
| **Tipo** | Primario |
| **Referencia** | Práctica 7 — Academix Pass & CertiHub, Alcance 3. |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El **Público** ingresa el identificador o hash de un diploma en el portal de verificación. | 2. El **Servicio de Certificados** ejecuta **Buscar Certificado por Hash** (`CDU-AP-2.1`). |
| | 3. El sistema ejecuta **Validar Firma Criptográfica** (`CDU-AP-2.2`) y determina el estado vigente (afectado por si el Administrador lo revocó previamente). |
| | 4. El sistema muestra el resultado: estudiante, curso, evento, fecha de emisión/expiración, emisor y estado (vigente/revocado/expirado). |
| **Cursos Alternativos** | |
| **Excepción 1a (Hash inexistente)** | Si el identificador no corresponde a ningún certificado emitido, el sistema informa que no se encontró ninguna credencial con ese identificador, sin distinguir si es un error de tipeo o un intento de falsificación. |
| **Excepción 2a (Certificado revocado o expirado)** | Si el certificado existe pero su estado no es vigente, el sistema lo indica explícitamente junto con el motivo (revocado / expirado), en vez de simplemente negar la validez. |

#### CDU-AP-3: Emitir certificado

![CDU-AP-3 Expandido](../img/CDU-AP3Expandido.svg)

| Campo | Descripción |
| :--- | :--- |
| **Identificador caso de uso** | **CDU-AP-3** |
| **Nombre del caso de uso** | **Emitir certificado** |
| **Actores** | Catedrático/Auxiliar, Administrador de Talleres y Certificados, Estudiante. |
| **Propósito** | Generar de forma automática un diploma digital con firma criptográfica cuando un estudiante completa satisfactoriamente un evento de tipo certificación. |
| **Visión General** | Al cerrarse un evento de certificación, el **Catedrático/Auxiliar** notifica el cierre; el **Servicio de Certificados** consulta la lista de asistentes que cumplieron los requisitos de aprobación, genera un identificador único y una firma criptográfica por cada diploma, y los persiste con estado inicial "vigente". Si los datos de aprobación están incompletos, el **Administrador** revisa manualmente el caso. |
| **Tipo** | Secundario (de soporte a CDU-AP-2) |
| **Referencia** | Práctica 7 — Academix Pass & CertiHub, Alcance 2. |
| **Curso típico de eventos** | |
| **Acciones del usuario (Sistemas Externos)** | **Respuesta del Sistema** |
| 1. El **Catedrático/Auxiliar** notifica el cierre de un evento de certificación con su lista de aprobados. | 2. El **Servicio de Certificados** ejecuta **Generar Firma Criptográfica** (`CDU-AP-3.1`) por cada estudiante aprobado. |
| | 3. El sistema asigna un identificador único de diploma y persiste el certificado con estado "vigente". |
| | 4. El sistema notifica al estudiante que su certificado está disponible para verificación. |
| **Cursos Alternativos** | |
| **Excepción 1a (Datos de aprobación incompletos)** | Si falta información obligatoria del estudiante o del evento, el sistema no emite el certificado y el **Administrador** registra el error para revisión manual. |
## Vista de Arquitectura (Modelo 4+1 vistas de Krutchten)
## Diagrama Entidad-Relación (DER)
## Mockups UI/UX

### Catalogo del sistema
En esta sección se presentan el catalogo del sistema, incluyendo los módulos principales y sus funcionalidades.

![Limpieza](../img/1.png)

![Limpieza](../img/2.png)

### Módulo de Registro / Reserva de Cupo (Simulación de Emisión de Ticket)
En esta sección es donde el estudiante selecciona un taller e inicia el proceso de reserva de acreditación o examen de certificación.   

![Limpieza](../img/3.png)

![Limpieza](../img/4.png)

![Limpieza](../img/5.png)

### Portal de validación y verificación de credenciales
Vista pública que permita ingresar el identificador único o hash de un diploma para verificar su validez académica.  

![Limpieza](../img/6.png)

![Limpieza](../img/7.png)

![Limpieza](../img/8.png)

### Despliegue Serverless en Vercel
EL sitio web de **Academix Pass & CertiHub** se encuentra desplegado en la plataforma Vercel, lo que permite un acceso rápido y eficiente a los usuarios finales. La arquitectura serverless facilita la escalabilidad automática y reduce la necesidad de gestión de infraestructura.

Al hacer clic en el siguiente enlace, se puede acceder al sitio web desplegado: [Academix Pass & CertiHub](https://sa-proyecto-g2.vercel.app/)

## Matriz de Decisiones Técnicas (Qué, Por qué y Para qué)

| Decisión | Qué | Por qué | Para qué |
| :--- | :--- | :--- | :--- |
| **Arquitectura SOA** | Dividir el sistema en 3 servicios de negocio independientes (Talleres, Reservas/Ticketing, Certificados) en vez de un monolito. | Cada servicio tiene un ciclo de vida y una carga muy distinta: el catálogo es lectura mayoritaria, las reservas son escritura en ráfaga con concurrencia crítica, y los certificados son de bajo volumen pero alta sensibilidad (firma criptográfica). Un monolito acoplaría el rendimiento de las reservas al de los otros dos. | Permitir que el Servicio de Reservas escale de forma independiente durante los picos de inscripción (apertura de cupos), sin sobredimensionar el resto del sistema. |
| **Message Broker: RabbitMQ** | Usar RabbitMQ como cola de mensajes para desacoplar la solicitud de reserva de su procesamiento. | El caso de uso es de **colas de tareas discretas** (cada reserva es un mensaje que se procesa una vez, en orden, con confirmación) más que un stream continuo de eventos de alto volumen. RabbitMQ ofrece garantías de entrega y orden por cola de forma más simple que Kafka para este patrón, con menor complejidad operativa. | Garantizar que ninguna solicitud de reserva se pierda ni se procese dos veces, y que el cupo se descuente de forma atómica y en orden de llegada, incluso con miles de estudiantes solicitando al mismo tiempo. |
| **Vercel para el frontend** | Desplegar la interfaz web como aplicación serverless en Vercel en vez de un contenedor propio. | El frontend de esta práctica consume datos simulados (mocks) y no tiene backend real todavía; Vercel da despliegue continuo desde Git, HTTPS y CDN global sin necesitar infraestructura propia para una etapa de solo-frontend. | Cumplir el requisito de evaluación pública (`*.vercel.app`) sin depender de que el clúster de Kubernetes de YoUSAC esté involucrado en esta práctica todavía. |
| **Mocks en vez de backend real en esta práctica** | El frontend consume datos estáticos (`src/data/events.ts`, `certificates.ts`) en lugar de llamar a servicios reales. | El alcance de la Práctica 7 es explícitamente documentación + frontend; el backend SOA con el broker real se construye en las prácticas 8–10. Construirlo ahora sería alcance no pedido y arriesgaría no tener nada funcional a tiempo. | Poder validar y demostrar la experiencia de usuario (catálogo, reserva con animación de cola, verificación) sin bloquear la entrega a la disponibilidad del backend. |
| **Firma criptográfica en los certificados** | Cada diploma lleva un hash/firma (ej. `SHA256:RSA4096:...`) verificable públicamente. | Un certificado académico digital debe ser a prueba de falsificación y verificable por terceros (empleadores) sin tener que confiar ciegamente en la plataforma. | Sustentar el "CertiHub" del nombre del sistema: que cualquiera pueda confirmar la autenticidad de un diploma con solo el identificador, sin acceso a la base de datos interna. |

## Conclusiones
Esta nueva arquitectura basada en servicios (SOA) para **Academix Pass & CertiHub** permite una gestión más eficiente de los certificados y pases académicos, mejorando la experiencia del usuario y asegurando la integridad de los datos. La implementación de un frontend moderno y el despliegue en Vercel garantizan un acceso rápido y confiable a la plataforma, mientras que la documentación técnica proporciona una guía clara para futuros desarrollos y mantenimientos del sistema.

