package grpcserver

import (
	"context"
	"io"
	"log/slog"
	"net"
	"testing"
	"time"

	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/credentials/insecure"
	healthpb "google.golang.org/grpc/health/grpc_health_v1"
	"google.golang.org/grpc/status"
	"google.golang.org/grpc/test/bufconn"

	"github.com/academica-vod/academix-service/internal/pb"
)

const bufSize = 1024 * 1024

// iniciarServidor levanta el mismo *grpc.Server que usa main.go sobre un
// listener en memoria y devuelve una conexion de cliente lista.
func iniciarServidor(t *testing.T) *grpc.ClientConn {
	t.Helper()
	lis := bufconn.Listen(bufSize)
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	gs := NewGRPCServer(NewServer(logger))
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
	return conn
}

func TestRPCsReturnUnimplemented(t *testing.T) {
	cliente := pb.NewIntegracionAcademixServiceClient(iniciarServidor(t))

	casos := []struct {
		nombre string
		llamar func(context.Context) error
	}{
		{"ListarTalleresPorCurso", func(ctx context.Context) error {
			_, err := cliente.ListarTalleresPorCurso(ctx, &pb.ListarTalleresRequest{CursoCodigo: "AED"})
			return err
		}},
		{"SolicitarReserva", func(ctx context.Context) error {
			_, err := cliente.SolicitarReserva(ctx, &pb.SolicitarReservaRequest{UsuarioId: 1, EventoId: "e1"})
			return err
		}},
		{"ObtenerReserva", func(ctx context.Context) error {
			_, err := cliente.ObtenerReserva(ctx, &pb.ObtenerReservaRequest{UsuarioId: 1, TrackingId: "t1"})
			return err
		}},
		{"ListarMisReservas", func(ctx context.Context) error {
			_, err := cliente.ListarMisReservas(ctx, &pb.UsuarioRequest{UsuarioId: 1})
			return err
		}},
		{"ListarCertificados", func(ctx context.Context) error {
			_, err := cliente.ListarCertificados(ctx, &pb.UsuarioRequest{UsuarioId: 1})
			return err
		}},
		{"DescargarCertificado", func(ctx context.Context) error {
			stream, err := cliente.DescargarCertificado(ctx, &pb.DescargarCertificadoRequest{UsuarioId: 1, CertificadoId: "c1"})
			if err != nil {
				return err
			}
			// En server streaming el error del servidor llega en el primer Recv.
			_, err = stream.Recv()
			return err
		}},
	}

	for _, c := range casos {
		t.Run(c.nombre, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			err := c.llamar(ctx)
			if got := status.Code(err); got != codes.Unimplemented {
				t.Fatalf("esperado codes.Unimplemented, obtenido %v (%v)", got, err)
			}
		})
	}
}

func TestHealthServing(t *testing.T) {
	health := healthpb.NewHealthClient(iniciarServidor(t))

	for _, servicio := range []string{"", ServiceName} {
		t.Run("servicio="+servicio, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			resp, err := health.Check(ctx, &healthpb.HealthCheckRequest{Service: servicio})
			if err != nil {
				t.Fatalf("health check fallo: %v", err)
			}
			if resp.GetStatus() != healthpb.HealthCheckResponse_SERVING {
				t.Fatalf("esperado SERVING, obtenido %v", resp.GetStatus())
			}
		})
	}
}
