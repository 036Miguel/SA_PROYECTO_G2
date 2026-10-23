PROTO_DIR := ../../proto
OUT_DIR := internal/pb
IDENTITY_PKG := github.com/academica-vod/academix-service/internal/pb/identitypb;identitypb

# academix.proto -> internal/pb (servidor propio).
# identity.proto -> internal/pb/identitypb (cliente de GetPerfil). identity.proto
# no declara go_package, por eso se mapea con M<archivo>=<paquete>.
.PHONY: proto
proto:
	protoc \
		--proto_path=$(PROTO_DIR) \
		--go_out=$(OUT_DIR) --go_opt=paths=source_relative \
		--go-grpc_out=$(OUT_DIR) --go-grpc_opt=paths=source_relative \
		$(PROTO_DIR)/academix.proto
	protoc \
		--proto_path=$(PROTO_DIR) \
		--go_out=$(OUT_DIR)/identitypb --go_opt=paths=source_relative \
		--go_opt="Midentity.proto=$(IDENTITY_PKG)" \
		--go-grpc_out=$(OUT_DIR)/identitypb --go-grpc_opt=paths=source_relative \
		--go-grpc_opt="Midentity.proto=$(IDENTITY_PKG)" \
		$(PROTO_DIR)/identity.proto

.PHONY: run
run:
	go run ./cmd/server

.PHONY: build
build:
	CGO_ENABLED=0 go build -o bin/academix-service ./cmd/server

.PHONY: tidy
tidy:
	go mod tidy

.PHONY: test
test:
	go test ./...
