# Infraestructura como Código — YoUSAC (Terraform + Ansible)

Aprovisiona y configura **las 2 VMs compartidas** con *Academix Pass & CertiHub*:

| VM | Rol | Tamaño | YoUSAC corre como |
|---|---|---|---|
| `vm-development` | Entorno Dev | e2-standard-2 (2 vCPU / 8 GB), 40 GB | Docker Compose → `http://<IP_DEV>:8081` |
| `vm-production-k3s` | Entorno Prod | e2-standard-4 (4 vCPU / 16 GB), 60 GB | K3s + Ingress Traefik → `https://yousac.<IP_PROD con guiones>.nip.io` |

Academix Pass sigue en `https://<IP con guiones>.nip.io` (80/443). Conviven por **host** (Ingress/Traefik) y, en dev, por **puerto** (Caddy de Academix ocupa 80/443; YoUSAC usa 8081).

## Estructura

```
infra/terraform/          VPC, subred, firewall, IPs fijas, 2 VMs  (COMPARTIDO con Academix)
infra/terraform-storage/  Bucket de Material Adjunto + política de acceso (solo YoUSAC, estado propio)
infra/ansible/            base (usuarios, SSH seguro) · docker · observability (node-exporter, Fluent Bit) · k3s
deploy/docker-compose.vm.yml   stack Dev (solo imágenes de GHCR, Cloud SQL por Auth Proxy)
deploy/k3s/                    manifiestos Prod (envsubst)
deploy/scripts/                deploy-dev.sh / deploy-prod.sh (los invoca el pipeline)
```

## Regla de oro: `infra/terraform` y `infra/ansible` deben ser IDÉNTICOS en ambos repos

Los dos repos usan el **mismo estado remoto** (mismo bucket y prefijo `practica-9`), así que ven los mismos recursos. Si el código difiere, un `terraform apply` desde el repo "atrasado" revertiría los cambios del otro (por ejemplo, volvería las VMs a `e2-medium` o borraría la regla del puerto 8081).

**Antes del primer tag**, copia estas carpetas al repo de Academix (`PRACTICA-9/terraform` y `PRACTICA-9/ansible`) y súbelas allí también:

- `terraform/`: `main.tf`, `variables.tf`, `firewall.tf` (tamaños por rol, `allow_stopping_for_update`, regla `web_extra`)
- `ansible/`: rol `observability`, `playbooks/observability.yml` y `playbooks/site.yml`

No cambies `name_prefix` (`academix9`): es lo que mantiene los nombres de los recursos existentes y evita recrearlos.

## Secretos de GitHub (Settings → Secrets and variables → Actions) en ESTE repo

**Infraestructura** (usa los mismos valores que ya tienes en el repo de Academix):

| Secreto | Contenido |
|---|---|
| `GCP_SA_KEY` | JSON de la cuenta de servicio de Terraform (la misma de Academix). Roles: `compute.admin`, `iam.serviceAccountUser`, `storage.admin` |
| `GCP_PROJECT_ID` | ID del proyecto de GCP (`proyecto-2-sa`) |
| `TF_STATE_BUCKET` | Bucket de GCS del estado de Terraform |
| `VM_SSH_KEY` | Llave SSH **privada** de despliegue (la misma de Academix) |
| `LETSENCRYPT_EMAIL` | Correo para Let's Encrypt (el mismo de Academix) |
| `GHCR_PULL_TOKEN` | *(recomendado)* PAT con `read:packages`. Sin él se usa `GITHUB_TOKEN`, que **caduca al terminar el job** y los pods no podrán volver a descargar la imagen si se reinician |

Variable opcional: `TF_STATE_PREFIX` (por defecto `practica-9`, el prefijo que ya usa Academix).

**Aplicación** (los valores salen de tus `.env` actuales):

| Secreto | De dónde sale |
|---|---|
| `CLOUD_SQL_INSTANCE_CONNECTION_NAME` | `proyecto-2-sa:us-central1:free-trial-first-project` |
| `CLOUDSQL_PROXY_KEY` | JSON completo de la SA `yousac-cloudsql-proxy` (rol `cloudsql.client`) |
| `DB_USER`, `DB_PASSWORD` | `.env` de cualquier microservicio |
| `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `SMTP_USER`, `SMTP_PASSWORD` | `.env` de identity-service |
| `GCS_BUCKET_NAME`, `GCS_PROJECT_ID`, `GCS_CLIENT_EMAIL`, `GCS_PRIVATE_KEY` | `.env` del api-gateway |

`GCS_PRIVATE_KEY`: pégala tal cual (con `\n` literales o saltos reales; los scripts lo normalizan). Revisa que `GCS_PROJECT_ID` sea el **ID del proyecto** (`proyecto-2-sa`) y no el `private_key_id` del JSON.

Los secretos que ya existían de la etapa anterior (`DEV_VM_*`) ya no se usan; puedes borrarlos. `GCP_SA_KEY` ahora debe ser la SA de Terraform, no la de GKE.

## Flujo del pipeline (push de tag `vX.Y.Z` sobre un commit de `main`)

`tests (4 servicios)` → `verify-tag-on-main` → `build-and-push` (GHCR) → `provision` (Terraform + Ansible) → `deploy-dev` ∥ `deploy-prod` → `summary`.
`provision-storage` (bucket) corre en paralelo y no bloquea el despliegue.

- Si Academix ya creó las VMs, `terraform apply` no cambia nada (mismo estado); solo la primera ejecución con este código redimensiona las VMs (reinicio breve de cada una).
- No lances el tag de un repo mientras corre el del otro: el *state lock* de GCS hará fallar al segundo.
- Cuota: 6 vCPU en `us-central1` entre las dos VMs. Si aún existen VMs de la etapa anterior (la de CD manual o el clúster GKE), elimínalas para no agotar la cuota.

## Qué hace falta en el lado de Cloud SQL / Google

- Cloud SQL Auth Proxy no requiere IPs autorizadas: basta la SA con `roles/cloudsql.client` y la Cloud SQL Admin API habilitada.
- **Google Sign-In**: Google no acepta `http://<IP>:8081` como origen autorizado; en Dev el login con Google no funcionará (el login por correo sí). En Prod agrega `https://yousac.<IP>.nip.io` como origen autorizado.
