package grpcserver

import (
	"context"
	"log/slog"

	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/health"
	healthpb "google.golang.org/grpc/health/grpc_health_v1"
	"google.golang.org/grpc/status"

	"github.com/academica-vod/academix-service/internal/pb"
)

// ServiceName es el nombre completo del servicio en el .proto; el health
// check lo reporta junto al servicio vacio ("") que consultan los probes.
const ServiceName = "academix.IntegracionAcademixService"

// Server traduce request/response del .proto. No tiene logica: en T09
// recibira por constructor el servicio de negocio (interfaces) y solo
// delegara en el. Por ahora todos los RPC responden Unimplemented.
type Server struct {
	pb.UnimplementedIntegracionAcademixServiceServer
	logger *slog.Logger
}

func NewServer(logger *slog.Logger) *Server {
	return &Server{logger: logger}
}

// NewGRPCServer arma el *grpc.Server con el servicio de Academix y el
// health service estandar en SERVING. main.go y las pruebas usan el mismo
// cableado.
func NewGRPCServer(srv pb.IntegracionAcademixServiceServer) *grpc.Server {
	gs := grpc.NewServer()
	pb.RegisterIntegracionAcademixServiceServer(gs, srv)

	hs := health.NewServer()
	hs.SetServingStatus("", healthpb.HealthCheckResponse_SERVING)
	hs.SetServingStatus(ServiceName, healthpb.HealthCheckResponse_SERVING)
	healthpb.RegisterHealthServer(gs, hs)
	return gs
}

func (s *Server) pendiente(rpc string) error {
	s.logger.Warn("RPC sin implementar", "rpc", rpc)
	return status.Errorf(codes.Unimplemented, "%s aun no esta implementado", rpc)
}

func (s *Server) ListarTalleresPorCurso(context.Context, *pb.ListarTalleresRequest) (*pb.ListarTalleresResponse, error) {
	return nil, s.pendiente("ListarTalleresPorCurso")
}

func (s *Server) SolicitarReserva(context.Context, *pb.SolicitarReservaRequest) (*pb.SolicitarReservaResponse, error) {
	return nil, s.pendiente("SolicitarReserva")
}

func (s *Server) ObtenerReserva(context.Context, *pb.ObtenerReservaRequest) (*pb.Reserva, error) {
	return nil, s.pendiente("ObtenerReserva")
}

func (s *Server) ListarMisReservas(context.Context, *pb.UsuarioRequest) (*pb.ListarReservasResponse, error) {
	return nil, s.pendiente("ListarMisReservas")
}

func (s *Server) ListarCertificados(context.Context, *pb.UsuarioRequest) (*pb.ListarCertificadosResponse, error) {
	return nil, s.pendiente("ListarCertificados")
}

func (s *Server) DescargarCertificado(*pb.DescargarCertificadoRequest, pb.IntegracionAcademixService_DescargarCertificadoServer) error {
	return s.pendiente("DescargarCertificado")
}
