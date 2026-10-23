package main

import (
	"log/slog"
	"net"
	"os"
	"os/signal"
	"syscall"

	"github.com/academica-vod/academix-service/internal/config"
	grpcserver "github.com/academica-vod/academix-service/internal/grpc"
	"github.com/academica-vod/academix-service/internal/logging"
)

func main() {
	cfg := config.Load()
	logger := logging.New(os.Stdout, cfg.ServiceEnv, slog.LevelInfo)
	slog.SetDefault(logger)

	// El esqueleto arranca aunque falten los datos de Academix: solo avisa.
	// T09 decide como degradar cuando la integracion no esta configurada.
	if err := cfg.Validate(); err != nil {
		logger.Warn("Configuracion de Academix incompleta", "error", err.Error())
	}

	// Composicion de dependencias (inyeccion manual por constructor, igual
	// que playback-service). T09 agrega clientes, cache y servicio aqui.
	server := grpcserver.NewServer(logger)
	grpcServer := grpcserver.NewGRPCServer(server)

	listener, err := net.Listen("tcp", ":"+cfg.GRPCPort)
	if err != nil {
		logger.Error("No se pudo escuchar en el puerto", "port", cfg.GRPCPort, "error", err.Error())
		os.Exit(1)
	}

	// Apagado ordenado: termina las llamadas en curso antes de salir.
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	go func() {
		sig := <-stop
		logger.Info("Senal recibida, deteniendo servidor gRPC", "signal", sig.String())
		grpcServer.GracefulStop()
	}()

	logger.Info("Servidor gRPC escuchando", "address", "0.0.0.0:"+cfg.GRPCPort)
	if err := grpcServer.Serve(listener); err != nil {
		logger.Error("Error sirviendo gRPC", "error", err.Error())
		os.Exit(1)
	}
	logger.Info("Servidor gRPC detenido")
}
