package grpcserver

import (
	"bytes"
	"context"
	"crypto/rand"
	"errors"
	"io"
	"log/slog"
	"net"
	"testing"
	"time"

	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/credentials/insecure"
	healthpb "google.golang.org/grpc/health/grpc_health_v1"
	"google.golang.org/grpc/metadata"
	"google.golang.org/grpc/status"
	"google.golang.org/grpc/test/bufconn"
	"google.golang.org/protobuf/proto"

	"github.com/academica-vod/academix-service/internal/cache"
	"github.com/academica-vod/academix-service/internal/domain"
	"github.com/academica-vod/academix-service/internal/pb"
	"github.com/academica-vod/academix-service/internal/service"
	"github.com/academica-vod/academix-service/internal/service/fakes"
)

const bufSize = 1024 * 1024

type entorno struct {
	cliente  pb.IntegracionAcademixServiceClient
	conn     *grpc.ClientConn
	academix *fakes.Academix
}

// iniciar levanta el mismo *grpc.Server que main.go, con el servicio real
// y fakes en los bordes (Academix, identity y cache en memoria).
func iniciar(t *testing.T) *entorno {
	t.Helper()
	ax := &fakes.Academix{}
	perfiles := &fakes.Perfiles{Datos: map[int64]domain.Perfil{
		7: {UsuarioID: 7, Carnet: "202100106", Correo: "a@ingenieria.usac.edu.gt", NombreCompleto: "Ana Lopez"},
		8: {UsuarioID: 8, Correo: "b@ingenieria.usac.edu.gt", NombreCompleto: "Beto Perez"},
	}}
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	svc := service.New(service.Deps{
		Talleres: ax, Reservas: ax, Certificados: ax, Perfiles: perfiles,
		Cache: cache.NewMemory(), Logger: logger,
	})

	lis := bufconn.Listen(bufSize)
	gs := NewGRPCServer(NewServer(logger, svc))
	go func() { _ = gs.Serve(lis) }()
	t.Cleanup(gs.Stop)

	conn, err := grpc.NewClient("passthrough:///bufnet",
		grpc.WithContextDialer(func(ctx context.Context, _ string) (net.Conn, error) {
			return lis.DialContext(ctx)
		}),
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		t.Fatalf("no se pudo crear el cliente: %v", err)
	}
	t.Cleanup(func() { _ = conn.Close() })
	return &entorno{cliente: pb.NewIntegracionAcademixServiceClient(conn), conn: conn, academix: ax}
}

func ctxRPC(t *testing.T) context.Context {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	t.Cleanup(cancel)
	return ctx
}

func codigo(err error) codes.Code { return status.Code(err) }

func TestSolicitarReserva_SinCarnetEsFailedPrecondition(t *testing.T) {
	e := iniciar(t)
	_, err := e.cliente.SolicitarReserva(ctxRPC(t), &pb.SolicitarReservaRequest{UsuarioId: 8, EventoId: "e-1", IdempotencyKey: "k"})
	if codigo(err) != codes.FailedPrecondition {
		t.Fatalf("esperado FAILED_PRECONDITION, obtenido %v", err)
	}
	if e.academix.Total() != 0 {
		t.Fatal("sin carne no debe llamarse a Academix")
	}
}

func TestSolicitarReserva_OKYCorrelacion(t *testing.T) {
	e := iniciar(t)
	e.academix.Solicitud = domain.SolicitudReserva{TrackingID: "trk-1", Estado: "pendiente"}
	ctx := metadata.AppendToOutgoingContext(ctxRPC(t), "x-correlation-id", "corr-abc")

	resp, err := e.cliente.SolicitarReserva(ctx, &pb.SolicitarReservaRequest{UsuarioId: 7, EventoId: "e-1", IdempotencyKey: "k-1"})
	if err != nil {
		t.Fatal(err)
	}
	if resp.GetTrackingId() != "trk-1" || resp.GetEstado() != "pendiente" {
		t.Fatalf("respuesta %v", resp)
	}
	if e.academix.UltimaCorr != "corr-abc" {
		t.Fatalf("x-correlation-id no llego al cliente de Academix: %q", e.academix.UltimaCorr)
	}
}

func TestMapeoDeErrores(t *testing.T) {
	casos := []struct {
		nombre string
		err    error
		llamar func(*entorno, context.Context) error
		want   codes.Code
	}{
		{"duplicada", domain.ErrAlreadyExists, func(e *entorno, ctx context.Context) error {
			_, err := e.cliente.SolicitarReserva(ctx, &pb.SolicitarReservaRequest{UsuarioId: 7, EventoId: "e-1", IdempotencyKey: "k"})
			return err
		}, codes.AlreadyExists},
		{"ajena", domain.ErrNotFound, func(e *entorno, ctx context.Context) error {
			_, err := e.cliente.ObtenerReserva(ctx, &pb.ObtenerReservaRequest{UsuarioId: 7, TrackingId: "trk-1"})
			return err
		}, codes.NotFound},
		{"academix caido", &domain.UnavailableError{RetryAfter: 5 * time.Second}, func(e *entorno, ctx context.Context) error {
			_, err := e.cliente.ListarMisReservas(ctx, &pb.UsuarioRequest{UsuarioId: 7})
			return err
		}, codes.Unavailable},
		{"secreto mal configurado", domain.ErrUpstreamAuth, func(e *entorno, ctx context.Context) error {
			_, err := e.cliente.ListarCertificados(ctx, &pb.UsuarioRequest{UsuarioId: 7})
			return err
		}, codes.Internal},
		{"cancelado por el cliente", context.Canceled, func(e *entorno, ctx context.Context) error {
			_, err := e.cliente.ListarCertificados(ctx, &pb.UsuarioRequest{UsuarioId: 7})
			return err
		}, codes.Canceled},
		{"deadline", context.DeadlineExceeded, func(e *entorno, ctx context.Context) error {
			_, err := e.cliente.ListarCertificados(ctx, &pb.UsuarioRequest{UsuarioId: 7})
			return err
		}, codes.DeadlineExceeded},
		{"error desconocido", errors.New("boom"), func(e *entorno, ctx context.Context) error {
			_, err := e.cliente.ListarCertificados(ctx, &pb.UsuarioRequest{UsuarioId: 7})
			return err
		}, codes.Internal},
		{"entrada invalida", nil, func(e *entorno, ctx context.Context) error {
			_, err := e.cliente.SolicitarReserva(ctx, &pb.SolicitarReservaRequest{UsuarioId: 7, EventoId: "../x"})
			return err
		}, codes.InvalidArgument},
		{"curso invalido", nil, func(e *entorno, ctx context.Context) error {
			_, err := e.cliente.ListarTalleresPorCurso(ctx, &pb.ListarTalleresRequest{CursoCodigo: ""})
			return err
		}, codes.InvalidArgument},
	}
	for _, tc := range casos {
		t.Run(tc.nombre, func(t *testing.T) {
			e := iniciar(t)
			e.academix.Err = tc.err
			if got := codigo(tc.llamar(e, ctxRPC(t))); got != tc.want {
				t.Fatalf("esperado %v, obtenido %v", tc.want, got)
			}
		})
	}
}

func TestUnavailable_PropagaRetryAfter(t *testing.T) {
	e := iniciar(t)
	e.academix.Err = &domain.UnavailableError{RetryAfter: 5 * time.Second}
	var trailer metadata.MD
	_, err := e.cliente.SolicitarReserva(ctxRPC(t), &pb.SolicitarReservaRequest{UsuarioId: 7, EventoId: "e-1", IdempotencyKey: "k"}, grpc.Trailer(&trailer))
	if codigo(err) != codes.Unavailable {
		t.Fatalf("esperado UNAVAILABLE, obtenido %v", err)
	}
	if got := trailer.Get("retry-after"); len(got) != 1 || got[0] != "5" {
		t.Fatalf("trailer retry-after esperado 5, obtenido %v", got)
	}
}

func TestListarTalleres_MapeaAProto(t *testing.T) {
	e := iniciar(t)
	e.academix.Talleres = []domain.Taller{{
		EventoID: "e-1", Titulo: "Docker", Categoria: "Taller", Curso: "AED", PonenteNombre: "Ing. P",
		PonenteTitulo: "MSc", Fecha: "2026-11-01", Hora: "10:00", Duracion: "2 h", CuposTotales: 30,
		CuposDisponibles: 12, Ubicacion: "T3", Creditos: 2, Etiquetas: []string{"devops"},
	}}
	resp, err := e.cliente.ListarTalleresPorCurso(ctxRPC(t), &pb.ListarTalleresRequest{CursoCodigo: "AED"})
	if err != nil {
		t.Fatal(err)
	}
	want := &pb.ListarTalleresResponse{Items: []*pb.Taller{{
		EventoId: "e-1", Titulo: "Docker", Categoria: "Taller", PonenteNombre: "Ing. P",
		PonenteTitulo: "MSc", Fecha: "2026-11-01", Hora: "10:00", Duracion: "2 h", CuposTotales: 30,
		CuposDisponibles: 12, Ubicacion: "T3", Creditos: 2, Etiquetas: []string{"devops"},
	}}}
	if !proto.Equal(resp, want) {
		t.Fatalf("got %v\nwant %v", resp, want)
	}
}

func TestListarTalleres_AcademixCaidoDevuelveStale(t *testing.T) {
	e := iniciar(t)
	e.academix.ErrTalleres = domain.ErrUnavailable
	resp, err := e.cliente.ListarTalleresPorCurso(ctxRPC(t), &pb.ListarTalleresRequest{CursoCodigo: "AED"})
	if err != nil || !resp.GetStale() || len(resp.GetItems()) != 0 {
		t.Fatalf("esperada lista vacia con stale=true, obtenido %v err %v", resp, err)
	}
}

func TestReservas_MapeaAProto(t *testing.T) {
	e := iniciar(t)
	completa := domain.Reserva{
		TrackingID: "trk-1", EventoID: "e-1", Estado: "confirmada", TicketID: "t-1",
		CodigoValidacion: "ABC", MotivoRechazo: "", FechaCreacion: "f1", FechaProcesado: "f2",
	}
	e.academix.Reserva = domain.Reserva{TrackingID: "trk-2", Estado: "pendiente"}
	e.academix.Reservas = []domain.Reserva{completa}

	r, err := e.cliente.ObtenerReserva(ctxRPC(t), &pb.ObtenerReservaRequest{UsuarioId: 7, TrackingId: "trk-2"})
	if err != nil || !proto.Equal(r, &pb.Reserva{TrackingId: "trk-2", Estado: "pendiente"}) {
		t.Fatalf("pendiente: %v err %v", r, err)
	}
	lista, err := e.cliente.ListarMisReservas(ctxRPC(t), &pb.UsuarioRequest{UsuarioId: 7})
	want := &pb.Reserva{
		TrackingId: "trk-1", EventoId: "e-1", Estado: "confirmada", TicketId: "t-1",
		CodigoValidacion: "ABC", FechaCreacion: "f1", FechaProcesado: "f2",
	}
	if err != nil || len(lista.GetItems()) != 1 || !proto.Equal(lista.GetItems()[0], want) {
		t.Fatalf("lista: %v err %v", lista, err)
	}
}

func TestCertificados_MapeaAProto(t *testing.T) {
	e := iniciar(t)
	e.academix.Certs = []domain.Certificado{{
		CertificadoID: "c-1", DiplomaID: "D-1", EventoTitulo: "Docker", Curso: "AED",
		FechaEmision: "f1", FechaExpiracion: "f2", Creditos: 2, Estado: "valido",
		CodigoAutenticidad: "H", URLVerificacion: "https://v/H",
	}}
	resp, err := e.cliente.ListarCertificados(ctxRPC(t), &pb.UsuarioRequest{UsuarioId: 7})
	want := &pb.Certificado{
		CertificadoId: "c-1", DiplomaId: "D-1", EventoTitulo: "Docker", Curso: "AED",
		FechaEmision: "f1", FechaExpiracion: "f2", Creditos: 2, Estado: "valido",
		CodigoAutenticidad: "H", UrlVerificacion: "https://v/H",
	}
	if err != nil || len(resp.GetItems()) != 1 || !proto.Equal(resp.GetItems()[0], want) {
		t.Fatalf("got %v err %v", resp, err)
	}
}

func TestDescargarCertificado_StreamCompletoYEnOrden(t *testing.T) {
	e := iniciar(t)
	pdf := make([]byte, 3*chunkSize+7)
	_, _ = rand.Read(pdf)
	e.academix.PDF = pdf
	e.academix.ContentType = "application/pdf"

	stream, err := e.cliente.DescargarCertificado(ctxRPC(t), &pb.DescargarCertificadoRequest{UsuarioId: 7, CertificadoId: "c-1"})
	if err != nil {
		t.Fatal(err)
	}
	var got bytes.Buffer
	fragmentos := 0
	for {
		f, err := stream.Recv()
		if err == io.EOF {
			break
		}
		if err != nil {
			t.Fatalf("Recv: %v", err)
		}
		fragmentos++
		if f.GetContentType() != "application/pdf" {
			t.Fatalf("fragmento %d sin content_type", fragmentos)
		}
		if len(f.GetDatos()) > chunkSize {
			t.Fatalf("fragmento de %d bytes supera %d", len(f.GetDatos()), chunkSize)
		}
		got.Write(f.GetDatos())
	}
	if fragmentos != 4 || !bytes.Equal(got.Bytes(), pdf) {
		t.Fatalf("fragmentos=%d, bytes iguales=%v", fragmentos, bytes.Equal(got.Bytes(), pdf))
	}
}

// Un corte a mitad del PDF entrega los fragmentos ya enviados y cierra con
// UNAVAILABLE (R3-pdf-interrupted-untested).
func TestDescargarCertificado_CorteAMitad(t *testing.T) {
	e := iniciar(t)
	e.academix.PDF = make([]byte, chunkSize+100)
	e.academix.PDFErr = errors.New("conexion reiniciada")
	e.academix.ContentType = "application/pdf"

	stream, err := e.cliente.DescargarCertificado(ctxRPC(t), &pb.DescargarCertificadoRequest{UsuarioId: 7, CertificadoId: "c-1"})
	if err != nil {
		t.Fatal(err)
	}
	recibidos, fragmentos := 0, 0
	for {
		f, err := stream.Recv()
		if err != nil {
			if codigo(err) != codes.Unavailable {
				t.Fatalf("esperado UNAVAILABLE terminal, obtenido %v", err)
			}
			break
		}
		fragmentos++
		recibidos += len(f.GetDatos())
	}
	if fragmentos == 0 || recibidos != chunkSize+100 {
		t.Fatalf("fragmentos=%d bytes=%d, esperados los %d previos al corte", fragmentos, recibidos, chunkSize+100)
	}
}

func TestDescargarCertificado_Ajeno(t *testing.T) {
	e := iniciar(t)
	e.academix.Err = domain.ErrNotFound
	stream, err := e.cliente.DescargarCertificado(ctxRPC(t), &pb.DescargarCertificadoRequest{UsuarioId: 7, CertificadoId: "c-9"})
	if err == nil {
		_, err = stream.Recv()
	}
	if codigo(err) != codes.NotFound {
		t.Fatalf("esperado NOT_FOUND, obtenido %v", err)
	}
}

func TestHealthCheckServing(t *testing.T) {
	health := healthpb.NewHealthClient(iniciar(t).conn)
	for _, servicio := range []string{"", ServiceName} {
		resp, err := health.Check(ctxRPC(t), &healthpb.HealthCheckRequest{Service: servicio})
		if err != nil {
			t.Fatalf("health check de %q fallo: %v", servicio, err)
		}
		if resp.GetStatus() != healthpb.HealthCheckResponse_SERVING {
			t.Errorf("servicio %q: esperado SERVING, obtenido %v", servicio, resp.GetStatus())
		}
	}
}
