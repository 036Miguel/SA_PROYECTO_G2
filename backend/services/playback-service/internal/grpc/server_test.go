package grpcserver

import (
	"context"
	"fmt"
	"net"
	"strings"
	"testing"
	"time"

	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
	"google.golang.org/grpc/test/bufconn"

	"github.com/academica-vod/playback-service/internal/domain"
	"github.com/academica-vod/playback-service/internal/pb"
	"github.com/academica-vod/playback-service/internal/repository"
	"github.com/academica-vod/playback-service/internal/service"
)

const bufSize = 1024 * 1024

type fakeApunteRepo struct {
	items  map[string]domain.Apunte
	nextID int64
}

func newFakeApunteRepo() *fakeApunteRepo {
	return &fakeApunteRepo{items: make(map[string]domain.Apunte)}
}

func claveApunte(usuarioID, claseID int64) string {
	return fmt.Sprintf("%d:%d", usuarioID, claseID)
}

func (f *fakeApunteRepo) Upsert(_ context.Context, ap domain.Apunte) (int64, error) {
	k := claveApunte(ap.UsuarioID, ap.ClaseID)
	now := time.Now().UTC()
	if existente, ok := f.items[k]; ok {
		existente.ContenidoMarkdown = ap.ContenidoMarkdown
		existente.FechaActualizacion = now
		f.items[k] = existente
		return existente.ApunteID, nil
	}
	f.nextID++
	ap.ApunteID = f.nextID
	ap.FechaCreacion = now
	ap.FechaActualizacion = now
	f.items[k] = ap
	return ap.ApunteID, nil
}

func (f *fakeApunteRepo) FindByUsuarioClase(_ context.Context, usuarioID, claseID int64) (*domain.Apunte, error) {
	k := claveApunte(usuarioID, claseID)
	if ap, ok := f.items[k]; ok {
		copia := ap
		return &copia, nil
	}
	return nil, repository.ErrApunteNotFound
}

func (f *fakeApunteRepo) ListByUsuario(_ context.Context, usuarioID int64, limite int32) ([]domain.ApunteResumen, error) {
	var out []domain.ApunteResumen
	for _, ap := range f.items {
		if ap.UsuarioID == usuarioID {
			extracto := ap.ContenidoMarkdown
			if len(extracto) > 200 {
				extracto = extracto[:200]
			}
			out = append(out, domain.ApunteResumen{
				ApunteID:           ap.ApunteID,
				ClaseID:            ap.ClaseID,
				Extracto:           extracto,
				FechaActualizacion: ap.FechaActualizacion,
			})
			if int32(len(out)) >= limite {
				break
			}
		}
	}
	return out, nil
}

func (f *fakeApunteRepo) DeleteByUsuarioClase(_ context.Context, usuarioID, claseID int64) error {
	k := claveApunte(usuarioID, claseID)
	if _, ok := f.items[k]; !ok {
		return repository.ErrApunteNotFound
	}
	delete(f.items, k)
	return nil
}

type fakeEventoRepo struct{}

func (f *fakeEventoRepo) Insert(_ context.Context, _ domain.EventoReproduccion) error { return nil }

type fakeCheckpointRepo struct{}

func (f *fakeCheckpointRepo) Upsert(_ context.Context, _ domain.Checkpoint) (int64, error) { return 1, nil }
func (f *fakeCheckpointRepo) FindByUsuarioClase(_ context.Context, _, _ int64) (*domain.Checkpoint, error) {
	return nil, repository.ErrCheckpointNotFound
}

type fakeHistorialRepo struct{}

func (f *fakeHistorialRepo) Upsert(_ context.Context, _, _, _ int64) error { return nil }
func (f *fakeHistorialRepo) FindRecienteByUsuario(_ context.Context, _ int64, _ int32) ([]domain.HistorialItem, error) {
	return nil, nil
}

// fakeForoRepo es un stub minimo para que el servidor gRPC compile en
// las pruebas de apuntes/checkpoints. Las pruebas del Foro traen su
// propio fake con estado (foro_service_test.go / server_foro_test.go).
type fakeForoRepo struct{}

func (f *fakeForoRepo) CrearDuda(_ context.Context, _ domain.Duda) (int64, error) { return 1, nil }
func (f *fakeForoRepo) ListarDudasPorClase(_ context.Context, _ int64) ([]domain.Duda, error) {
	return nil, nil
}
func (f *fakeForoRepo) ObtenerDuda(_ context.Context, _ int64) (*domain.Duda, error) {
	return nil, repository.ErrDudaNotFound
}
func (f *fakeForoRepo) CrearRespuesta(_ context.Context, _ domain.Respuesta) (int64, error) {
	return 1, nil
}
func (f *fakeForoRepo) ObtenerRespuesta(_ context.Context, _ int64) (*domain.Respuesta, error) {
	return nil, repository.ErrRespuestaNotFound
}
func (f *fakeForoRepo) MarcarRespuestaVerificada(_ context.Context, _, _ int64, _ bool) error {
	return repository.ErrRespuestaNotFound
}
func (f *fakeForoRepo) RecalcularResuelta(_ context.Context, _ int64) error { return nil }
func (f *fakeForoRepo) EliminarDuda(_ context.Context, _ int64) error {
	return repository.ErrDudaNotFound
}

func setupGRPCTestServer(t *testing.T) (pb.PlaybackServiceClient, *fakeApunteRepo, func()) {
	t.Helper()

	apunteRepo := newFakeApunteRepo()
	apunteSvc := service.NewApunteService(apunteRepo)
	playbackSvc := service.NewPlaybackService(&fakeEventoRepo{}, &fakeCheckpointRepo{}, &fakeHistorialRepo{})
	foroSvc := service.NewForoService(&fakeForoRepo{})

	srv := NewServer(playbackSvc, apunteSvc, foroSvc)

	lis := bufconn.Listen(bufSize)
	baseServer := grpc.NewServer()
	pb.RegisterPlaybackServiceServer(baseServer, srv)

	go func() {
		if err := baseServer.Serve(lis); err != nil && !strings.Contains(err.Error(), "closed") {
			t.Errorf("error en serve gRPC: %v", err)
		}
	}()

	dialer := func(context.Context, string) (net.Conn, error) {
		return lis.Dial()
	}

	conn, err := grpc.DialContext(
		context.Background(),
		"bufnet",
		grpc.WithContextDialer(dialer),
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		t.Fatalf("error conectando al cliente gRPC bufconn: %v", err)
	}

	client := pb.NewPlaybackServiceClient(conn)

	cleanup := func() {
		_ = conn.Close()
		baseServer.GracefulStop()
		_ = lis.Close()
	}

	return client, apunteRepo, cleanup
}

func TestGRPC_GuardarApunte_Exitoso(t *testing.T) {
	client, _, cleanup := setupGRPCTestServer(t)
	defer cleanup()

	ctx := context.Background()
	req := &pb.GuardarApunteRequest{
		UsuarioId:         10,
		ClaseId:           42,
		ContenidoMarkdown: "[01:30] Concepto clave de microservicios",
		DuracionSegundos:  300,
	}

	res, err := client.GuardarApunte(ctx, req)
	if err != nil {
		t.Fatalf("error inesperado en llamada gRPC: %v", err)
	}
	if !res.GetSuccess() {
		t.Errorf("se esperaba success=true, obtuve false: %s", res.GetMessage())
	}
	if res.GetApunteId() <= 0 {
		t.Errorf("se esperaba apunteId > 0, obtuve: %d", res.GetApunteId())
	}
	if res.GetMessage() != "Apunte guardado." {
		t.Errorf("mensaje inesperado: %q", res.GetMessage())
	}
}

func TestGRPC_GuardarApunte_RechazoMarcaFueraDeRango(t *testing.T) {
	client, _, cleanup := setupGRPCTestServer(t)
	defer cleanup()

	ctx := context.Background()
	req := &pb.GuardarApunteRequest{
		UsuarioId:         10,
		ClaseId:           42,
		ContenidoMarkdown: "[61:00] Marca fuera del video",
		DuracionSegundos:  1800,
	}

	res, err := client.GuardarApunte(ctx, req)
	if err != nil {
		t.Fatalf("la llamada gRPC no debe retornar error de transporte para validacion: %v", err)
	}
	if res.GetSuccess() {
		t.Errorf("se esperaba rechazo con success=false")
	}
	if !strings.Contains(res.GetMessage(), "supera la duracion") {
		t.Errorf("mensaje debe explicar que la marca supera la duracion: %q", res.GetMessage())
	}
}

func TestGRPC_GuardarApunte_RechazoContenidoVacio(t *testing.T) {
	client, _, cleanup := setupGRPCTestServer(t)
	defer cleanup()

	ctx := context.Background()
	req := &pb.GuardarApunteRequest{
		UsuarioId:         10,
		ClaseId:           42,
		ContenidoMarkdown: "   ",
		DuracionSegundos:  300,
	}

	res, err := client.GuardarApunte(ctx, req)
	if err != nil {
		t.Fatalf("error inesperado en transporte: %v", err)
	}
	if res.GetSuccess() {
		t.Errorf("se esperaba success=false para contenido vacio")
	}
}

func TestGRPC_ObtenerApunte_Exitoso(t *testing.T) {
	client, _, cleanup := setupGRPCTestServer(t)
	defer cleanup()

	ctx := context.Background()
	_, err := client.GuardarApunte(ctx, &pb.GuardarApunteRequest{
		UsuarioId:         15,
		ClaseId:           99,
		ContenidoMarkdown: "### Resumen de clase\n[05:20] Punto importante",
		DuracionSegundos:  600,
	})
	if err != nil {
		t.Fatalf("error guardando apunte: %v", err)
	}

	res, err := client.ObtenerApunte(ctx, &pb.ObtenerApunteRequest{
		UsuarioId: 15,
		ClaseId:   99,
	})
	if err != nil {
		t.Fatalf("error en ObtenerApunte: %v", err)
	}
	if !res.GetFound() {
		t.Fatalf("se esperaba found=true")
	}
	if res.GetContenidoMarkdown() != "### Resumen de clase\n[05:20] Punto importante" {
		t.Errorf("contenido no coincide: %q", res.GetContenidoMarkdown())
	}
	if res.GetFechaCreacion() == "" || res.GetFechaActualizacion() == "" {
		t.Errorf("las fechas ISO8601 no deben estar vacias")
	}
}

func TestGRPC_ObtenerApunte_NoEncontrado(t *testing.T) {
	client, _, cleanup := setupGRPCTestServer(t)
	defer cleanup()

	ctx := context.Background()
	res, err := client.ObtenerApunte(ctx, &pb.ObtenerApunteRequest{
		UsuarioId: 999,
		ClaseId:   999,
	})
	if err != nil {
		t.Fatalf("error inesperado en ObtenerApunte: %v", err)
	}
	if res.GetFound() {
		t.Errorf("se esperaba found=false para apunte inexistente")
	}
}

func TestGRPC_ObtenerApunte_AislamientoEstudiante(t *testing.T) {
	client, _, cleanup := setupGRPCTestServer(t)
	defer cleanup()

	ctx := context.Background()
	_, _ = client.GuardarApunte(ctx, &pb.GuardarApunteRequest{
		UsuarioId:         1,
		ClaseId:           50,
		ContenidoMarkdown: "Apunte privado de Estudiante 1",
		DuracionSegundos:  300,
	})

	res, err := client.ObtenerApunte(ctx, &pb.ObtenerApunteRequest{
		UsuarioId: 2,
		ClaseId:   50,
	})
	if err != nil {
		t.Fatalf("error inesperado: %v", err)
	}
	if res.GetFound() {
		t.Errorf("aislamiento vulnerado: estudiante 2 no debe ver el apunte de estudiante 1 (RF-060)")
	}
}

func TestGRPC_ListarMisApuntes(t *testing.T) {
	client, _, cleanup := setupGRPCTestServer(t)
	defer cleanup()

	ctx := context.Background()
	_, _ = client.GuardarApunte(ctx, &pb.GuardarApunteRequest{
		UsuarioId:         5,
		ClaseId:           101,
		ContenidoMarkdown: "Apunte clase 101",
		DuracionSegundos:  300,
	})
	_, _ = client.GuardarApunte(ctx, &pb.GuardarApunteRequest{
		UsuarioId:         5,
		ClaseId:           102,
		ContenidoMarkdown: "Apunte clase 102",
		DuracionSegundos:  300,
	})
	_, _ = client.GuardarApunte(ctx, &pb.GuardarApunteRequest{
		UsuarioId:         8,
		ClaseId:           103,
		ContenidoMarkdown: "Apunte de usuario 8",
		DuracionSegundos:  300,
	})

	res, err := client.ListarMisApuntes(ctx, &pb.ListarMisApuntesRequest{
		UsuarioId: 5,
		Limite:    10,
	})
	if err != nil {
		t.Fatalf("error en ListarMisApuntes: %v", err)
	}
	if len(res.GetItems()) != 2 {
		t.Errorf("se esperaban 2 items, obtuve %d", len(res.GetItems()))
	}
}

func TestGRPC_EliminarApunte_Exitoso(t *testing.T) {
	client, _, cleanup := setupGRPCTestServer(t)
	defer cleanup()

	ctx := context.Background()
	_, _ = client.GuardarApunte(ctx, &pb.GuardarApunteRequest{
		UsuarioId:         20,
		ClaseId:           77,
		ContenidoMarkdown: "Apunte a eliminar",
		DuracionSegundos:  300,
	})

	delRes, err := client.EliminarApunte(ctx, &pb.EliminarApunteRequest{
		UsuarioId: 20,
		ClaseId:   77,
	})
	if err != nil {
		t.Fatalf("error en EliminarApunte: %v", err)
	}
	if !delRes.GetSuccess() {
		t.Errorf("se esperaba success=true, obtuve false: %s", delRes.GetMessage())
	}
	if delRes.GetMessage() != "Apunte eliminado." {
		t.Errorf("mensaje inesperado: %q", delRes.GetMessage())
	}

	getRes, _ := client.ObtenerApunte(ctx, &pb.ObtenerApunteRequest{UsuarioId: 20, ClaseId: 77})
	if getRes.GetFound() {
		t.Errorf("el apunte no debia encontrarse luego de ser eliminado")
	}
}

func TestGRPC_EliminarApunte_NoEncontrado(t *testing.T) {
	client, _, cleanup := setupGRPCTestServer(t)
	defer cleanup()

	ctx := context.Background()
	delRes, err := client.EliminarApunte(ctx, &pb.EliminarApunteRequest{
		UsuarioId: 30,
		ClaseId:   88,
	})
	if err != nil {
		t.Fatalf("error en EliminarApunte: %v", err)
	}
	if delRes.GetSuccess() {
		t.Errorf("se esperaba success=false para apunte inexistente")
	}
	if delRes.GetMessage() != "Apunte no encontrado." {
		t.Errorf("mensaje inesperado: %q", delRes.GetMessage())
	}
}

func TestGRPC_EliminarApunte_AislamientoEstudiante(t *testing.T) {
	client, _, cleanup := setupGRPCTestServer(t)
	defer cleanup()

	ctx := context.Background()
	_, _ = client.GuardarApunte(ctx, &pb.GuardarApunteRequest{
		UsuarioId:         100,
		ClaseId:           200,
		ContenidoMarkdown: "Apunte protegido",
		DuracionSegundos:  300,
	})

	delRes, err := client.EliminarApunte(ctx, &pb.EliminarApunteRequest{
		UsuarioId: 101,
		ClaseId:   200,
	})
	if err != nil {
		t.Fatalf("error en EliminarApunte: %v", err)
	}
	if delRes.GetSuccess() {
		t.Errorf("un estudiante no debe poder eliminar el apunte de otro")
	}

	getRes, _ := client.ObtenerApunte(ctx, &pb.ObtenerApunteRequest{UsuarioId: 100, ClaseId: 200})
	if !getRes.GetFound() {
		t.Errorf("el apunte original de estudiante 100 debio preservarse")
	}
}
