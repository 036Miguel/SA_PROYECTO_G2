package main

import (
	"log/slog"
	"net"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/academica-vod/academix-service/internal/cache"
	"github.com/academica-vod/academix-service/internal/clients/academix"
	"github.com/academica-vod/academix-service/internal/clients/identity"
	"github.com/academica-vod/academix-service/internal/config"
	grpcserver "github.com/academica-vod/academix-service/internal/grpc"
	"github.com/academica-vod/academix-service/internal/logging"
	"github.com/academica-vod/academix-service/internal/service"
)

// redisTimeout acota cada operacion de cache: Redis lento no debe sumar
// latencia a las llamadas a Academix.
const redisTimeout = 300 * time.Millisecond

// academixProvider es lo que el cliente HTTP real y el deshabilitado
// implementan en comun.
type academixProvider interface {
	service.WorkshopProvider
	service.ReservationGateway
	service.CertificateProvider
}

func main() {
	cfg := config.Load()
	logger := logging.New(os.Stdout, cfg.ServiceEnv, slog.LevelInfo)
	slog.SetDefault(logger)

	// Composicion de dependencias (inyeccion manual por constructor).
	ax := nuevoAcademix(cfg, logger)

	perfiles, identityConn, err := identity.New(cfg.IdentityGRPCAddr)
	if err != nil {
		logger.Error("No se pudo crear el cliente de identity-service", "error", err.Error())
		os.Exit(1)
	}
	defer identityConn.Close()

	redis := cache.NewRedis(cfg.RedisAddr(), redisTimeout)
	defer redis.Close()

	svc := service.New(service.Deps{
		Talleres: ax, Reservas: ax, Certificados: ax,
		Perfiles: perfiles, Cache: redis, Logger: logger,
	})
	grpcServer := grpcserver.NewGRPCServer(grpcserver.NewServer(logger, svc))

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

// nuevoAcademix devuelve el cliente HTTP real o, si la configuracion esta
// incompleta, uno deshabilitado: el pod arranca y las RPC responden
// UNAVAILABLE en vez de tumbar el servicio.
func nuevoAcademix(cfg *config.Config, logger *slog.Logger) academixProvider {
	if err := cfg.Validate(); err != nil {
		logger.Error("Integracion con Academix deshabilitada: las RPC responderan UNAVAILABLE",
			"event.category", "integration", "error", err.Error())
		return academix.Deshabilitado{Motivo: "integracion no configurada"}
	}
	client, err := academix.New(academix.Options{
		BaseURL: cfg.AcademixBaseURL,
		Secret:  cfg.AcademixJWTSecret,
		Logger:  logger,
	})
	if err != nil {
		logger.Error("Integracion con Academix deshabilitada", "event.category", "integration", "error", err.Error())
		return academix.Deshabilitado{Motivo: "integracion no configurada"}
	}
	return client
}
