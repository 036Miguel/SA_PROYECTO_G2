#!/usr/bin/env bash
# Despliega YoUSAC (entorno PROD) en el cluster K3s de vm-production-k3s.
# Los pods descargan las imagenes del registry (pull con imagePullSecret).
# Convive con Academix Pass en el mismo cluster: namespace propio (yousac) y
# host propio (yousac.<ip>.nip.io); cert-manager y el ClusterIssuer se reutilizan.
#
# Variables requeridas:
#   PROD_IP REGISTRY TAG LETSENCRYPT_EMAIL GHCR_USER GHCR_PULL_TOKEN
#   CLOUD_SQL_INSTANCE_CONNECTION_NAME CLOUDSQL_PROXY_KEY DB_USER DB_PASSWORD
#   JWT_SECRET GOOGLE_CLIENT_ID SMTP_USER SMTP_PASSWORD
#   GCS_BUCKET_NAME GCS_PROJECT_ID GCS_CLIENT_EMAIL GCS_PRIVATE_KEY
# Opcional: SSH_KEY_FILE, SSH_USER (default deploy), CERT_MANAGER_VERSION
# Requiere: kubectl, envsubst, curl
set -euo pipefail

: "${PROD_IP:?}" "${REGISTRY:?}" "${TAG:?}" "${LETSENCRYPT_EMAIL:?}" "${GHCR_USER:?}" "${GHCR_PULL_TOKEN:?}"
: "${CLOUD_SQL_INSTANCE_CONNECTION_NAME:?}" "${CLOUDSQL_PROXY_KEY:?}" "${DB_USER:?}" "${DB_PASSWORD:?}"
: "${JWT_SECRET:?}" "${GOOGLE_CLIENT_ID:?}" "${SMTP_USER:?}" "${SMTP_PASSWORD:?}"
: "${GCS_BUCKET_NAME:?}" "${GCS_PROJECT_ID:?}" "${GCS_CLIENT_EMAIL:?}" "${GCS_PRIVATE_KEY:?}"

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
K8S="$ROOT/deploy/k3s"
KEY="${SSH_KEY_FILE:-$HOME/.ssh/yousac_deploy_key}"
SSH_USER="${SSH_USER:-deploy}"
CERT_MANAGER_VERSION="${CERT_MANAGER_VERSION:-v1.16.2}"
HOST="yousac.${PROD_IP//./-}.nip.io"
NS=yousac

export HOST REGISTRY TAG CLOUD_SQL_INSTANCE_CONNECTION_NAME GCS_BUCKET_NAME GCS_PROJECT_ID LETSENCRYPT_EMAIL
# Lista explicita: envsubst NO debe tocar otros '$' (p. ej. $(CLOUD_SQL_INSTANCE_CONNECTION_NAME) de los args).
SUBST='${HOST} ${REGISTRY} ${TAG} ${CLOUD_SQL_INSTANCE_CONNECTION_NAME} ${GCS_BUCKET_NAME} ${GCS_PROJECT_ID} ${LETSENCRYPT_EMAIL}'

echo "==> PROD YoUSAC: https://$HOST ($PROD_IP) tag=$TAG"

# --- kubeconfig: se lee del servidor K3s y se apunta a la IP publica ---
KUBECONFIG_FILE="$(umask 077 && mktemp)"
KEY_FILE="$(umask 077 && mktemp)"
trap 'rm -f "$KUBECONFIG_FILE" "$KEY_FILE"' EXIT
ssh -i "$KEY" -o StrictHostKeyChecking=accept-new "$SSH_USER@$PROD_IP" 'sudo cat /etc/rancher/k3s/k3s.yaml' \
  | sed "s#https://127.0.0.1:6443#https://$PROD_IP:6443#" > "$KUBECONFIG_FILE"
export KUBECONFIG="$KUBECONFIG_FILE"

for i in $(seq 1 30); do kubectl get nodes >/dev/null 2>&1 && break; echo "esperando API de K3s..."; sleep 10; done
kubectl get nodes

# --- cert-manager: puede existir ya (lo instala tambien el pipeline de Academix) ---
if ! kubectl get ns cert-manager >/dev/null 2>&1; then
  kubectl apply -f "https://github.com/cert-manager/cert-manager/releases/download/${CERT_MANAGER_VERSION}/cert-manager.yaml"
fi
for d in cert-manager cert-manager-cainjector cert-manager-webhook; do
  kubectl -n cert-manager rollout status "deploy/$d" --timeout=300s
done
# El ClusterIssuer es compartido: solo se crea si no existe (no se pisa el de Academix).
if ! kubectl get clusterissuer letsencrypt-prod >/dev/null 2>&1; then
  for i in $(seq 1 12); do
    envsubst "$SUBST" < "$ROOT/deploy/cluster-issuer.yaml" | kubectl apply -f - && break
    echo "webhook de cert-manager aun no responde, reintentando..."; sleep 10
  done
fi

# --- namespace + secretos (desacoplados del codigo; vienen de GitHub Secrets) ---
kubectl apply -f "$K8S/00-namespace.yaml"

kubectl -n "$NS" create secret generic cloudsql-credentials \
  --from-literal=DB_USER="$DB_USER" --from-literal=DB_PASSWORD="$DB_PASSWORD" \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl -n "$NS" create secret generic identity-service-secrets \
  --from-literal=JWT_SECRET="$JWT_SECRET" \
  --from-literal=GOOGLE_CLIENT_ID="$GOOGLE_CLIENT_ID" \
  --from-literal=SMTP_USER="$SMTP_USER" --from-literal=SMTP_PASSWORD="$SMTP_PASSWORD" \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl -n "$NS" create secret generic gcs-credentials \
  --from-literal=GCS_CLIENT_EMAIL="$GCS_CLIENT_EMAIL" \
  --from-literal=GCS_PRIVATE_KEY="$GCS_PRIVATE_KEY" \
  --dry-run=client -o yaml | kubectl apply -f -

# Federacion (opcional): sin FEDERATION_API_KEY la API de federacion queda deshabilitada.
if [ -n "${FEDERATION_API_KEY:-}" ]; then
  kubectl -n "$NS" create secret generic federation-secrets \
    --from-literal=FEDERATION_API_KEY="$FEDERATION_API_KEY" \
    --dry-run=client -o yaml | kubectl apply -f -
fi

printf '%s' "$CLOUDSQL_PROXY_KEY" > "$KEY_FILE"
kubectl -n "$NS" create secret generic cloudsql-proxy-key \
  --from-file=credentials.json="$KEY_FILE" \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl -n "$NS" create secret docker-registry ghcr-pull-secret \
  --docker-server=ghcr.io --docker-username="$GHCR_USER" --docker-password="$GHCR_PULL_TOKEN" \
  --dry-run=client -o yaml | kubectl apply -f -

# --- manifiestos (orden numerico; el 00 ya se aplico) ---
for f in "$K8S"/0[1-9]-*.yaml "$K8S"/1[0-9]-*.yaml; do
  echo "aplicando $(basename "$f")"
  envsubst "$SUBST" < "$f" | kubectl apply -f -
done

for d in redis identity-service playback-service analytics-service catalog-service api-gateway frontend; do
  kubectl -n "$NS" rollout status "deploy/$d" --timeout=420s
done

# --- certificado HTTPS y prueba de humo a traves del Ingress ---
echo "==> Esperando certificado TLS (Let's Encrypt) para $HOST"
for i in $(seq 1 30); do kubectl -n "$NS" get certificate yousac-tls >/dev/null 2>&1 && break; sleep 5; done
kubectl -n "$NS" wait --for=condition=Ready certificate/yousac-tls --timeout=600s

echo "==> Prueba de humo: https://$HOST/"
curl -fsS --retry 12 --retry-delay 10 --retry-all-errors -o /dev/null "https://$HOST/"
kubectl -n "$NS" get pods,svc,ingress
echo "PROD YoUSAC listo: https://$HOST"
