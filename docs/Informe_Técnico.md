# Ejecución del Pipeline CI/CD

## 1. Introducción

El pipeline fue desarrollado utilizando **GitHub Actions** y tiene como objetivo principal garantizar que los cambios incorporados al proyecto sean validados mediante pruebas unitarias antes de realizar la construcción y publicación de las imágenes Docker.

El flujo implementado contempla dos escenarios principales:

* Ejecución de pruebas unitarias cuando se genera un **Pull Request hacia `main` o `develop`**.
* Construcción y publicación de imágenes Docker en **GitHub Container Registry (GHCR)** cuando se publica un tag de versión con el formato `v*.*.*`.

Una característica importante del pipeline es que el proceso de publicación de imágenes depende de que las cuatro suites de pruebas hayan finalizado exitosamente.

---

# 2. Arquitectura del Pipeline

El pipeline está definido mediante un workflow de GitHub Actions denominado **CI/CD**.

El flujo general implementado es:

```text
Pull Request
     │
     ▼
┌──────────────────────────────┐
│       GitHub Actions         │
└──────────────┬───────────────┘
               │
       ┌───────┴────────┐
       │                │
       ▼                ▼
   CI / Tests       Push de Tag
       │             v*.*.*
       │                │
       ▼                ▼
┌──────────────┐   Espera que los
│ 4 suites de  │   4 tests pasen
│   pruebas    │──────────┐
└──────┬───────┘          │
       │                   ▼
       │              Build Docker
       │                   │
       │                   ▼
       │              Push a GHCR
       │                   │
       ▼                   ▼
    PASS ✓             Imágenes
                       publicadas
```

---

# 3. Triggers del Pipeline

El pipeline utiliza dos eventos principales:

```yaml
on:
  pull_request:
    branches: [main, develop]

  push:
    tags: ['v*.*.*']
```

Esto significa que el workflow puede ejecutarse bajo las siguientes condiciones:

### Pull Request

Cuando se crea o actualiza un Pull Request dirigido hacia:

* `main`
* `develop`

se ejecutan las pruebas unitarias.

### Release mediante Tag

Cuando se realiza un `push` de un tag que cumpla con el formato:

```text
v1.0.0
v1.1.0
v2.0.0
```

se habilita el proceso de construcción y publicación de las imágenes Docker.

Sin embargo, el job de publicación tiene una condición adicional:

```yaml
if: startsWith(github.ref, 'refs/tags/v')
```

Por lo tanto, solamente los tags que comienzan con `v` pueden activar la publicación.

---

# 4. Pruebas Unitarias

El pipeline cuenta con cuatro jobs independientes para validar los diferentes servicios del sistema.

| Servicio          | Lenguaje   | Herramienta de pruebas |
| ----------------- | ---------- | ---------------------- |
| catalog-service   | TypeScript | Vitest                 |
| identity-service  | TypeScript | Vitest                 |
| playback-service  | Go         | Go Test                |
| analytics-service | Python     | Pytest                 |

Cada servicio se ejecuta en un entorno independiente utilizando `ubuntu-latest`.

---

## 4.1 Catalog Service

El job correspondiente al `catalog-service` utiliza Node.js 20.

Los pasos principales son:

```yaml
- uses: actions/checkout@v4

- uses: actions/setup-node@v4
  with:
    node-version: '20'

- run: npm ci

- run: npm test
```

La ejecución de `npm test` permite ejecutar la suite de pruebas configurada para el servicio.

### Ejecución

![Limpieza](../img/cicd1.png)

---

## 4.2 Identity Service

El `identity-service` también está desarrollado en TypeScript y utiliza Node.js 20.

El pipeline instala las dependencias mediante:

```bash
npm ci
```

y posteriormente ejecuta:

```bash
npm test
```

También se proporcionan variables de entorno necesarias para que la configuración del servicio pueda inicializarse correctamente durante las pruebas.

### Ejecución

![Limpieza](../img/cicd1.png)

---

## 4.3 Playback Service

El `playback-service` está desarrollado en Go.

Para este servicio se utiliza Go 1.24:

```yaml
- uses: actions/setup-go@v5
  with:
    go-version: '1.24'
```

Las pruebas se ejecutan mediante:

```bash
go test ./... -v
```

El parámetro `-v` permite visualizar información detallada de las pruebas ejecutadas.

### Ejecución

![Limpieza](../img/cicd1.png)

---

## 4.4 Analytics Service

El `analytics-service` está desarrollado en Python.

El pipeline utiliza Python 3.12:

```yaml
- uses: actions/setup-python@v5
  with:
    python-version: '3.12'
```

Posteriormente instala las dependencias de desarrollo:

```bash
pip install -r requirements-dev.txt
```

y ejecuta:

```bash
python -m pytest -v
```

### Ejecución

![Limpieza](../img/cicd1.png)

---

# 5. Validación de las Cuatro Suites

Una de las características principales del pipeline es que el job encargado de construir y publicar las imágenes Docker tiene una dependencia explícita de los cuatro jobs de pruebas.

Esta dependencia está definida mediante:

```yaml
needs:
  - test-catalog-service
  - test-identity-service
  - test-playback-service
  - test-analytics-service
```

Por lo tanto:

```text
catalog-service ─────┐
identity-service ────┤
playback-service ────┼──► Build & Push
analytics-service ───┘
```

Si cualquiera de las cuatro suites falla, el job `build-and-push` no puede continuar correctamente.

Esto permite garantizar que las imágenes publicadas hayan pasado previamente por la etapa de validación.

---

# 6. Evidencia del Pipeline Completo en Verde

Demostración de la ejecución completa y exitosa del pipeline en GitHub Actions.

![Limpieza](../img/cicd2.png)

Esta es una de las capturas más importantes del reporte.

* `Test · catalog-service (TypeScript)` ✓
* `Test · identity-service (TypeScript)` ✓
* `Test · playback-service (Go)` ✓
* `Test · analytics-service (Python)` ✓
* `Build & Push a GHCR` ✓

---

# 7. Construcción de las Imágenes Docker

Una vez que las cuatro suites de pruebas terminan exitosamente, el pipeline puede ejecutar el job:

```yaml
build-and-push:
  name: Build & Push a GHCR
```

Este job utiliza una estrategia matricial:

```yaml
strategy:
  matrix:
    include:
      - image: frontend
      - image: api-gateway
      - image: identity-service
      - image: catalog-service
      - image: playback-service
      - image: analytics-service
```

Por lo tanto, el pipeline construye y publica **seis imágenes Docker**.

Las imágenes generadas son:

| # | Imagen              |
| - | ------------------- |
| 1 | `frontend`          |
| 2 | `api-gateway`       |
| 3 | `identity-service`  |
| 4 | `catalog-service`   |
| 5 | `playback-service`  |
| 6 | `analytics-service` |

Cada imagen utiliza su respectivo Dockerfile.

---

# 8. Publicación en GitHub Container Registry

El pipeline utiliza **GitHub Container Registry (GHCR)** como registro de imágenes.

El inicio de sesión se realiza mediante:

```yaml
- name: Log in a GHCR
  uses: docker/login-action@v3
  with:
    registry: ghcr.io
    username: ${{ github.actor }}
    password: ${{ secrets.GITHUB_TOKEN }}
```

El token utilizado es `GITHUB_TOKEN`, proporcionado automáticamente por GitHub Actions.

Para permitir la publicación de paquetes, el job establece:

```yaml
permissions:
  contents: read
  packages: write
```

Esto permite que GitHub Actions tenga permisos para publicar las imágenes en GHCR.

---

# 9. Normalización del nombre del Owner

Antes de publicar las imágenes, el pipeline transforma el nombre del propietario del repositorio a minúsculas:

```bash
echo "owner=$(echo '${{ github.repository_owner }}' | tr '[:upper:]' '[:lower:]')" >> "$GITHUB_OUTPUT"
```

Esto permite generar nombres compatibles con GHCR.

El resultado final sigue la estructura:

```text
ghcr.io/<owner>/<imagen>:<tag>
```

Por ejemplo:

```text
ghcr.io/036miguel/frontend:v1.0.0
```

El tag utilizado corresponde al nombre del tag de GitHub:

```yaml
${{ github.ref_name }}
```

---

# 10. Evidencia del Registry

Las imágenes generadas por el pipeline deben aparecer dentro del **GitHub Container Registry** asociado al repositorio.

![Limpieza](../img/packege.png)

Las seis imágenes:

```text
frontend
api-gateway
identity-service
catalog-service
playback-service
analytics-service
```

---

# 11. Enlaces al Registry

Enlaces directos a los paquetes publicados en GitHub Container Registry.

### Frontend

**Enlace:** [docker pull ghcr.io/036miguel/frontend:v1.2.0](https://ghcr.io)

### API Gateway

**Enlace:** [docker pull ghcr.io/036miguel/api-gateway\:v1.2.0](https://ghcr.io)

### Identity Service

**Enlace:** [docker pull ghcr.io/036miguel/identity-service:v1.2.0](https://ghcr.io)

### Catalog Service

**Enlace:** [docker pull ghcr.io/036miguel/catalog-service:v1.2.0](https://ghcr.io)

### Playback Service

**Enlace:** [docker pull ghcr.io/036miguel/playback-service:v1.2.0](https://ghcr.io)

### Analytics Service

**Enlace:** [docker pull ghcr.io/036miguel/analytics-service:v1.2.0](https://ghcr.io)


---

# 12. Cuaderno de Notas

Evidencias del funcionamiento del sistema, se muestra que el **cuaderno de notas** funciona correctamente.

La evidencia incluye las operaciones principales implementadas en el cuaderno.

## 12.1 Visualización del Cuaderno

![Limpieza](../img/notas1.png)


---

## 12.2 Creación de una Nota

Creación de una nueva nota correctamente.

![Limpieza](../img/notas2.png)

---

## 12.3 Edición de una Nota

Demostración que una nota existente puede modificarse.

![Limpieza](../img/notas3.png)

---

## 12.4 Eliminación de una Nota

Demostración que una nota puede eliminarse correctamente.

![Limpieza](../img/notas4.png)

---

# 13. Flujo de Integración y Publicación

El flujo completo implementado puede resumirse de la siguiente manera:

```text
                  ┌─────────────────┐
                  │   Pull Request  │
                  │  main / develop │
                  └────────┬────────┘
                           │
                           ▼
              ┌─────────────────────────┐
              │     GitHub Actions      │
              └────────────┬────────────┘
                           │
           ┌───────────────┼────────────────┐
           │               │                │
           ▼               ▼                ▼
      Catalog Test    Identity Test    Playback Test
           │               │                │
           └───────────────┼────────────────┘
                           │
                           ▼
                    Analytics Test
                           │
                           ▼
                     Todos pasan ✓
                           │
                           ▼
                    Tag v*.*.* creado
                           │
                           ▼
                 Build Docker Images
                           │
                           ▼
                Login a GitHub GHCR
                           │
                           ▼
                  Push de imágenes
                           │
                           ▼
                    GHCR Registry
                           │
             ┌─────────────┼──────────────┐
             ▼             ▼              ▼
          frontend     api-gateway     microservicios
```