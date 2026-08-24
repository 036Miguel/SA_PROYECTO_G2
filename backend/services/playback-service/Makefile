PROTO_DIR := ../../proto
OUT_DIR := internal/pb

.PHONY: proto
proto:
	protoc \
		--proto_path=$(PROTO_DIR) \
		--go_out=$(OUT_DIR) --go_opt=paths=source_relative \
		--go-grpc_out=$(OUT_DIR) --go-grpc_opt=paths=source_relative \
		$(PROTO_DIR)/playback.proto

.PHONY: run
run:
	go run ./cmd/server

.PHONY: build
build:
	CGO_ENABLED=0 go build -o bin/playback-service ./cmd/server

.PHONY: tidy
tidy:
	go mod tidy
