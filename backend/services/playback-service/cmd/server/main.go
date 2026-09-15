package main

import (
	"log"
	"net"

	"google.golang.org/grpc"

	"github.com/academica-vod/playback-service/internal/config"
	"github.com/academica-vod/playback-service/internal/db"
	grpcserver "github.com/academica-vod/playback-service/internal/grpc"
	"github.com/academica-vod/playback-service/internal/pb"
	"github.com/academica-vod/playback-service/internal/repository"
	"github.com/academica-vod/playback-service/internal/service"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("[playback-service] error de configuracion: %v", err)
	}

	pool, err := db.NewMySQLPool(cfg)
	if err != nil {
		log.Fatalf("[playback-service] error conectando a MySQL: %v", err)
	}
	defer pool.Close()
	log.Println("[playback-service] Pool de MySQL inicializado")

	// Composicion de dependencias (inyeccion manual, igual patron que
	// identity-service/src/server.ts): repositorios -> servicio -> grpc.
	eventoRepo := repository.NewMySQLEventoRepository(pool)
	checkpointRepo := repository.NewMySQLCheckpointRepository(pool)
	historialRepo := repository.NewMySQLHistorialRepository(pool)
	apunteRepo := repository.NewMySQLApunteRepository(pool)
	foroRepo := repository.NewMySQLForoRepository(pool)
	playlistRepo := repository.NewMySQLPlaylistRepository(pool)

	playbackService := service.NewPlaybackService(eventoRepo, checkpointRepo, historialRepo)
	apunteService := service.NewApunteService(apunteRepo)
	foroService := service.NewForoService(foroRepo)
	playlistService := service.NewPlaylistService(playlistRepo)
	server := grpcserver.NewServer(playbackService, apunteService, foroService).
		WithPlaylistService(playlistService)

	listener, err := net.Listen("tcp", ":"+cfg.GRPCPort)
	if err != nil {
		log.Fatalf("[playback-service] error escuchando en el puerto %s: %v", cfg.GRPCPort, err)
	}

	grpcServer := grpc.NewServer()
	pb.RegisterPlaybackServiceServer(grpcServer, server)

	log.Printf("[playback-service] Servidor gRPC escuchando en 0.0.0.0:%s\n", cfg.GRPCPort)
	if err := grpcServer.Serve(listener); err != nil {
		log.Fatalf("[playback-service] error sirviendo gRPC: %v", err)
	}
}
