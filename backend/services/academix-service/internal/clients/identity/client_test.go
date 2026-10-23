package identity

import (
	"context"
	"errors"
	"net"
	"testing"
	"time"

	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/credentials/insecure"
	"google.golang.org/grpc/metadata"
	"google.golang.org/grpc/status"
	"google.golang.org/grpc/test/bufconn"

	"github.com/academica-vod/academix-service/internal/correlation"
	"github.com/academica-vod/academix-service/internal/domain"
	"github.com/academica-vod/academix-service/internal/pb/identitypb"
)

type fakeIdentity struct {
	identitypb.UnimplementedIdentityServiceServer
	resp     *identitypb.PerfilResponse
	err      error
	espera   time.Duration
	corrID   string
	pedidoID int64
}

func (f *fakeIdentity) GetPerfil(ctx context.Context, req *identitypb.GetPerfilRequest) (*identitypb.PerfilResponse, error) {
	f.pedidoID = req.GetUsuarioId()
	if md, ok := metadata.FromIncomingContext(ctx); ok && len(md.Get(correlation.MetadataKey)) > 0 {
		f.corrID = md.Get(correlation.MetadataKey)[0]
	}
	if f.espera > 0 {
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-time.After(f.espera):
		}
	}
	return f.resp, f.err
}

func iniciar(t *testing.T, f *fakeIdentity, timeout time.Duration) *Client {
	t.Helper()
	lis := bufconn.Listen(1024 * 1024)
	gs := grpc.NewServer()
	identitypb.RegisterIdentityServiceServer(gs, f)
	go func() { _ = gs.Serve(lis) }()
	t.Cleanup(gs.Stop)

	conn, err := grpc.NewClient("passthrough:///bufnet",
		grpc.WithContextDialer(func(ctx context.Context, _ string) (net.Conn, error) { return lis.DialContext(ctx) }),
		grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = conn.Close() })
	return NewWithConn(conn, timeout)
}

func TestObtenerPerfil_Mapea(t *testing.T) {
	f := &fakeIdentity{resp: &identitypb.PerfilResponse{
		Found: true, UsuarioId: 42, CorreoInstitucional: "x@ingenieria.usac.edu.gt",
		Nombre: "Ana", Apellido: "Lopez", Carnet: "202100106",
	}}
	c := iniciar(t, f, time.Second)

	got, err := c.ObtenerPerfil(correlation.With(context.Background(), "corr-9"), 42)
	if err != nil {
		t.Fatal(err)
	}
	want := domain.Perfil{UsuarioID: 42, Carnet: "202100106", Correo: "x@ingenieria.usac.edu.gt", NombreCompleto: "Ana Lopez"}
	if got != want {
		t.Fatalf("got %+v want %+v", got, want)
	}
	if f.pedidoID != 42 || f.corrID != "corr-9" {
		t.Fatalf("usuario_id=%d correlation=%q", f.pedidoID, f.corrID)
	}
}

func TestObtenerPerfil_Errores(t *testing.T) {
	casos := []struct {
		nombre string
		f      *fakeIdentity
		want   error
	}{
		{"no encontrado", &fakeIdentity{resp: &identitypb.PerfilResponse{Found: false}}, domain.ErrNotFound},
		{"identity caido", &fakeIdentity{err: status.Error(codes.Unavailable, "down")}, domain.ErrUnavailable},
		{"timeout", &fakeIdentity{resp: &identitypb.PerfilResponse{Found: true}, espera: time.Second}, domain.ErrUnavailable},
		{"not found grpc", &fakeIdentity{err: status.Error(codes.NotFound, "x")}, domain.ErrNotFound},
	}
	for _, tc := range casos {
		t.Run(tc.nombre, func(t *testing.T) {
			c := iniciar(t, tc.f, 50*time.Millisecond)
			_, err := c.ObtenerPerfil(context.Background(), 1)
			if !errors.Is(err, tc.want) {
				t.Fatalf("esperado %v, obtenido %v", tc.want, err)
			}
		})
	}
}
