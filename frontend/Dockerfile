# NOTA: este Dockerfile se construye con contexto en la RAIZ del
# repositorio (ver docker-compose.cloud.yml: build.context: .), igual
# que todos los Dockerfiles de backend/.
#
# Etapa 1: build de produccion con Vite. VITE_API_BASE_URL queda vacio
# a proposito — Caddy sirve el frontend y hace proxy de /api hacia
# api-gateway en el MISMO origen (mismo dominio/puerto), asi que las
# llamadas del frontend son rutas relativas ("/api/..."). Esto evita
# CORS por completo y simplifica cookies SameSite=Strict en produccion.
FROM node:20-alpine AS build
WORKDIR /app

ARG VITE_API_BASE_URL=""
ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_GOOGLE_CLIENT_ID=${VITE_GOOGLE_CLIENT_ID}

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# Etapa 2: servir con Caddy — estaticos + reverse proxy + HTTPS
# automatico (Let's Encrypt) si DOMAIN es un dominio real.
FROM caddy:2-alpine
COPY --from=build /app/dist /usr/share/caddy
COPY frontend/Caddyfile /etc/caddy/Caddyfile

EXPOSE 80 443
