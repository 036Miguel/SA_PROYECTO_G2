# Manual de Despliegue — Fase 3: YoUSAC (GKE Autopilot), Academix Pass & CertiHub (K3s) y Stack ELK (`obs-vm`)

Este documento describe de principio a fin el procedimiento técnico para aprovisionar, configurar, desplegar y verificar la arquitectura distribuida de la **Fase 3**, que integra de forma nativa la plataforma central **YoUSAC** (sobre **Google Kubernetes Engine Autopilot**), el sistema satélite **Academix Pass & CertiHub** (sobre un clúster **K3s** en Google Compute Engine) y la plataforma centralizada de observabilidad y auditoría **Stack ELK 8.15.3** (sobre una máquina virtual dedicada `obs-vm` gestionada con **Terraform** y **Ansible**).

---

## 1. Arquitectura Física y Topología de Despliegue

La topología de producción se divide en tres entornos aislados a nivel de red y cómputo que se comunican mediante canales cifrados (HTTPS/TLS 1.3 para la integración entre plataformas y Lumberjack/Beats sobre TLS para la ingesta de telemetría y registros de auditoría):

![Vista de Despliegue e Integración Fase 3](../img/Vista_Despliegue_Fase3_ELK.png)

### 1.1 Resumen de entornos y componentes desplegados

| Entorno | Componente / Recurso | Runtime y Tecnología | Puerto / Exposición | Función en el Despliegue |
| :--- | :--- | :--- | :--- | :--- |
| **GKE Autopilot** (`yousac-gke`, `ns: yousac`) | `Ingress Controller` / GKE External LB | Balanceador HTTP(S) de Google Cloud | `:80`, `:443` (Público) | Punto único de entrada a YoUSAC; enruta `/` hacia `frontend:80` y `/api/*` hacia `api-gateway:8080`. |
| **GKE Autopilot** (`yousac-gke`, `ns: yousac`) | `frontend` | React + Vite servido por Nginx | `:80` (`ClusterIP`) | SPA con bloque `TalleresAcademix` en Curso/Clase, vista `/academix/reservas` y billetera `/academix/certificaciones`. |
| **GKE Autopilot** (`yousac-gke`, `ns: yousac`) | `api-gateway` | Node.js 20 + Express + `pino-http` | `:8080` (`ClusterIP`) | Valida sesión JWT, expone `/api/academix/*`, aplica `TRUST_PROXY_HOPS=2` para recuperar la IP real del cliente e inyecta `X-Correlation-Id`. |
| **GKE Autopilot** (`yousac-gke`, `ns: yousac`) | `academix-service` *(Nuevo)* | Go 1.24 + `grpc-go` + `gobreaker` + `slog` | `:50055` (`ClusterIP` gRPC) | Microservicio *stateless* de integración saliente: consulta el carné en `identity-service`, firma JWT HS256 de corta vida (`60 s`), gestiona caché/degradación en Redis y consume el API de Academix. |
| **GKE Autopilot** (`yousac-gke`, `ns: yousac`) | `identity-service` | TypeScript + `@grpc/grpc-js` + `pino` | `:50051` (`ClusterIP` gRPC) | Autenticación RBAC, RPC `GetPerfil` (entrega `carnet`, correo y nombre) y emisión de eventos JSON `login_failed`, `login_success` y `logout`. |
| **GKE Autopilot** (`yousac-gke`, `ns: yousac`) | `playback` · `analytics` · `catalog` · `federation` | Go (`:50052`), Python (`:50053`), TS (`:50054`, `:8090`) | `ClusterIP` interno | Microservicios core del sistema de streaming educativo y federación inter-grupal. |
| **GKE Autopilot** (`yousac-gke`, `ns: yousac`) | `redis` | Redis 7 Alpine | `:6379` (`ClusterIP`) | Caché de talleres por curso (`TTL 60 s`), respaldo de degradación `:stale` (`TTL 24 h`) y caché de perfiles (`TTL 5 min`). |
| **GKE Autopilot** (`yousac-gke`, `ns: yousac`) | `cloud-sql-proxy` *(Sidecar)* | Cloud SQL Auth Proxy | `:3306` (`127.0.0.1` del pod) | Túnel seguro autenticado por IAM hacia la instancia administrada **Cloud SQL MySQL 8.0** fuera del clúster. |
| **GKE Autopilot** (`yousac-gke`, `ns: yousac`) | `filebeat` *(DaemonSet)* | Elastic Filebeat 8.15.3 | Saliente `:5044` TLS | Recolector sin privilegios compatible con GKE Autopilot; monta `/var/log/containers/*_yousac_*.log` en solo lectura y envía eventos a Logstash por IP privada de VPC. |
| **Clúster K3s** (`vm-production-k3s`, `ns: academix`) | `Traefik Ingress` + `cert-manager` | Traefik + Let's Encrypt ACME | `:80`, `:443` (Público) | Borde único de Academix; gestiona TLS y aplica middlewares `strip-catalog`, `strip-reservations` y `strip-certificates` (recorta `/api`). |
| **Clúster K3s** (`vm-production-k3s`, `ns: academix`) | `catalog` | TypeScript + Express + gRPC + `pino` | `:3001` HTTP / `:50051` gRPC | Catálogo de eventos académicos con filtro `?curso=<codigo>` (`MADISC`, `AED`, `POO`, `BD1`, `SO1`, `RC1`) y descuento atómico de cupos. |
| **Clúster K3s** (`vm-production-k3s`, `ns: academix`) | `reservations` | TypeScript + Express + `amqplib` + `pino` | `:3002` (`ClusterIP` HTTP) | Valida JWT de integración (`sub=carné`) y `X-Staff-Key`; garantiza idempotencia de reservas y ejecuta el check-in con **Outbox transaccional** de asistencia. |
| **Clúster K3s** (`vm-production-k3s`, `ns: academix`) | `worker` | TypeScript + `amqplib` + gRPC + `pino` | `:3003` (`ClusterIP` HTTP) | Consume `reservas.solicitudes` (`prefetch=1`), descuenta cupo por gRPC en `catalog` y emite `ticketId` + `codigoValidacion`. |
| **Clúster K3s** (`vm-production-k3s`, `ns: academix`) | `certificates` — CertiHub *(Nuevo)* | Python 3.12 + FastAPI + `psycopg` + `reportlab` + `structlog` | `:3004` (`ClusterIP` HTTP) | Consume `asistencias.registradas`, consulta `ObtenerEvento` por gRPC, emite certificados firmados con **HMAC-SHA256**, genera PDF con QR bajo demanda y expone verificación pública. |
| **Clúster K3s** (`vm-production-k3s`, `ns: academix`) | `rabbitmq` | RabbitMQ 3.13 Management | `:5672` AMQP / `:15672` Mgmt | Broker de mensajería asíncrona con colas durables `reservas.solicitudes` y `asistencias.registradas`. |
| **Clúster K3s** (`vm-production-k3s`, `ns: academix`) | `postgres` | PostgreSQL 16 + PVC `local-path` (`5Gi`) | `:5432` (`ClusterIP` SQL) | Base de datos relacional con aislamiento lógico por esquemas: `catalogo`, `reservas` (incluye `asistencia_outbox`) y `certificados`. |
| **Clúster K3s y VMs** (`ns: logging` + `systemd`) | `filebeat` *(DaemonSet y Servicio)* | Elastic Filebeat 8.15.3 | Saliente `:5044` TLS | Recolecta logs de todos los pods de K3s (`/var/log/containers/*.log`) y contenedores de las VMs (`/var/lib/docker/containers/*/*.log`) hacia la IP pública de `obs-vm`. |
| **VM Observabilidad** (`obs-vm`, `/opt/elk`) | `logstash` | Logstash 8.15.3 | `0.0.0.0:5044` (Beats TLS) | Recibe eventos con certificado X.509 de servidor y llave privada **PKCS#8**, normaliza severidades, etiqueta eventos de auditoría y purga secretos antes de indexar. |
| **VM Observabilidad** (`obs-vm`, `/opt/elk`) | `elasticsearch` | Elasticsearch 8.15.3 (`single-node`) | `127.0.0.1:9200` (Local HTTPS) | Motor de búsqueda e indexación con `xpack.security.enabled=true`, heap JVM fijo de `2 GB` y políticas ILM `logs-7d` (7 días) y `audit-30d` (30 días). |
| **VM Observabilidad** (`obs-vm`, `/opt/elk`) | `kibana` + `nginx` | Kibana 8.15.3 + Nginx 1.27 Alpine | `127.0.0.1:5601` ➔ `0.0.0.0:443` | Consola de visualización publicada por Nginx con TLS 1.2/1.3; contiene 4 Data Views y el dashboard *"YoUSAC + Academix — Operación y Seguridad"*. |

---

## 2. Flujo General de Aprovisionamiento y Despliegue

El despliegue sigue un orden estricto de cuatro etapas porque los artefactos generados en las primeras fases (direcciones IP de `obs-vm`, certificado de la Autoridad Certificadora `elk-ca.crt` y URL pública del Ingress de Academix) son consumidos como entradas en los despliegues de K3s y GKE Autopilot:

![Flujo de Aprovisionamiento y Despliegue Fase 3](../img/Flujo_Despliegue_Fase3_ELK.png)

1. **Etapa 1 — Terraform (`infra/terraform/obs-vm.tf`)**: aprovisiona en el proyecto GCP de YoUSAC la IP estática `yousac-obs-vm-ip`, la máquina virtual `obs-vm` (`e2-standard-2`, 2 vCPU, 8 GB RAM, 50 GB de disco) en la subred pública `10.20.0.0/20` y las tres reglas de firewall (`5044/tcp`, `443/tcp`, `22/tcp`), exportando `obs_vm_external_ip` y `obs_vm_internal_ip`.
2. **Etapa 2 — Ansible (`infra/ansible/playbooks/observability.yml`)**: instala Docker en `obs-vm`, genera la CA interna y el par de certificados de Logstash en formato **PKCS#8** con SAN para la IP interna y la IP pública, descarga `infra/ansible/.artifacts/elk-ca.crt` a la máquina de control, levanta el stack ELK + Nginx con Docker Compose, inicializa usuarios/roles/ILM/templates en Elasticsearch, importa los 15 objetos de Kibana (`saved-objects.ndjson`) y despliega Filebeat por `systemd` en las VMs de Academix.
3. **Etapa 3 — Clúster K3s (`PRACTICA-10/scripts/deploy-prod.sh` y `deploy-logging.sh`)**: despliega en `vm-production-k3s` el nuevo servicio `certificates` (`65-certificates.yaml`), actualiza el Ingress de Traefik (`70-ingress.yaml`), inyecta los secretos compartidos (`INTEGRATION_JWT_SECRET`, `CERT_SIGNING_SECRET`, `STAFF_API_KEY`), ejecuta la migración/semilla de cursos (`MADISC`, `AED`, `POO`, `BD1`, `SO1`, `RC1`) y despliega el DaemonSet de Filebeat en el namespace `logging` usando `elk-ca.crt` y `obs_vm_external_ip`.
4. **Etapa 4 — Clúster GKE Autopilot (`.github/workflows/ci-cd.yml` y `infra/ansible/playbooks/site.yml`)**: ejecuta las suites de prueba en paralelo (`test-academix-service`, `test-api-gateway`, `test-frontend`, etc.), publica las imágenes en `ghcr.io` y aplica mediante el rol `yousac_app` las plantillas `08-academix-service.yaml.j2`, `academix-secrets` y `11-filebeat.yaml.j2` apuntando a `obs_vm_internal_ip:5044`.

---

## 3. Prerrequisitos y Reglas de Red

### 3.1 Herramientas en la máquina de administración / runner CI

| Herramienta | Versión mínima | Uso |
| :--- | :--- | :--- |
| `terraform` | `>= 1.5.0` | Aprovisionamiento declarativo de la VPC, GKE, `obs-vm` y reglas de firewall en GCP. |
| `ansible-playbook` + `ansible-galaxy` | `>= 2.15` | Ejecución de `observability.yml` (ELK + Filebeat VMs) y `site.yml` (plantillas K8s de YoUSAC). |
| Colección `community.crypto` | `>= 2.18.0` | Generación idempotente de la CA X.509 y llave privada PKCS#8 de Logstash en `roles/elk/tasks/certs.yml`. |
| `gcloud` + `gke-gcloud-auth-plugin` | SDK vigente | Autenticación contra GCP y obtención de credenciales del clúster Autopilot `yousac-gke`. |
| `kubectl` | `>= 1.29` | Aplicación de manifiestos en GKE (`yousac`) y K3s (`academix`, `logging`). |
| `envsubst`, `curl`, `jq`, `sha256sum` | Estándar POSIX | Sustitución de variables en manifiestos de K3s, cálculo de *checksums* de configuración y pruebas de humo. |

### 3.2 Reglas de Firewall requeridas en Google Cloud

| VPC / Proyecto | Regla de Firewall | Dirección | Protocolo / Puerto | Orígenes permitidos (`source_ranges`) | Target Tag / Destino |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `yousac-vpc` | `yousac-obs-allow-logstash` | `INGRESS` | `TCP 5044` | Rango de pods GKE (`cluster_ipv4_cidr`) + `var.academix_log_source_ranges` (`<IP_K3S>/32`, `<IP_DEV>/32`) | `obs-vm` |
| `yousac-vpc` | `yousac-obs-allow-kibana` | `INGRESS` | `TCP 443` | `var.kibana_allowed_ranges` | `obs-vm` |
| `yousac-vpc` | `yousac-obs-allow-ssh` | `INGRESS` | `TCP 22` | `var.obs_ssh_source_ranges` | `obs-vm` |
| `academix9-vpc` | `academix9-allow-web` | `INGRESS` | `TCP 80, 443` | `0.0.0.0/0` (incluye tráfico saliente de GKE / Cloud NAT) | `academix9-node` |
| `academix9-vpc` | `academix9-allow-k3s-api` | `INGRESS` | `TCP 6443` | Máquina de administración / runner de GitHub Actions | `academix9-k3s-server` |

> **Aislamiento de puertos internos en `obs-vm`:** Los puertos `9200/tcp` (Elasticsearch) y `5601/tcp` (Kibana) se enlazan exclusivamente a `127.0.0.1` en `docker-compose.yml` y **no poseen regla de firewall en la VPC**, impidiendo cualquier acceso directo desde Internet.

---

## 4. Catálogo de Variables de Entorno y Secretos

Ningún secreto ni llave privada se almacena en los repositorios (RNF-44). Antes de ejecutar el despliegue deben prepararse las siguientes variables según el componente:

### 4.1 Variables de Terraform (`infra/terraform/variables.tf` y `obs-vm.tf`)

| Variable | Valor por defecto | Descripción |
| :--- | :--- | :--- |
| `project_id` | `"proyecto-2-sa"` | ID del proyecto de Google Cloud donde residen `yousac-vpc`, `yousac-gke` y `obs-vm`. |
| `region` / `obs_zone` | `"us-central1"` / `"us-central1-a"` | Región de la IP estática y zona de cómputo de `obs-vm`. |
| `obs_machine_type` | `"e2-standard-2"` | Tipo de máquina para el stack ELK (2 vCPU, 8 GB RAM). |
| `obs_disk_size_gb` | `50` | Tamaño del disco de arranque `pd-balanced` en GB para índices de Elasticsearch y contenedores. |
| `obs_ssh_user` | `"deploy"` | Usuario SSH que Ansible utilizará para conectarse a `obs-vm`. |
| `obs_ssh_public_key` | `""` *(Requerido al aplicar)* | Clave pública SSH en formato OpenSSH inyectada en los metadatos de `obs-vm`. |
| `academix_log_source_ranges` | `[]` *(Requerido al aplicar)* | Lista de CIDRs `/32` de las VMs externas de Academix (`vm-production-k3s` y `vm-development`) autorizadas a enviar Beats TLS al puerto `5044`. |
| `kibana_allowed_ranges` | `["0.0.0.0/0"]` | Rangos CIDR autorizados para acceder a Kibana por HTTPS (`443/tcp`). |
| `obs_ssh_source_ranges` | `["0.0.0.0/0"]` | Rangos CIDR autorizados para conectarse por SSH (`22/tcp`) a `obs-vm`. |

### 4.2 Variables de Entorno de Ansible para Observabilidad (`observability.yml`)

| Variable de Entorno / Inventario | Dónde se define | Descripción |
| :--- | :--- | :--- |
| `ELASTIC_PASSWORD` | Entorno del controlador Ansible | Contraseña del superusuario `elastic` de Elasticsearch (usada también para ingresar a Kibana en el navegador). |
| `KIBANA_SYSTEM_PASSWORD` | Entorno del controlador Ansible | Contraseña de la cuenta interna `kibana_system` con la que el contenedor de Kibana se autentica contra Elasticsearch. |
| `LOGSTASH_WRITER_PASSWORD` | Entorno del controlador Ansible | Contraseña del usuario de mínimo privilegio `logstash_writer` con permisos restringidos a `yousac-logs-*`, `academix-logs-*`, `audit-*` y `unknown-logs-*`. |
| `obs_vm_internal_ip` | `inventory/observability.ini` | IP privada de `obs-vm` en `10.20.0.0/20`, incluida como `IP:` en el Subject Alternative Name (SAN) del certificado TLS de Logstash. |
| `obs_logstash_host` | `inventory/observability.ini` | IP pública de `obs-vm` a la que se conectan los agentes Filebeat de las VMs externas. |

### 4.3 Variables y Secretos de Academix Pass & CertiHub (`K3s`)

| Variable | Destino en K3s | Descripción |
| :--- | :--- | :--- |
| `PROD_IP` | `deploy-prod.sh` | IP pública estática de `vm-production-k3s` (define el dominio `<IP-con-guiones>.nip.io`). |
| `INTEGRATION_JWT_SECRET` | Secret `academix-secrets` | Secreto compartido HS256 (mínimo 32 caracteres) para verificar los tokens emitidos por `academix-service` (`iss=yousac`, `aud=academix`). **Debe ser idéntico a `ACADEMIX_JWT_SECRET` en YoUSAC.** |
| `CERT_SIGNING_SECRET` | Secret `academix-secrets` | Secreto criptográfico del servidor con el que `certificates` firma y verifica el `hash` HMAC-SHA256 y el `codigo_autenticidad` de cada diploma. |
| `STAFF_API_KEY` | Secret `academix-secrets` | Clave del personal administrativo validada en tiempo constante (`timingSafeEqual` / `hmac.compare_digest`) en `POST /api/reservations/checkin` y `POST /api/certificates/:id/revocar`. |
| `CERT_VERIFY_BASE_URL` | ConfigMap `academix-config` | URL base del portal público embebida en el código QR del PDF (`https://sa-practica-202101927.vercel.app`). |
| `FRONTEND_ORIGIN` | ConfigMap `academix-config` | Origen permitido por CORS en `reservations` y `certificates` (`https://sa-practica-202101927.vercel.app`). |
| `LOGSTASH_HOST` | `deploy-logging.sh` | IP pública de `obs-vm` hacia la cual el DaemonSet `filebeat` de K3s abre la conexión TLS en el puerto `5044`. |
| `ELK_CA_CERT_FILE` | `deploy-logging.sh` | Ruta local al archivo `infra/ansible/.artifacts/elk-ca.crt` para crear el Secret `filebeat-ca` en `namespace: logging`. |

### 4.4 Variables y Secretos de YoUSAC (`GKE Autopilot`)

| Variable | Destino en GKE (`ns: yousac`) | Descripción |
| :--- | :--- | :--- |
| `ACADEMIX_BASE_URL` | Secret `academix-secrets` | URL base del Ingress de Academix incluyendo `/api` (ej. `https://136-111-80-205.nip.io/api`). |
| `ACADEMIX_JWT_SECRET` | Secret `academix-secrets` | Secreto compartido HS256 con el que `academix-service` firma los tokens de integración. **Debe coincidir exactamente con `INTEGRATION_JWT_SECRET` de Academix.** |
| `ACADEMIX_SERVICE_URL` | ConfigMap `app-config` | Dirección gRPC interna de `academix-service` consumida por `api-gateway` (`academix-service:50055`). |
| `TRUST_PROXY_HOPS` | ConfigMap `app-config` | Número de saltos de proxy confiables en Express. En GKE Autopilot vale **`"2"`** (balanceador externo de Google + proxy de nodo) para registrar la IP real del cliente en `source.ip` e `ip_origen`. |
| `ELK_CA_CERT` | Secret `filebeat-ca` | Contenido PEM completo de `infra/ansible/.artifacts/elk-ca.crt` inyectado por Ansible en GKE. |
| `ELK_LOGSTASH_HOST` | ConfigMap `filebeat-config` | IP privada de `obs-vm` (`obs_vm_internal_ip`) alcanzada directamente a través de la VPC `yousac-vpc` en el puerto `5044`. |

---

## 5. Procedimiento Paso a Paso de Despliegue

### Paso 1: Aprovisionar la VM de Observabilidad (`obs-vm`) y Firewall con Terraform

Desde el directorio `infra/terraform` del repositorio de YoUSAC (`SA_PROYECTO_G2`), inicialice Terraform y aplique la configuración proporcionando la clave pública SSH y las IPs públicas `/32` de las máquinas virtuales de Academix:

```bash
cd infra/terraform

# 1. Inicializar y validar la configuración declarativa
terraform init
terraform fmt -check -recursive
terraform validate

# 2. Aplicar el plan pasando la clave SSH y las IPs públicas de Academix (K3s y Dev)
terraform apply   -var="obs_ssh_public_key=$(cat ~/.ssh/yousac_deploy_key.pub)"   -var='academix_log_source_ranges=["136.111.80.205/32","34.122.79.85/32"]'

# 3. Exportar las direcciones IP resultantes para los pasos siguientes
export OBS_EXTERNAL_IP="$(terraform output -raw obs_vm_external_ip)"
export OBS_INTERNAL_IP="$(terraform output -raw obs_vm_internal_ip)"
echo "obs-vm IP pública: $OBS_EXTERNAL_IP | IP interna VPC: $OBS_INTERNAL_IP"
```

---

### Paso 2: Configurar el Stack ELK, Certificados PKCS#8, ILM, Kibana y Filebeat en VMs con Ansible

#### 2.1 Instalar colecciones requeridas y preparar el inventario

Desde el directorio `infra/ansible` de YoUSAC, instale la colección `community.crypto` y genere el archivo `inventory/observability.ini` (ignorado por Git) a partir de la plantilla de ejemplo:

```bash
cd ../ansible

# 1. Instalar la colección criptográfica requerida por el rol elk
ansible-galaxy collection install -r requirements.yml

# 2. Crear el inventario real con las IPs de obs-vm y de las VMs de Academix
cat > inventory/observability.ini <<EOF
[observability]
obs-vm ansible_host=${OBS_EXTERNAL_IP} ansible_user=deploy obs_vm_internal_ip=${OBS_INTERNAL_IP}

[log_sources]
academix-dev  ansible_host=34.122.79.85   ansible_user=deploy filebeat_system_name=academix filebeat_environment=dev  obs_logstash_host=${OBS_EXTERNAL_IP}
academix-prod ansible_host=136.111.80.205 ansible_user=deploy filebeat_system_name=academix filebeat_environment=prod obs_logstash_host=${OBS_EXTERNAL_IP}

[all:vars]
ansible_ssh_private_key_file=~/.ssh/yousac_deploy_key
ansible_python_interpreter=/usr/bin/python3
EOF
```

#### 2.2 Exportar las contraseñas del Stack ELK y ejecutar el playbook `observability.yml`

```bash
# 1. Definir las credenciales (no deben ser vacías ni contener el carácter "'")
export ELASTIC_PASSWORD="<password-seguro-elastic>"
export KIBANA_SYSTEM_PASSWORD="<password-seguro-kibana-system>"
export LOGSTASH_WRITER_PASSWORD="<password-seguro-logstash-writer>"

# 2. Verificar conectividad SSH hacia obs-vm y las VMs de Academix
ansible -i inventory/observability.ini all -m ping

# 3. Ejecutar el playbook completo de observabilidad
ansible-playbook -i inventory/observability.ini playbooks/observability.yml
```

Durante la ejecución de `playbooks/observability.yml`, Ansible realiza de forma automatizada e idempotente las siguientes operaciones:
1. **Play 1 (`hosts: observability`, rol `elk`)**:
   - Instala Docker Engine y Docker Compose plugin, configura `vm.max_map_count=262144` en `/etc/sysctl.d/99-elasticsearch.conf` y crea la estructura `/opt/elk/{certs,pipeline,nginx}`.
   - Genera la Autoridad Certificadora `/opt/elk/certs/ca.crt`, la llave privada de Logstash en formato **PKCS#8** (`/opt/elk/certs/logstash.key`, requerido por el plugin `beats` de Logstash 8.x) y el certificado `/opt/elk/certs/logstash.crt` con `subject_alt_name` para `IP:${OBS_INTERNAL_IP}`, `IP:${OBS_EXTERNAL_IP}`, `IP:127.0.0.1` y `DNS:localhost`.
   - Descarga el certificado público de la CA a **`infra/ansible/.artifacts/elk-ca.crt`** en la máquina de control.
   - Renderiza `/opt/elk/.env` (`0600`), `/opt/elk/docker-compose.yml`, `/opt/elk/nginx/kibana.conf` y el pipeline `/opt/elk/pipeline/main.conf`, y levanta los cuatro contenedores (`elasticsearch`, `logstash`, `kibana`, `nginx`).
   - Espera a que `https://127.0.0.1:9200/_cluster/health` responda `yellow` o `green`, asigna la contraseña de `kibana_system`, crea las políticas ILM **`logs-7d`** (borrado a los 7 días) y **`audit-30d`** (borrado a los 30 días), registra los *index templates* `yousac-academix-logs` y `yousac-academix-audit` con `number_of_replicas: 0` y tipos explícitos (`keyword`, `ip`, `double`, `date`), y crea el rol y usuario `logstash_writer`.
   - Espera a que Kibana responda en `http://127.0.0.1:5601/api/status` e importa `infra/observability/kibana/saved-objects.ndjson` mediante `POST /api/saved_objects/_import?overwrite=true`.
2. **Play 2 (`hosts: log_sources`, rol `filebeat`)**:
   - Instala `filebeat=8.15.3` desde el repositorio oficial de Elastic en las VMs de Academix, copia `infra/ansible/.artifacts/elk-ca.crt` a `/etc/filebeat/certs/ca.crt`, valida la configuración con `filebeat test config -c` y activa el servicio `systemd` `filebeat`.

Verifique que el certificado CA haya quedado extraído localmente:

```bash
ls -lh infra/ansible/.artifacts/elk-ca.crt
```

---

### Paso 3: Desplegar Academix Pass & CertiHub (`certificates` + Outbox) y Filebeat en K3s

#### 3.1 Desplegar los microservicios de Academix y CertiHub (`deploy-prod.sh`)

Desde el repositorio de Academix (`SA_PRACTICA_202101927`), exporte los secretos de producción (asegurando que `INTEGRATION_JWT_SECRET` sea el mismo valor que se configurará como `ACADEMIX_JWT_SECRET` en YoUSAC) y ejecute `PRACTICA-10/scripts/deploy-prod.sh`:

```bash
cd /ruta/a/SA_PRACTICA_202101927

export PROD_IP="136.111.80.205"
export REGISTRY="ghcr.io/wilsonarguette"
export TAG="1.1.0"
export FRONTEND_ORIGIN="https://sa-practica-202101927.vercel.app"
export LETSENCRYPT_EMAIL="admin@ingenieria.usac.edu.gt"
export POSTGRES_USER="academix"
export POSTGRES_PASSWORD="<password-postgres>"
export RABBITMQ_USER="academix"
export RABBITMQ_PASS="<password-rabbitmq>"
export GHCR_USER="wilsonarguette"
export GHCR_PULL_TOKEN="<token-lectura-ghcr>"
export INTEGRATION_JWT_SECRET="<secreto-compartido-jwt-hs256-min-32-bytes>"
export CERT_SIGNING_SECRET="<secreto-hmac-sha256-certihub-min-32-bytes>"
export STAFF_API_KEY="<clave-personal-checkin-revocacion>"

bash PRACTICA-10/scripts/deploy-prod.sh
```

El script `deploy-prod.sh`:
1. Extrae `/etc/rancher/k3s/k3s.yaml` por SSH y apunta el contexto temporal de `kubectl` a `https://${PROD_IP}:6443`.
2. Instala/actualiza `cert-manager` y aplica el `ClusterIssuer` `letsencrypt-prod`.
3. Crea de forma idempotente el Secret `academix-secrets` en `namespace: academix` incluyendo `DATABASE_URL`, `AMQP_URL`, `CERT_SIGNING_SECRET`, `INTEGRATION_JWT_SECRET` y `STAFF_API_KEY`.
4. Aplica en orden numérico todos los manifiestos de `PRACTICA-10/k8s/[1-9]*.yaml`, incluyendo **`65-certificates.yaml`** (Deployment y Service `certificates` en `:3004`) y **`70-ingress.yaml`** (Ingress de Traefik con middlewares `strip-catalog`, `strip-reservations` y `strip-certificates`).
5. Espera a que la migración de `catalog` cree la columna `catalogo.evento.curso_codigo` (`SELECT curso_codigo FROM catalogo.evento LIMIT 1`) antes de cargar `PRACTICA-8/backend/db/seed.sql` con los eventos vinculados a `MADISC`, `AED`, `POO`, `BD1`, `SO1` y `RC1`.

#### 3.2 Desplegar el DaemonSet de Filebeat en K3s (`deploy-logging.sh`)

Con el contexto de `kubectl` apuntando al clúster K3s y utilizando el certificado `elk-ca.crt` extraído en el Paso 2, ejecute `PRACTICA-10/scripts/deploy-logging.sh`:

```bash
LOGSTASH_HOST="${OBS_EXTERNAL_IP}" ELK_CA_CERT_FILE="/ruta/a/SA_PROYECTO_G2/infra/ansible/.artifacts/elk-ca.crt"   bash PRACTICA-10/scripts/deploy-logging.sh
```

Este script crea el namespace `logging`, inyecta el Secret `filebeat-ca`, aplica el RBAC de solo lectura (`10-filebeat-rbac.yaml`) y el ConfigMap (`20-filebeat-config.yaml`), calcula `CONFIG_CHECKSUM` (hash SHA-256 combinado del ConfigMap, el certificado CA y `LOGSTASH_HOST`) y despliega el DaemonSet `filebeat` (`30-filebeat-daemonset.yaml`), esperando su rollout completo.

---

### Paso 4: Desplegar YoUSAC (`academix-service`, Gateway y Filebeat) en GKE Autopilot

#### 4.1 Configuración de Secretos en GitHub Actions (`.github/workflows/ci-cd.yml`)

En el repositorio de YoUSAC (`SA_PROYECTO_G2` ➔ *Settings* ➔ *Secrets and variables* ➔ *Actions*), registre los siguientes secretos adicionales para la Fase 3:

| Repository Secret | Valor |
| :--- | :--- |
| `ACADEMIX_BASE_URL` | `https://136-111-80-205.nip.io/api` *(URL pública del Ingress de K3s con sufijo `/api`)* |
| `ACADEMIX_JWT_SECRET` | El mismo valor exacto configurado en `INTEGRATION_JWT_SECRET` dentro de K3s |
| `ELK_CA_CERT` | Contenido íntegro en texto PEM del archivo `infra/ansible/.artifacts/elk-ca.crt` |
| `ELK_LOGSTASH_HOST` | Valor de `obs_vm_internal_ip` (IP privada de `obs-vm` en `10.20.0.0/20`) |

Al hacer push de un tag semántico (`v3.0.0`), el workflow `.github/workflows/ci-cd.yml`:
1. Ejecuta en paralelo los siete jobs de pruebas unitarias: `test-catalog-service`, `test-identity-service`, `test-playback-service`, `test-analytics-service`, **`test-academix-service`** (`go vet ./... && go test -v ./...`), **`test-api-gateway`** (`npm ci && npm test`) y **`test-frontend`** (`npm ci && npm test`).
2. Construye y publica en `ghcr.io` la matriz de imágenes (incluyendo `academix-service`).
3. Ejecuta el job `configure-deploy`, que invoca `infra/ansible/playbooks/site.yml` con el rol `yousac_app`.

#### 4.2 Ejecución directa del despliegue en GKE con Ansible (`site.yml`)

Para aplicar o actualizar los manifiestos de YoUSAC desde la máquina de administración autenticada contra `yousac-gke`:

```bash
cd /ruta/a/SA_PROYECTO_G2/infra/ansible

# 1. Obtener credenciales del clúster GKE Autopilot
gcloud container clusters get-credentials yousac-gke   --region us-central1   --project proyecto-2-sa

# 2. Exportar variables de integración con Academix y de conexión a Logstash
export IMAGE_TAG="v3.0.0"
export ACADEMIX_BASE_URL="https://136-111-80-205.nip.io/api"
export ACADEMIX_JWT_SECRET="${INTEGRATION_JWT_SECRET}"
export ELK_CA_CERT="$(cat .artifacts/elk-ca.crt)"
export ELK_LOGSTASH_HOST="${OBS_INTERNAL_IP}"

# 3. Ejecutar el playbook de aplicación hacia GKE
ansible-playbook -i inventory/hosts.ini playbooks/site.yml
```

El rol `yousac_app` (`infra/ansible/roles/yousac_app/tasks/main.yml`) ejecuta las siguientes acciones clave para la Fase 3:
- **Validación de paridad de secretos**: si solo una de las variables `ACADEMIX_BASE_URL` / `ACADEMIX_JWT_SECRET` está definida (o solo una de `ELK_CA_CERT` / `ELK_LOGSTASH_HOST`), el playbook falla explícitamente (`ansible.builtin.fail`) para evitar configuraciones parciales silenciosas.
- **Secret `academix-secrets` y rotación automática**: crea el Secret en `namespace: yousac` con `no_log: true` e inyecta en `08-academix-service.yaml.j2` la anotación `checksum/academix-secrets: "{{ (academix_base_url ~ ':' ~ academix_jwt_secret) | hash('sha256') }}"`, forzando un *rolling restart* de los pods cuando rotan las credenciales aunque el tag de imagen no cambie.
- **ConfigMap `app-config` (`01-configmap.yaml.j2`)**: define `ACADEMIX_SERVICE_URL: "academix-service:50055"`, `SERVICE_ENV: "prod"` y **`TRUST_PROXY_HOPS: "2"`** para `api-gateway`.
- **Deployment y Service `academix-service` (`08-academix-service.yaml.j2`)**: despliega 2 réplicas con `readinessProbe` y `livenessProbe` gRPC nativos en el puerto `:50055`.
- **DaemonSet `filebeat` (`11-filebeat.yaml.j2`)**: despliega Filebeat 8.15.3 en `namespace: yousac` cumpliendo las políticas de seguridad de GKE Autopilot (`privileged: false`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, `capabilities.drop: [ALL]`, `/var/log` montado en `readOnly: true` y registro en `emptyDir`).

---

### Paso 5: Despliegue en Entorno Local / Desarrollo (Docker Compose)

Para levantar ambos sistemas en un entorno local de desarrollo o pruebas de integración:

```bash
# 1. Levantar Academix Pass & CertiHub (Postgres, RabbitMQ, catalog, reservations, worker, certificates)
cd /ruta/a/SA_PRACTICA_202101927/PRACTICA-8/backend
docker compose -f docker-compose.dev.yml up -d --build

# 2. Levantar YoUSAC (MySQL, Redis, identity, catalog, playback, analytics, federation, academix-service, api-gateway, frontend)
cd /ruta/a/SA_PROYECTO_G2
docker compose -f docker-compose.dev.yml up -d --build
```

En desarrollo local, `TRUST_PROXY_HOPS` toma su valor por defecto `1` y `academix-service` se comunica con Academix usando `ACADEMIX_JWT_SECRET` compartido con `INTEGRATION_JWT_SECRET`.

---

## 6. Verificación Post-Despliegue (Smoke Tests y Validación E2E)

Una vez completadas las cuatro etapas, ejecute las siguientes comprobaciones para certificar el estado operativo de los servicios, la integración entre plataformas y la ingesta en el Stack ELK.

### 6.1 Verificar estado de Pods, DaemonSets y Servicios en ambos clústeres

```bash
# En GKE Autopilot (YoUSAC)
kubectl -n yousac get deploy,ds,svc
kubectl -n yousac rollout status deploy/academix-service
kubectl -n yousac rollout status ds/filebeat

# En K3s (Academix Pass & CertiHub)
kubectl -n academix get deploy,svc,ingress,certificate
kubectl -n academix rollout status deploy/certificates
kubectl -n logging rollout status ds/filebeat
```

### 6.2 Verificar listado de talleres, reserva idempotente, check-in y emisión de certificado

```bash
# 1. Consultar eventos del curso AED directamente en el Ingress de Academix
curl -fsS "https://136-111-80-205.nip.io/api/catalog/eventos?curso=AED" | jq .

# 2. Consultar talleres desde YoUSAC (requiere cookie de sesión activa) y verificar X-Correlation-Id
curl -i -fsS -b cookies.txt   -H "X-Correlation-Id: corr-smoke-001"   "https://<HOST_YOUSAC>/api/academix/talleres?cursoCodigo=AED"

# 3. Registrar asistencia (check-in del personal con X-Staff-Key) en Academix
curl -fsS -X POST "https://136-111-80-205.nip.io/api/reservations/checkin"   -H "Content-Type: application/json"   -H "X-Staff-Key: ${STAFF_API_KEY}"   -d '{"ticketId":"<UUID_TICKET>","codigoValidacion":"<CODIGO_HEX>"}' | jq .

# 4. Verificar públicamente un certificado emitido en CertiHub (sin autenticación)
curl -fsS "https://136-111-80-205.nip.io/api/certificates/verify/<CODIGO_AUTENTICIDAD>" | jq .
```

### 6.3 Verificar Elasticsearch, políticas ILM, índices y Dashboard de Kibana

Conectándose por SSH a `obs-vm` (donde `9200` y `5601` escuchan en `127.0.0.1`) o consultando Kibana por HTTPS en `https://${OBS_EXTERNAL_IP}`:

```bash
# 1. Salud del clúster Elasticsearch y conteo de documentos por índice
ssh -i ~/.ssh/yousac_deploy_key deploy@"${OBS_EXTERNAL_IP}"   "curl -sk -u elastic:'${ELASTIC_PASSWORD}' 'https://127.0.0.1:9200/_cat/indices/yousac-logs-*,academix-logs-*,audit-*?v'"

# 2. Verificar las políticas ILM (logs-7d y audit-30d)
ssh -i ~/.ssh/yousac_deploy_key deploy@"${OBS_EXTERNAL_IP}"   "curl -sk -u elastic:'${ELASTIC_PASSWORD}' 'https://127.0.0.1:9200/_ilm/policy/logs-7d,audit-30d?pretty'"

# 3. Verificar que Kibana responde detrás del Reverse Proxy Nginx (:443 TLS)
curl -sk -I "https://${OBS_EXTERNAL_IP}/login" | head -n 5
```

En el navegador, ingrese a **`https://<obs_vm_external_ip>/`** con el usuario `elastic` y la contraseña `ELASTIC_PASSWORD`, abra **Analytics ➔ Dashboard ➔ "YoUSAC + Academix — Operación y Seguridad"** y compruebe:
- El selector interactivo de severidad (`log.level` ∈ `INFO`, `WARN`, `ERROR`).
- Los paneles de intentos de login no autorizados (`event.action: login_failed`) mostrando la IP real del cliente (`source.ip`), correo (`user.email`) y motivo (`event.reason`).
- La búsqueda en **Discover** filtrando por `correlation_id: "corr-smoke-001"` para observar la traza unificada a través de `api-gateway`, `academix-service`, `reservations`, `worker` y `certificates`.

---

## 7. Guía de Resolución de Problemas (Troubleshooting)

| Síntoma observado | Causa probable | Solución |
| :--- | :--- | :--- |
| Logstash se reinicia con error `Private key is not in PKCS#8 format` | El plugin `beats` de Logstash 8.x rechaza llaves privadas en formato tradicional PKCS#1 (`BEGIN RSA PRIVATE KEY`). | Reejecutar el rol `elk` de `playbooks/observability.yml`: la tarea `community.crypto.openssl_privatekey` genera `/opt/elk/certs/logstash.key` con `format: pkcs8` (`BEGIN PRIVATE KEY`). |
| Filebeat en GKE o K3s registra `x509: cannot validate certificate for <IP> because it doesn't contain any IP SANs` | Se configuró un nombre DNS en `LOGSTASH_HOST` o cambió la IP de `obs-vm` sin regenerar `logstash.crt`. | Pasar siempre la **dirección IP** (`obs_vm_internal_ip` en GKE, `obs_vm_external_ip` en K3s). Si la IP cambió, borrar `/opt/elk/certs/logstash.crt` en `obs-vm` y volver a correr `playbooks/observability.yml` + `deploy-logging.sh` / `site.yml`. |
| Los eventos `login_failed` muestran en `source.ip` una IP `10.x.x.x` o `35.191.x.x` en lugar de la IP pública del cliente | `TRUST_PROXY_HOPS` está en `1` detrás del balanceador externo de GKE (que añade 2 saltos en `X-Forwarded-For`). | Verificar que en el ConfigMap `app-config` de GKE (`01-configmap.yaml.j2`) esté definido `TRUST_PROXY_HOPS: "2"` y reiniciar `deploy/api-gateway`. |
| En Logstash aparecen índices literales `%{[service.system]}-logs-...` | Referencia con punto en lugar de sintaxis anidada tras `decode_json_fields` + `expand_keys: true` de Filebeat. | Verificar que `/opt/elk/pipeline/main.conf` use referencias anidadas `[service][system]`, `[log][level]` y `[event][category]` (implementado en `roles/elk/templates/main.conf.j2`). |
| `GET /api/certificates/...` en K3s responde `404 Not Found` a través de Traefik | El middleware de Traefik recortó `/api/certificates` completo cuando FastAPI espera el prefijo `/certificates`. | Verificar en `PRACTICA-10/k8s/70-ingress.yaml` que el middleware `strip-certificates` recorte únicamente `prefixes: ["/api"]`. |
| Rotación de `ACADEMIX_JWT_SECRET` o `ELK_CA_CERT` no surte efecto en los pods en ejecución | Los contenedores leen variables de entorno y volúmenes de secretos al arrancar. | Reejecutar `site.yml` o `deploy-logging.sh`: las anotaciones `checksum/academix-secrets` y `checksum/config` cambian automáticamente y disparan un `RollingUpdate` de los pods. |
