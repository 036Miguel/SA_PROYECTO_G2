# NOTA: se construye con contexto en la RAIZ del repositorio (ver
# docker-compose.dev.yml y el workflow de CI/CD).

FROM node:20-alpine AS build
WORKDIR /app
COPY backend/services/federation-service/package*.json ./
RUN npm install
COPY backend/services/federation-service/ ./
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY backend/services/federation-service/package*.json ./
RUN npm install --omit=dev
COPY --from=build /app/dist ./dist

EXPOSE 8090
CMD ["node", "dist/server.js"]
