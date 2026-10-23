# Infraestructura como Código — YoUSAC en GKE (Terraform + Ansible)

YoUSAC se despliega en **GKE (Autopilot)**. No usa VMs: las 2 VMs (Dev con Docker Compose y Prod con K3s) quedan solo para la práctica de *Academix Pass*, que tiene su propio repo y su propio pipeline. Los dos pipelines son independientes y **no comparten estado de Terraform**.

Todo se crea desde el pipeline; nada se crea por consola.

```
infra/terraform/          VPC, subred pública y privada, Cloud NAT, firewall, IP estática global, clúster GKE
infra/terraform-storage/  Bucket de Material Adjunto + política de acceso (se adopta el existente)
infra/ansible/            Rol yousac_app: Secrets, ConfigMap, Deployments, Services, Redis (PVC), Ingress HTTPS
```

## Flujo del pipeline (push de tag `vX.Y.Z` sobre un commit de `main`)

`tests (4 servicios)` → `verify-tag-on-main` → `build-and-push` (GHCR) → **`provision`** (Terraform) → **`configure-deploy`** (Ansible).
`provision-storage` (bucket) corre en paralelo y no bloquea el despliegue.

| Etapa | Qué hace |
|---|---|
| Terraform | Habilita APIs; crea VPC, subredes pública/privada, Cloud NAT, firewall, IP global estática y el clúster GKE Autopilot. Estado en GCS, prefijo `yousac-gke` |
| Ansible | Con el kubeconfig del clúster: namespace, Secrets (desde GitHub Secrets), ConfigMap, Deployments (2 réplicas, límites, probes), Services ClusterIP, Redis con PVC, Ingress + ManagedCertificate + redirección HTTP→HTTPS |

URL final: `https://<IP_DEL_INGRESS>.nip.io` (la IP aparece en el resumen del job y con `terraform output ingress_ip`). El certificado administrado por Google tarda **15–60 min** en quedar `Active` la primera vez; hasta entonces HTTPS no responde. Estado: `kubectl -n yousac get managedcertificate,ingress,pods`.

## Secretos de GitHub (Settings → Secrets and variables → Actions)

**Infraestructura**

| Secreto | Contenido |
|---|---|
| `GCP_SA_KEY` | JSON de la cuenta de servicio `github-deployer`. Roles: `compute.admin`, `container.admin`, `iam.serviceAccountUser`, `serviceusage.serviceUsageAdmin`, `storage.admin` |
| `GCP_PROJECT_ID` | ID del proyecto (`proyecto-2-sa`) |
| `TF_STATE_BUCKET` | Bucket de GCS del estado de Terraform |
| `GHCR_PULL_TOKEN` | PAT (classic) con `read:packages`; los pods lo usan para descargar las imágenes |

**Aplicación**: `CLOUD_SQL_INSTANCE_CONNECTION_NAME`, `CLOUDSQL_PROXY_KEY`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `SMTP_USER`, `SMTP_PASSWORD`, `GCS_BUCKET_NAME`, `GCS_PROJECT_ID`, `GCS_CLIENT_EMAIL`, `GCS_PRIVATE_KEY`, `FEDERATION_API_KEY`.

**Federación (consumir el catálogo del Grupo 10)**: `FEDERATION_PEER_URL` (`https://api.34.49.74.134.nip.io/federation/v1`, sin barra final) y `FEDERATION_PEER_KEY` (la llave que ellos te dieron). Son opcionales: sin ellos el buscador muestra solo las clases locales.

Ya no se usan `VM_SSH_KEY` ni `LETSENCRYPT_EMAIL` en este repo (puedes borrarlos de aquí).

Permiso nuevo para `github-deployer`:

```bash
gcloud projects add-iam-policy-binding proyecto-2-sa \
  --member="serviceAccount:github-deployer@proyecto-2-sa.iam.gserviceaccount.com" \
  --role="roles/container.admin"
```

## Limpieza de lo anterior (una sola vez)

- El clúster `yousac-cluster` y la IP `yousac-ip` creados a mano en la fase anterior ya no se usan; Terraform crea `yousac-gke` y `yousac-ingress-ip`. Bórralos para no pagar de más.
- En la VM de producción de la práctica queda el namespace `yousac` y en la de dev el directorio `/opt/yousac`: elimínalos para liberar recursos (`kubectl delete ns yousac`; `cd /opt/yousac && docker compose down -v`).
- Cloud SQL Auth Proxy no requiere IPs autorizadas: basta la SA con `roles/cloudsql.client`.

## Cuidados

- **Costo**: Autopilot cobra por los pods en ejecución y el Load Balancer cobra por hora. Si no lo usas, `terraform destroy` (o borra el clúster desde Terraform) para no gastar crédito.
- **Google Sign-In**: agrega `https://<IP>.nip.io` como origen autorizado en el cliente OAuth.
