# YoUSAC en GKE — Entorno de Producción Cloud-Native

Estos son los pasos para desplegar YoUSAC en un clúster de GKE (Google Kubernetes Engine) con Ingress, HTTPS y Cloud SQL. 

## 0. Prerrequisitos locales

```bash
gcloud components install kubectl gke-gcloud-auth-plugin
gcloud auth login
gcloud config set project <TU_PROJECT_ID>
```

## 1. Crear el clúster de GKE

```bash
gcloud container clusters create-auto yousac-cluster \
  --region=us-central1
```

`create-auto` (GKE Autopilot) es la opción más simple para un proyecto académico — Google gestiona los nodos, y ya viene con el Ingress `gce` y el CSI driver de discos habilitados por defecto (necesario para el PVC de Redis). Si prefieres GKE Standard (más control, pero tú administras los nodos), usa `gcloud container clusters create` en su lugar.

Conéctate:

```bash
gcloud container clusters get-credentials yousac-cluster --region=us-central1
kubectl get nodes
```

## 2. Aplicar el namespace

```bash
kubectl apply -f k8s/00-namespace.yaml
```

## 3. Cuenta de servicio para el Cloud SQL Auth Proxy

Distinta de la que ya usas para GCS — esta solo necesita permiso de conexión a Cloud SQL:

```bash
gcloud iam service-accounts create yousac-cloudsql-proxy \
  --display-name="YoUSAC Cloud SQL Auth Proxy"

gcloud projects add-iam-policy-binding <TU_PROJECT_ID> \
  --member="serviceAccount:yousac-cloudsql-proxy@<TU_PROJECT_ID>.iam.gserviceaccount.com" \
  --role="roles/cloudsql.client"

gcloud iam service-accounts keys create cloudsql-proxy-key.json \
  --iam-account=yousac-cloudsql-proxy@<TU_PROJECT_ID>.iam.gserviceaccount.com
```

## 4. Crear los Secrets reales (nunca se commitean)
Estos se encuentran en los .env y tambien en los json que se descargen de GCP

```bash
# MySQL / Cloud SQL
kubectl create secret generic cloudsql-credentials \
  --namespace=yousac \
  --from-literal=DB_USER=root \
  --from-literal=DB_PASSWORD='<TU_PASSWORD_ROTADO>'

# identity-service
kubectl create secret generic identity-service-secrets \
  --namespace=yousac \
  --from-literal=JWT_SECRET="$(openssl rand -hex 32)" \
  --from-literal=GOOGLE_CLIENT_ID='<TU_GOOGLE_CLIENT_ID>' \
  --from-literal=SMTP_USER='<TU_SMTP_USER>' \
  --from-literal=SMTP_PASSWORD='<TU_SMTP_PASSWORD>'

# Google Cloud Storage (Material Adjunto) — usa el mismo JSON que ya
# generaste para el bucket (backend/api-gateway/.env)
kubectl create secret generic gcs-credentials \
  --namespace=yousac \
  --from-literal=GCS_CLIENT_EMAIL='<client_email del JSON>' \
  --from-literal=GCS_PRIVATE_KEY="$(node -e "console.log(require('./ruta/a/tu-gcs-key.json').private_key)")"

# Cloud SQL Auth Proxy — este SI es from-file (monta el JSON completo)
kubectl create secret generic cloudsql-proxy-key \
  --namespace=yousac \
  --from-file=credentials.json=./cloudsql-proxy-key.json

# Pull de imagenes privadas de GHCR — usa un Personal Access Token
# (Settings > Developer settings > Personal access tokens > scope
# read:packages) de tu cuenta de GitHub
kubectl create secret docker-registry ghcr-pull-secret \
  --namespace=yousac \
  --docker-server=ghcr.io \
  --docker-username=<TU_USUARIO_GITHUB> \
  --docker-password='<TU_PAT_read:packages>'
```

Borra `cloudsql-proxy-key.json` de tu disco en cuanto termines (igual que hiciste con la key de GCS).

## 5. Completar el ConfigMap

Edita `k8s/01-configmap.yaml` y reemplaza los 4 valores `CHANGE_ME*`:
- `CLOUD_SQL_INSTANCE_CONNECTION_NAME` (formato `proyecto:region:instancia` — lo ves con `gcloud sql instances describe <tu-instancia>`)
- `GCS_BUCKET_NAME`, `GCS_PROJECT_ID`
- `CORS_ORIGIN` / `FRONTEND_BASE_URL` (déjalos con la IP del Ingress mientras no tengas dominio — puedes volver a este paso después del paso 7)
  - Para el ingres primero se debe de aplicar el paso 6 y luego se puede obtener la IP con `kubectl get ingress -n yousac` y reemplazalas.

Estos valores **no son secretos** (nombres de recursos, no credenciales), así que sí se pueden commitear una vez completados.

## 6. Desplegar todo

```bash
kubectl apply -f 00-namespace.yaml
kubectl apply -f 01-configmap.yaml
kubectl apply -f 03-redis.yaml
kubectl apply -f 04-identity-service.yaml
kubectl apply -f 05-catalog-service.yaml
kubectl apply -f 06-playback-service.yaml
kubectl apply -f 07-analytics-service.yaml
kubectl apply -f 08-api-gateway.yaml
kubectl apply -f 09-frontend.yaml
kubectl apply -f 10-ingress.yaml
```

(No se aplica `02-secrets.example.yaml` — esos ya los creaste con `kubectl create secret` en el paso 4).

## 7. Verificar

```bash
kubectl get pods -n yousac -w
```

Los 4 microservicios con base de datos deben mostrar `2/2 READY` (app + sidecar `cloud-sql-proxy`). Si alguno queda en `CrashLoopBackOff`:

```bash
kubectl logs -n yousac deploy/identity-service -c identity-service   # la app
kubectl logs -n yousac deploy/identity-service -c cloud-sql-proxy    # el tunel a Cloud SQL
```

La IP pública del Ingress tarda unos minutos en aparecer la primera vez:

```bash
kubectl get ingress -n yousac -w
```

Cuando tenga `ADDRESS`, abre `http://<esa-ip>` en el navegador — debería cargar el frontend, y el login/catálogo/reproductor deberían funcionar contra el `api-gateway` en `/api/*`.

## 8. HTTPS con dominio real (opcional, cuando lo tengas)

1. Reserva una IP estática: `gcloud compute addresses create yousac-ip --global`
2. Apunta tu dominio (registro A) a esa IP
3. Descomenta el bloque `ManagedCertificate` y las 2 annotations comentadas en `k8s/10-ingress.yaml`
4. `kubectl apply -f k8s/10-ingress.yaml`
5. Espera a que el certificado quede `Active`: `kubectl describe managedcertificate yousac-cert -n yousac`

```bash
https://8.233.195.212.nip.io/login
```
