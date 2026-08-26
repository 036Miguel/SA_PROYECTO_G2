# Documentación de Arquitectura — AcadémicaVOD

**Plataforma de Streaming de Video Bajo Demanda (VOD) — Facultad de Ingeniería, USAC**

---

## 1. Arquitectura General

```
                                   ┌──────────────────────┐
                                   │   Cliente Web        │
                                   │ React + TypeScript   │
                                   └──────────┬───────────┘
                                              │ HTTPS (REST + cookies HttpOnly/Secure)
                                   ┌──────────▼──────────────┐
                                   │     API Gateway         │
                                   │  TypeScript (Express)   │
                                   │  - Punto de entrada     │
                                   │    único                │
                                   │  - Valida JWT           │
                                   │  - requireAuth /        │
                                   │    requireRole (RBAC)   │
                                   └─────┬──────────┬────────┘
                          gRPC / HTTP2   │          │  gRPC / HTTP2
                     ┌───────────────────┘          └───────────────────┐
                     ▼                                                  ▼
        ┌──────────────────────────┐                         ┌──────────────────────────┐
        │  identity-service (TS)   │                         │  playback-service (Go)   │
        │  Auth, Roles, Sesiones,  │                         │  Eventos, Checkpoints,   │
        │  OAuth 2.0 (Google)      │                         │  Historial reciente      │
        └────────────┬─────────────┘                         └────────────┬─────────────┘
                     │ SQL (mysql2)                                       │ SQL (database/sql)
                     ▼                                                    ▼
        ┌───────────────────────────┐                         ┌───────────────────────────┐
        │   identity_catalog_db     │                         │      playback_db          │
        │   (MySQL — esquema        │                         │   (MySQL — esquema        │
        │    propio)                │                         │    propio)                │
        └───────────────────────────┘                         └───────────────────────────┘

        ┌──────────────────────────┐
        │  analytics-service (Py)  │  *** pendiente
        │                          │
        └────────────┬─────────────┘
                     ▼
        ┌───────────────────────────┐
        │      analytics_db         │   (esquema creado, sin consumidor aún)
        └───────────────────────────┘
```

**Decisiones arquitectónicas clave:**

- **Motor de base de datos**: MySQL 8.0 en lugar de Oracle (el modelado de datos se hizo en Oracle SQL Developer Data Modeler por requisito de la cátedra, pero la implementación corre sobre MySQL — ver `sql/` para el DDL traducido).
- **Database per Microservice a nivel de esquema**: en el entorno local, las 3 bases (`identity_catalog_db`, `playback_db`, `analytics_db`) viven en una sola instancia MySQL pero como **esquemas completamente independientes**, sin claves foráneas físicas entre ellos. Las referencias cruzadas (ej. `usuario_id_ref` en `playback_db`) son lógicas, validadas por la aplicación, nunca por constraints de BD.
- **Consolidación de microservicios**: el módulo de Notificaciones se integró dentro de `identity-service` (TypeScript) en lugar de ser un cuarto microservicio, porque comparte el mismo dominio transaccional (usuario, curso, inscripción) y no tiene una necesidad de concurrencia independiente que justifique separarlo — manteniendo exactamente 3 microservicios para los 3 lenguajes obligatorios.
- **gRPC exclusivamente interno**: está prohibido que el cliente web llame directamente a `identity-service` o `playback-service`; todo pasa por el Gateway, que traduce REST↔gRPC.

---

## 2. Componentes Implementados

### 2.1 API Gateway (`api-gateway/`)

Responsable de: enrutamiento único hacia el cliente, validación de sesión, emisión de cookies, y traducción REST→gRPC hacia cada microservicio.

| Archivo | Responsabilidad |
|---|---|
| `src/server.ts` | Composición del servidor Express, montaje de routers |
| `src/routes/authRoutes.ts` | `/api/auth/*` — registro, login, OAuth, refresh, logout, sesión |
| `src/routes/playbackRoutes.ts` | `/api/playback/*` — eventos, checkpoints, historial |
| `src/middleware/authMiddleware.ts` | `requireAuth` (valida JWT vía gRPC) y `requireRole(...)` (RBAC, listo pero aún sin rutas que lo exijan) |
| `src/grpc/identityClient.ts`, `playbackClient.ts` | Clientes gRPC hacia cada microservicio (carga dinámica de `.proto`, sin generación de código) |

### 2.2 Microservicio de Identidad (`services/identity-service/`, TypeScript)

Cubre: registro/login con restricción de dominio institucional, JWT + refresh tokens rotables, OAuth 2.0 (Google), y roles.

| Capa | Archivo(s) | Propósito |
|---|---|---|
| Config | `src/config/env.ts` | Única fuente de variables de entorno |
| Validación de dominio | `src/utils/domainValidator.ts` | Rechaza correos fuera de `@ingenieria.usac.edu.gt` / `@ing.usac.edu.gt` |
| Seguridad | `src/utils/passwordService.ts`, `jwtService.ts`, `refreshTokenUtil.ts`, `googleTokenVerifier.ts` | Hash de contraseñas, firma/verificación JWT, tokens de refresh opacos, verificación de ID tokens de Google |
| Persistencia | `src/db/mysqlConnection.ts`, `src/repositories/usuarioRepository.ts`, `sessionRepository.ts` | Pool MySQL y acceso a datos vía interfaces |
| Negocio | `src/services/authService.ts`, `sessionService.ts` | Reglas de registro/login/OAuth y gestión de sesiones (emisión, rotación, revocación) |
| Transporte | `src/grpc/identityServer.ts` | Implementa el contrato `identity.proto`: `Register`, `Login`, `LoginWithGoogle`, `ValidateToken`, `RefreshToken`, `Logout` |
| Composición | `src/server.ts` | Inyección manual de dependencias (composition root) |

**Base de datos** (`identity_catalog_db`): 20 tablas — identidad y roles (`usuario`, `rol`, `usuario_rol`, `perfil_estudiante`), catálogo académico (`escuela`, `curso`, `semestre`, `seccion_curso`, `inscripcion`, `clase_grabada`, `clase_participante`, `etiqueta`, `clase_etiqueta`), sesiones (`sesion`), auditoría (`auditoria_credenciales`) y notificaciones (`plantilla_correo`, `notificacion`, `suscripcion`). Incluye 2 procedimientos almacenados transaccionales (`sp_registrar_usuario`, `sp_registrar_usuario_oauth`), 1 trigger de auditoría (`trg_auditoria_credenciales`) y 1 vista (`vw_usuario_roles`).

### 2.3 Microservicio de Reproducción (`services/playback-service/`, Go)

Cubre: ingesta de eventos de reproducción, checkpoints de avance, historial reciente ("Continuar Viendo").

| Capa | Archivo(s) | Propósito |
|---|---|---|
| Config | `internal/config/config.go` | Variables de entorno |
| Persistencia | `internal/db/mysql.go`, `internal/repository/*.go` | Pool MySQL (`database/sql`) y 3 repositorios (eventos, checkpoints, historial) |
| Dominio | `internal/domain/models.go` | Structs puros, sin dependencia de protobuf ni SQL |
| Negocio | `internal/service/playback_service.go` | Validación de tipos de evento, rangos de porcentaje/segundos |
| Transporte | `internal/grpc/server.go` | Implementa el contrato `playback.proto` |
| Composición | `cmd/server/main.go` | Composition root |

**Base de datos** (`playback_db`): `evento_reproduccion` (log append-only), `checkpoint_avance` (upsert atómico vía `ON DUPLICATE KEY UPDATE`), `historial_reciente` (un registro por usuario+clase, gracias al `UNIQUE KEY` agregado en `sql/09`).

### 2.4 Frontend (`frontend/`, React + TypeScript + Tailwind)

SPA con enrutamiento (`react-router-dom`), estado de sesión centralizado (`AuthContext`), y consumo real de los dos microservicios activos.

Vistas implementadas (rol Estudiante): Login, Registro, Inicio, Catálogo, Reproductor (YouTube embed con checkpoints reales), Panel de Asignaciones (Cursos Inscritos + Historial), Analítica, Cuenta.

Módulos técnicos relevantes: `src/api/*` (clientes HTTP tipados), `src/context/AuthContext.tsx` (sesión global), `src/hooks/useHistorialReciente.ts` (fuente única de progreso real para Home/Asignaciones/Catálogo), `src/components/YouTubePlayer.tsx` (wrapper de la YouTube IFrame API).

### 2.5 Infraestructura

`docker-compose.dev.yml` orquesta MySQL + Redis + `identity-service` + `catalog-service` + `playback-service` + `analytics-service` + `api-gateway`, cada uno con su propio `Dockerfile`. El frontend corre por separado con Vite (`npm run dev`). `docker-compose.cloud.yml` cubre el despliegue híbrido en GCP.

---

## 3. Comunicación Entre Servicios

### 3.1 Contratos gRPC (`proto/`)

| Archivo | Servicio | RPCs |
|---|---|---|
| `identity.proto` | `IdentityService` | `Register`, `Login`, `LoginWithGoogle`, `ValidateToken`, `RefreshToken`, `Logout` |
| `playback.proto` | `PlaybackService` | `RegisterEvent`, `SaveCheckpoint`, `GetCheckpoint`, `GetHistorialReciente` |

### 3.2 Endpoints REST expuestos por el Gateway

| Método | Ruta | Protegida | Descripción |
|---|---|---|---|
| POST | `/api/auth/register` | No | Alta de cuenta (rol Estudiante por defecto) |
| POST | `/api/auth/login` | No | Login con correo/contraseña |
| POST | `/api/auth/google` | No | Login/alta vía OAuth 2.0 (Google) |
| POST | `/api/auth/refresh` | Cookie refresh | Rota access + refresh token |
| POST | `/api/auth/logout` | No | Revoca la sesión en BD |
| GET | `/api/auth/session` | Sí | "Quién soy" — usuarioId + roles |
| POST | `/api/playback/events` | Sí | Registra evento de reproducción |
| POST | `/api/playback/checkpoints` | Sí | Guarda/actualiza checkpoint |
| GET | `/api/playback/checkpoints/:claseId` | Sí | Consulta checkpoint |
| GET | `/api/playback/historial` | Sí | Historial reciente ("Continuar Viendo") |

---

## 4. Seguridad Implementada

- **Restricción de dominio institucional en 3 capas independientes**: validación en `identity-service` (TypeScript), `CHECK CONSTRAINT` a nivel de columna, y `REGEXP` dentro del procedimiento almacenado — así, ni un bug en el código de la aplicación ni una carga directa a la BD pueden crear una cuenta con correo no institucional.
- **Sesiones**: access token JWT (15 min) + refresh token opaco (7 días, hash SHA-256 en BD, rotado en cada uso, revocable server-side). Cookies `HttpOnly`, `Secure` (producción), `SameSite=Strict`, con el refresh token acotado a `path=/api/auth`.
- **OAuth 2.0 (Google)**: verificación de firma del ID token y de `audience` contra el Client ID propio (`google-auth-library`), revalidación del dominio institucional del lado del servidor (nunca se confía en la configuración del botón de Google), vinculación automática si el correo ya existía como cuenta de contraseña.
- **RBAC**: 4 roles (`Estudiante`, `Catedratico`, `Auxiliar`, `Admin`) modelados vía `usuario_rol` (N:M). Middleware `requireRole(...)` implementado en el Gateway; **aún no aplicado a ninguna ruta** porque no existen todavía endpoints exclusivos de un rol distinto de Estudiante.
- **`usuarioId` nunca viaja en el body**: en todas las rutas de `playbackRoutes.ts`, el `usuarioId` se toma del JWT validado (`req.usuarioId`), no de lo que el cliente envíe — evita que un usuario lea/escriba datos de otro suplantando el id.

---

## 5. Matriz de Aplicación de Principios SOLID

| Principio | Definición aplicada | Dónde se implementa | Cómo se cumple |
|---|---|---|---|
| **S — Single Responsibility** | Cada clase/módulo tiene un único motivo para cambiar | `DomainValidator`, `PasswordService`, `JwtService`, `RefreshTokenUtil`, `GoogleTokenVerifier` (identity-service); `EventoRepository`, `CheckpointRepository`, `HistorialRepository` (playback-service, Go) | Cada utilidad resuelve **una sola** preocupación: `DomainValidator` solo valida dominios de correo, `PasswordService` solo hashea/compara contraseñas, `JwtService` solo firma/verifica tokens. Si mañana cambia la política de contraseñas, se toca únicamente `passwordService.ts`; nada más en el sistema depende de su implementación interna. |
| **O — Open/Closed** | Se puede extender el comportamiento sin modificar código existente | `IUsuarioRepository` / `ISessionRepository` (TS); interfaces `EventoRepository`, `CheckpointRepository`, `HistorialRepository` (Go) | `AuthService` y `SessionService` están **cerrados a modificación** pero **abiertos a extensión**: agregar un nuevo proveedor OAuth (ej. Microsoft) solo requiere una nueva clase tipo `MicrosoftTokenVerifier` con la misma forma que `GoogleTokenVerifier` e inyectarla — no se toca `AuthService.loginWithGoogle` existente. Análogamente, `sp_registrar_usuario_oauth` se agregó como procedimiento *nuevo* sin modificar `sp_registrar_usuario`. |
| **L — Liskov Substitution** | Cualquier implementación de una interfaz debe poder sustituir a otra sin romper el comportamiento esperado | `MysqlUsuarioRepository implements IUsuarioRepository`, `MysqlSessionRepository implements ISessionRepository`; `mysqlCheckpointRepository` satisface `CheckpointRepository` en Go | `AuthService` recibe `usuarioRepository: IUsuarioRepository` en su constructor y solo invoca los métodos del contrato (`findByEmail`, `createUsuario`, `getRoles`...). Podría sustituirse `MysqlUsuarioRepository` por una implementación en memoria (usada en pruebas unitarias) sin que `AuthService` requiera **ningún** cambio, porque ambas cumplen exactamente el mismo contrato de entrada/salida. |
| **I — Interface Segregation** | Ningún cliente debe depender de métodos que no usa | `IUsuarioRepository` vs. `ISessionRepository` están separadas (TS); en Go, `EventoRepository`, `CheckpointRepository` y `HistorialRepository` son 3 interfaces independientes en vez de un `PlaybackRepository` monolítico | `SessionService` solo conoce `ISessionRepository` (3 métodos: `create`, `findActiveByHash`, `revokeByHash`) — nunca ve los métodos de usuario. Si existiera una interfaz única `IRepository` con los métodos de usuario y de sesión mezclados, `SessionService` quedaría forzado a depender de métodos de `usuario` que jamás usa. `PlaybackService` (Go) recibe las 3 interfaces por separado en su constructor, cada una con 1-2 métodos, no una interfaz gigante. |
| **D — Dependency Inversion** | Los módulos de alto nivel dependen de abstracciones, no de implementaciones concretas | `src/server.ts` (identity-service) y `cmd/server/main.go` (playback-service) como *composition roots*; `AuthService`, `SessionService`, `PlaybackService` reciben interfaces en el constructor | Ninguna clase de negocio hace `new MysqlUsuarioRepository()` internamente — la instanciación concreta ocurre **solo** en el punto de entrada (`server.ts` / `main.go`), que "cablea" las dependencias concretas hacia las abstracciones que las capas de negocio esperan. Esto es lo que permite testear `AuthService` con un `IUsuarioRepository` falso sin levantar MySQL. |

---

## 6. Estructura de Carpetas (estado actual)

```
backend/
├── proto/                          # Contratos gRPC compartidos
│   ├── identity.proto
│   └── playback.proto
├── services/
│   ├── identity-service/           # TypeScript — Auth, Roles, Sesiones, OAuth
│   └── playback-service/           # Go — Eventos, Checkpoints, Historial
├── api-gateway/                    # TypeScript — Punto de entrada único
└── sql/                            # DDL, procedimientos, triggers, vistas
frontend/                           # React + TypeScript — rol Estudiante
```