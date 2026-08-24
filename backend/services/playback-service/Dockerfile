# NOTA: este Dockerfile se construye con contexto en la RAIZ del repositorio
# (ver docker-compose.local.yml: build.context: . ) para poder copiar
# la carpeta /proto compartida entre microservicios.

FROM golang:1.24-alpine AS build

RUN apk add --no-cache protobuf git make

# Plugins de protoc para Go (generan internal/pb/*.go a partir del .proto)
# Versiones FIJAS (no @latest): asi el build es reproducible y no
# empieza a exigir una version de Go mas nueva en cada rebuild futuro.
RUN go install google.golang.org/protobuf/cmd/protoc-gen-go@v1.34.2 && \
    go install google.golang.org/grpc/cmd/protoc-gen-go-grpc@v1.4.0
ENV PATH="/root/go/bin:${PATH}"

WORKDIR /app/services/playback-service
COPY backend/services/playback-service/go.mod ./
COPY backend/proto /app/proto
COPY backend/services/playback-service/ ./

RUN go mod tidy
RUN make proto
RUN CGO_ENABLED=0 GOOS=linux go build -o /playback-service ./cmd/server

FROM alpine:3.20
RUN apk add --no-cache ca-certificates
COPY --from=build /playback-service /playback-service

EXPOSE 50052
CMD ["/playback-service"]
