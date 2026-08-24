# NOTA: este Dockerfile se construye con contexto en la RAIZ del repositorio
# (ver docker-compose.local.yml: build.context: . ) para poder copiar
# la carpeta /proto compartida entre microservicios.

FROM node:20-alpine AS build
WORKDIR /app
COPY backend/api-gateway/package*.json ./
RUN npm install
COPY backend/api-gateway/ ./
COPY backend/proto ./proto
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY backend/api-gateway/package*.json ./
RUN npm install --omit=dev
COPY --from=build /app/dist ./api-gateway/dist
COPY --from=build /app/proto ./proto

EXPOSE 8080
CMD ["node", "api-gateway/dist/server.js"]
