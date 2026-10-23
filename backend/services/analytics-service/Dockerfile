# NOTA: este Dockerfile se construye con contexto en la RAIZ del repositorio
# (ver docker-compose.dev.yml: build.context: . ), que contiene las
# carpetas backend/ y frontend/ como hermanas.

FROM python:3.12-slim
WORKDIR /app/services/analytics-service

COPY backend/services/analytics-service/app/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/proto /app/proto
COPY backend/services/analytics-service/ ./

# Regenera los stubs de gRPC en cada build para mantenerlos siempre
# sincronizados con el .proto (el repo ya trae unos generados para
# poder correr `python -m app.main` en local sin instalar protoc aparte).
RUN python -m grpc_tools.protoc \
    --proto_path=/app/proto \
    --python_out=app/pb \
    --grpc_python_out=app/pb \
    --pyi_out=app/pb \
    /app/proto/analytics.proto /app/proto/playback.proto /app/proto/identity.proto

EXPOSE 50053
CMD ["python", "-m", "app.main"]
