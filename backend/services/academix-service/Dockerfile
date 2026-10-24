# NOTA: este Dockerfile se construye con contexto en la RAIZ del repositorio
# (ver docker-compose.dev.yml: build.context: . ) para poder copiar
# la carpeta /proto compartida entre microservicios.

FROM golang:1.24-alpine AS build

RUN apk add --no-cache protobuf git make

# Plugins de protoc para Go (generan internal/pb/*.go a partir de
# academix.proto e identity.proto). Versiones FIJAS, igual que playback.
RUN go install google.golang.org/protobuf/cmd/protoc-gen-go@v1.34.2 && \
    go install google.golang.org/grpc/cmd/protoc-gen-go-grpc@v1.4.0
ENV PATH="/root/go/bin:${PATH}"

WORKDIR /app/services/academix-service
COPY backend/services/academix-service/go.mod ./
COPY backend/proto /app/proto
COPY backend/services/academix-service/ ./

RUN go mod tidy
RUN make proto
RUN CGO_ENABLED=0 GOOS=linux go build -o /academix-service ./cmd/server

FROM alpine:3.20
RUN apk add --no-cache ca-certificates
COPY --from=build /academix-service /academix-service

EXPOSE 50055
CMD ["/academix-service"]
