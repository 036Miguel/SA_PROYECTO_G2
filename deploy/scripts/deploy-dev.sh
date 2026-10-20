#!/usr/bin/env bash
# Despliega YoUSAC (entorno DEV) en vm-development con Docker Compose.
# SOLO descarga imagenes del registry (pull + up -d); nunca construye en el servidor.
# Convive con Academix Pass (otro compose, otro directorio, puertos 80/443).
#
# Variables requeridas:
#   DEV_IP REGISTRY TAG GHCR_USER GHCR_TOKEN
#   CLOUD_SQL_INSTANCE_CONNECTION_NAME CLOUDSQL_PROXY_KEY DB_USER DB_PASSWORD
#   JWT_SECRET GOOGLE_CLIENT_ID SMTP_USER SMTP_PASSWORD
#   GCS_BUCKET_NAME GCS_PROJECT_ID GCS_CLIENT_EMAIL GCS_PRIVATE_KEY
# Opcional: SSH_KEY_FILE (default ~/.ssh/yousac_deploy_key), SSH_USER (default deploy),
#           FRONTEND_PORT (default 8081), SMTP_HOST, SMTP_PORT
set -euo pipefail

: "${DEV_IP:?}" "${REGISTRY:?}" "${TAG:?}" "${GHCR_USER:?}" "${GHCR_TOKEN:?}"
: "${CLOUD_SQL_INSTANCE_CONNECTION_NAME:?}" "${CLOUDSQL_PROXY_KEY:?}" "${DB_USER:?}" "${DB_PASSWORD:?}"
: "${JWT_SECRET:?}" "${GOOGLE_CLIENT_ID:?}" "${SMTP_USER:?}" "${SMTP_PASSWORD:?}"
: "${GCS_BUCKET_NAME:?}" "${GCS_PROJECT_ID:?}" "${GCS_CLIENT_EMAIL:?}" "${GCS_PRIVATE_KEY:?}"

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
KEY="${SSH_KEY_FILE:-$HOME/.ssh/yousac_deploy_key}"
SSH_USER="${SSH_USER:-deploy}"
FRONTEND_PORT="${FRONTEND_PORT:-8081}"
BASE_URL="http://$DEV_IP:$FRONTEND_PORT"
OPTS=(-i "$KEY" -o StrictHostKeyChecking=accept-new -o ConnectTimeout=20)
remote() { ssh "${OPTS[@]}" "$SSH_USER@$DEV_IP" "$@"; }

echo "==> DEV YoUSAC: $BASE_URL tag=$TAG"

# Valores entre comillas simples: compose no interpola '$' ni procesa '\n' dentro de ellas.
q() {
  case "$2" in *\'*) echo "error: $1 contiene una comilla simple; no soportado en .env" >&2; exit 1;; esac
  printf "%s='%s'\n" "$1" "$2"
}
# GCS_PRIVATE_KEY puede venir con saltos de linea reales; el codigo espera '\n' literal.
GCS_KEY_ONELINE="$(printf '%s' "$GCS_PRIVATE_KEY" | awk 'BEGIN{ORS="\\n"} {print}' | sed 's/\\n$//')"

ENV_FILE="$(umask 077 && mktemp)"
KEY_FILE="$(umask 077 && mktemp)"
trap 'rm -f "$ENV_FILE" "$KEY_FILE"' EXIT
{
  q REGISTRY "$REGISTRY"
  q IMAGE_TAG "$TAG"
  q FRONTEND_PORT "$FRONTEND_PORT"
  q FRONTEND_BASE_URL "$BASE_URL"
  q CLOUD_SQL_INSTANCE_CONNECTION_NAME "$CLOUD_SQL_INSTANCE_CONNECTION_NAME"
  q DB_USER "$DB_USER"
  q DB_PASSWORD "$DB_PASSWORD"
  q JWT_SECRET "$JWT_SECRET"
  q GOOGLE_CLIENT_ID "$GOOGLE_CLIENT_ID"
  q SMTP_HOST "${SMTP_HOST:-smtp.gmail.com}"
  q SMTP_PORT "${SMTP_PORT:-587}"
  q SMTP_USER "$SMTP_USER"
  q SMTP_PASSWORD "$SMTP_PASSWORD"
  q GCS_BUCKET_NAME "$GCS_BUCKET_NAME"
  q GCS_PROJECT_ID "$GCS_PROJECT_ID"
  q GCS_CLIENT_EMAIL "$GCS_CLIENT_EMAIL"
  q GCS_PRIVATE_KEY "$GCS_KEY_ONELINE"
  q COOKIE_SECURE "false"
  q FEDERATION_API_KEY "${FEDERATION_API_KEY:-}"
} > "$ENV_FILE"
printf '%s' "$CLOUDSQL_PROXY_KEY" > "$KEY_FILE"

remote 'sudo mkdir -p /opt/yousac && sudo chown "$USER":"$USER" /opt/yousac'
scp "${OPTS[@]}" "$ROOT/deploy/docker-compose.vm.yml" "$SSH_USER@$DEV_IP:/opt/yousac/docker-compose.yml"
scp "${OPTS[@]}" "$ENV_FILE" "$SSH_USER@$DEV_IP:/opt/yousac/.env"
scp "${OPTS[@]}" "$KEY_FILE" "$SSH_USER@$DEV_IP:/opt/yousac/cloudsql-proxy-key.json"
# El proxy corre como usuario no-root dentro del contenedor: la key debe ser legible.
remote 'chmod 600 /opt/yousac/.env && chmod 644 /opt/yousac/cloudsql-proxy-key.json'

printf '%s' "$GHCR_TOKEN" | remote "docker login ghcr.io -u '$GHCR_USER' --password-stdin"
remote 'cd /opt/yousac && docker compose pull && docker compose up -d --remove-orphans && docker image prune -f'

echo "==> Prueba de humo: $BASE_URL/"
curl -fsS --retry 24 --retry-delay 10 --retry-all-errors -o /dev/null "$BASE_URL/"
remote 'cd /opt/yousac && docker compose ps'
echo "DEV YoUSAC listo: $BASE_URL"
