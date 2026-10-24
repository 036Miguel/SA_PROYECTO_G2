package grpcserver

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"strconv"

	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/health"
	healthpb "google.golang.org/grpc/health/grpc_health_v1"
	"google.golang.org/grpc/metadata"
	"google.golang.org/grpc/status"

	"github.com/academica-vod/academix-service/internal/correlation"
	"github.com/academica-vod/academix-service/internal/domain"
	"github.com/academica-vod/academix-service/internal/pb"
	"github.com/academica-vod/academix-service/internal/service"
)

// ServiceName es el nombre completo del servicio en el .proto; el health
// check lo reporta junto al servicio vacio ("") que consultan los probes.
const ServiceName = "academix.IntegracionAcademixService"

// chunkSize es el tamano de cada FragmentoArchivo del PDF.
const chunkSize = 32 * 1024

// UseCases es lo que los handlers necesitan del servicio de negocio.
type UseCases interface {
	ListarTalleresPorCurso(ctx context.Context, codigo string) (service.ResultadoTalleres, error)
	SolicitarReserva(ctx context.Context, usuarioID int64, eventoID, llave string) (domain.SolicitudReserva, error)
	ObtenerReserva(ctx context.Context, usuarioID int64, trackingID string) (domain.Reserva, error)
	ListarMisReservas(ctx context.Context, usuarioID int64) ([]domain.Reserva, error)
	ListarCertificados(ctx context.Context, usuarioID int64) ([]domain.Certificado, error)
	DescargarCertificado(ctx context.Context, usuarioID int64, certificadoID string) (*domain.Archivo, error)
}

// Server traduce request/response del .proto y los errores de dominio a
// codigos gRPC. No tiene logica de negocio.
type Server struct {
	pb.UnimplementedIntegracionAcademixServiceServer
	logger *slog.Logger
	uc     UseCases
}

func NewServer(logger *slog.Logger, uc UseCases) *Server {
	return &Server{logger: logger, uc: uc}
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

// conCorrelacion lee x-correlation-id de la metadata (D12) o genera uno.
func conCorrelacion(ctx context.Context) context.Context {
	var id string
	if md, ok := metadata.FromIncomingContext(ctx); ok {
		if v := md.Get(correlation.MetadataKey); len(v) > 0 {
			id = v[0]
		}
	}
	return correlation.With(ctx, correlation.Sanitize(id))
}

// aStatus traduce un error de dominio a status gRPC (el gateway lo pasa a HTTP).
func (s *Server) aStatus(ctx context.Context, rpc string, err error) error {
	var code codes.Code
	msg := err.Error()
	switch {
	case errors.Is(err, context.Canceled):
		code, msg = codes.Canceled, "solicitud cancelada"
	case errors.Is(err, context.DeadlineExceeded):
		code, msg = codes.DeadlineExceeded, "plazo vencido"
	case errors.Is(err, domain.ErrInvalidInput):
		code = codes.InvalidArgument
	case errors.Is(err, domain.ErrCarnetRequerido):
		code = codes.FailedPrecondition
	case errors.Is(err, domain.ErrAlreadyExists):
		code = codes.AlreadyExists
	case errors.Is(err, domain.ErrNotFound):
		code = codes.NotFound
	case errors.Is(err, domain.ErrUnavailable):
		code, msg = codes.Unavailable, domain.ErrUnavailable.Error()
		var ue *domain.UnavailableError
		if errors.As(err, &ue) && ue.RetryAfter > 0 {
			_ = grpc.SetTrailer(ctx, metadata.Pairs("retry-after", strconv.Itoa(int(ue.RetryAfter.Seconds()))))
		}
	default:
		// ErrUpstreamAuth (secreto mal configurado) o algo inesperado.
		code, msg = codes.Internal, "error interno de la integracion con Academix"
	}
	nivel := slog.LevelInfo
	if code == codes.Internal || code == codes.Unavailable {
		nivel = slog.LevelError
	}
	s.logger.LogAttrs(ctx, nivel, "RPC con error",
		correlation.Attr(ctx),
		slog.String("rpc", rpc),
		slog.String("grpc.code", code.String()),
		slog.String("error.message", err.Error()),
	)
	return status.Error(code, msg)
}

func (s *Server) ListarTalleresPorCurso(ctx context.Context, req *pb.ListarTalleresRequest) (*pb.ListarTalleresResponse, error) {
	ctx = conCorrelacion(ctx)
	res, err := s.uc.ListarTalleresPorCurso(ctx, req.GetCursoCodigo())
	if err != nil {
		return nil, s.aStatus(ctx, "ListarTalleresPorCurso", err)
	}
	out := &pb.ListarTalleresResponse{Stale: res.Stale, Items: make([]*pb.Taller, 0, len(res.Items))}
	for _, t := range res.Items {
		out.Items = append(out.Items, tallerAProto(t))
	}
	return out, nil
}

func (s *Server) SolicitarReserva(ctx context.Context, req *pb.SolicitarReservaRequest) (*pb.SolicitarReservaResponse, error) {
	ctx = conCorrelacion(ctx)
	res, err := s.uc.SolicitarReserva(ctx, int64(req.GetUsuarioId()), req.GetEventoId(), req.GetIdempotencyKey())
	if err != nil {
		return nil, s.aStatus(ctx, "SolicitarReserva", err)
	}
	return &pb.SolicitarReservaResponse{TrackingId: res.TrackingID, Estado: res.Estado}, nil
}

func (s *Server) ObtenerReserva(ctx context.Context, req *pb.ObtenerReservaRequest) (*pb.Reserva, error) {
	ctx = conCorrelacion(ctx)
	r, err := s.uc.ObtenerReserva(ctx, int64(req.GetUsuarioId()), req.GetTrackingId())
	if err != nil {
		return nil, s.aStatus(ctx, "ObtenerReserva", err)
	}
	return reservaAProto(r), nil
}

func (s *Server) ListarMisReservas(ctx context.Context, req *pb.UsuarioRequest) (*pb.ListarReservasResponse, error) {
	ctx = conCorrelacion(ctx)
	rs, err := s.uc.ListarMisReservas(ctx, int64(req.GetUsuarioId()))
	if err != nil {
		return nil, s.aStatus(ctx, "ListarMisReservas", err)
	}
	out := &pb.ListarReservasResponse{Items: make([]*pb.Reserva, 0, len(rs))}
	for _, r := range rs {
		out.Items = append(out.Items, reservaAProto(r))
	}
	return out, nil
}

func (s *Server) ListarCertificados(ctx context.Context, req *pb.UsuarioRequest) (*pb.ListarCertificadosResponse, error) {
	ctx = conCorrelacion(ctx)
	cs, err := s.uc.ListarCertificados(ctx, int64(req.GetUsuarioId()))
	if err != nil {
		return nil, s.aStatus(ctx, "ListarCertificados", err)
	}
	out := &pb.ListarCertificadosResponse{Items: make([]*pb.Certificado, 0, len(cs))}
	for _, c := range cs {
		out.Items = append(out.Items, certificadoAProto(c))
	}
	return out, nil
}

// DescargarCertificado reenvia el PDF en fragmentos de 32 KiB, en orden, sin
// guardarlo en YoUSAC (design.md 6.4).
func (s *Server) DescargarCertificado(req *pb.DescargarCertificadoRequest, stream pb.IntegracionAcademixService_DescargarCertificadoServer) error {
	ctx := conCorrelacion(stream.Context())
	archivo, err := s.uc.DescargarCertificado(ctx, int64(req.GetUsuarioId()), req.GetCertificadoId())
	if err != nil {
		return s.aStatus(ctx, "DescargarCertificado", err)
	}
	defer archivo.Contenido.Close()

	buf := make([]byte, chunkSize)
	for {
		n, rerr := io.ReadFull(archivo.Contenido, buf)
		if n > 0 {
			frag := &pb.FragmentoArchivo{Datos: append([]byte(nil), buf[:n]...), ContentType: archivo.ContentType}
			if err := stream.Send(frag); err != nil {
				return err
			}
		}
		if rerr == io.EOF || rerr == io.ErrUnexpectedEOF {
			return nil
		}
		if rerr != nil {
			return s.aStatus(ctx, "DescargarCertificado", &domain.UnavailableError{Motivo: "PDF interrumpido"})
		}
	}
}

func tallerAProto(t domain.Taller) *pb.Taller {
	return &pb.Taller{
		EventoId: t.EventoID, Titulo: t.Titulo, Categoria: t.Categoria,
		PonenteNombre: t.PonenteNombre, PonenteTitulo: t.PonenteTitulo,
		Fecha: t.Fecha, Hora: t.Hora, Duracion: t.Duracion,
		CuposTotales: t.CuposTotales, CuposDisponibles: t.CuposDisponibles,
		Ubicacion: t.Ubicacion, Creditos: t.Creditos, Etiquetas: t.Etiquetas,
	}
}

func reservaAProto(r domain.Reserva) *pb.Reserva {
	return &pb.Reserva{
		TrackingId: r.TrackingID, EventoId: r.EventoID, Estado: r.Estado, TicketId: r.TicketID,
		CodigoValidacion: r.CodigoValidacion, MotivoRechazo: r.MotivoRechazo,
		FechaCreacion: r.FechaCreacion, FechaProcesado: r.FechaProcesado,
	}
}

func certificadoAProto(c domain.Certificado) *pb.Certificado {
	return &pb.Certificado{
		CertificadoId: c.CertificadoID, DiplomaId: c.DiplomaID, EventoTitulo: c.EventoTitulo,
		Curso: c.Curso, FechaEmision: c.FechaEmision, FechaExpiracion: c.FechaExpiracion,
		Creditos: c.Creditos, Estado: c.Estado, CodigoAutenticidad: c.CodigoAutenticidad,
		UrlVerificacion: c.URLVerificacion,
	}
}
