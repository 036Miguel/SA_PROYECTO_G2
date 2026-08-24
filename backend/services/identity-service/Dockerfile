# NOTA: este Dockerfile se construye con contexto en la RAIZ del repositorio
# (ver docker-compose.local.yml: build.context: . ), que ahora contiene
# las carpetas backend/ y frontend/ como hermanas.

FROM node:20-alpine AS build
WORKDIR /app
COPY backend/services/identity-service/package*.json ./
RUN npm install
COPY backend/services/identity-service/ ./
COPY backend/proto ./proto
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY backend/services/identity-service/package*.json ./
RUN npm install --omit=dev
COPY --from=build /app/dist ./services/identity-service/dist
COPY --from=build /app/proto ./proto

EXPOSE 50051
CMD ["node", "services/identity-service/dist/server.js"]
