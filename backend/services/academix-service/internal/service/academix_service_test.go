package service

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"strings"
	"testing"
	"time"

	"github.com/academica-vod/academix-service/internal/cache"
	"github.com/academica-vod/academix-service/internal/correlation"
	"github.com/academica-vod/academix-service/internal/domain"
	"github.com/academica-vod/academix-service/internal/service/fakes"
)

var (
	conCarnet = domain.Perfil{UsuarioID: 7, Carnet: "202100106", Correo: "a@ingenieria.usac.edu.gt", NombreCompleto: "Ana Lopez"}
	sinCarnet = domain.Perfil{UsuarioID: 8, Correo: "b@ingenieria.usac.edu.gt", NombreCompleto: "Beto Perez"}
	taller    = domain.Taller{EventoID: "e-1", Titulo: "Docker", Curso: "AED", Etiquetas: []string{"devops"}}
)

type entorno struct {
	svc      *AcademixService
	academix *fakes.Academix
	perfiles *fakes.Perfiles
	cache    *cache.Memory
	logs     *bytes.Buffer
}

func nuevoEntorno(t *testing.T) *entorno {
	t.Helper()
	e := &entorno{
		academix: &fakes.Academix{},
		perfiles: &fakes.Perfiles{Datos: map[int64]domain.Perfil{7: conCarnet, 8: sinCarnet}},
		cache:    cache.NewMemory(),
		logs:     &bytes.Buffer{},
	}
	e.svc = New(Deps{
		Talleres: e.academix, Reservas: e.academix, Certificados: e.academix,
		Perfiles: e.perfiles, Cache: e.cache,
		Logger: slog.New(slog.NewJSONHandler(e.logs, nil)),
	})
	return e
}

func guardarJSON(t *testing.T, c cache.Cache, key string, v any) {
	t.Helper()
	b, _ := json.Marshal(v)
	if err := c.Set(context.Background(), key, b, time.Minute); err != nil {
		t.Fatal(err)
	}
}

func TestTalleres_CacheHitNoLlamaAcademix(t *testing.T) {
	e := nuevoEntorno(t)
	guardarJSON(t, e.cache, cache.TalleresKey("AED"), []domain.Taller{taller})

	res, err := e.svc.ListarTalleresPorCurso(context.Background(), "AED")
	if err != nil || res.Stale || len(res.Items) != 1 || res.Items[0].EventoID != "e-1" {
		t.Fatalf("res %+v err %v", res, err)
	}
	if e.academix.Total() != 0 {
		t.Fatal("un cache hit no debe llamar a Academix")
	}
}

func TestTalleres_MissPueblaAmbasLlaves(t *testing.T) {
	e := nuevoEntorno(t)
	e.academix.Talleres = []domain.Taller{taller}

	res, err := e.svc.ListarTalleresPorCurso(context.Background(), "AED")
	if err != nil || res.Stale || len(res.Items) != 1 {
		t.Fatalf("res %+v err %v", res, err)
	}
	for key, ttl := range map[string]time.Duration{
		cache.TalleresKey("AED"):      cache.TalleresTTL,
		cache.TalleresStaleKey("AED"): cache.TalleresStaleTTL,
		cache.EventoCursoKey("e-1"):   cache.TalleresStaleTTL,
	} {
		got, ok := e.cache.TTL(key)
		if !ok || got != ttl {
			t.Errorf("llave %s: ok=%v ttl=%v, esperado %v", key, ok, got, ttl)
		}
	}
	// Segunda llamada: ya sale de cache.
	_, _ = e.svc.ListarTalleresPorCurso(context.Background(), "AED")
	if e.academix.Total() != 1 {
		t.Fatalf("esperada 1 llamada a Academix, hubo %d", e.academix.Total())
	}
}

// Solo la indisponibilidad degrada; el resto de errores no se enmascara
// como catalogo vacio (R3-stale-masks-all-errors).
func TestTalleres_ErroresNoDegradables(t *testing.T) {
	t.Run("auth rechazada llega como error (INTERNAL en gRPC)", func(t *testing.T) {
		e := nuevoEntorno(t)
		e.academix.ErrTalleres = domain.ErrUpstreamAuth
		res, err := e.svc.ListarTalleresPorCurso(context.Background(), "AED")
		if !errors.Is(err, domain.ErrUpstreamAuth) || res.Stale {
			t.Fatalf("esperado ErrUpstreamAuth sin stale, obtenido %+v err %v", res, err)
		}
		if !strings.Contains(e.logs.String(), `"event.action":"academix_request"`) {
			t.Fatalf("falta log academix_request: %s", e.logs.String())
		}
	})
	t.Run("entrada invalida", func(t *testing.T) {
		e := nuevoEntorno(t)
		e.academix.ErrTalleres = fmt.Errorf("%w: cursoCodigo", domain.ErrInvalidInput)
		res, err := e.svc.ListarTalleresPorCurso(context.Background(), "AED")
		if !errors.Is(err, domain.ErrInvalidInput) || res.Stale {
			t.Fatalf("esperado ErrInvalidInput sin stale, obtenido %+v err %v", res, err)
		}
	})
	t.Run("cancelacion del llamante se propaga", func(t *testing.T) {
		e := nuevoEntorno(t)
		// El cliente HTTP mapea la cancelacion a UnavailableError; no debe servirse stale.
		e.academix.ErrTalleres = &domain.UnavailableError{Motivo: "peticion cancelada"}
		guardarJSON(t, e.cache, cache.TalleresStaleKey("AED"), []domain.Taller{taller})
		ctx, cancel := context.WithCancel(context.Background())
		cancel()
		res, err := e.svc.ListarTalleresPorCurso(ctx, "AED")
		if !errors.Is(err, context.Canceled) || res.Stale {
			t.Fatalf("esperado context.Canceled sin stale, obtenido %+v err %v", res, err)
		}
	})
	t.Run("deadline del llamante se propaga", func(t *testing.T) {
		e := nuevoEntorno(t)
		e.academix.ErrTalleres = &domain.UnavailableError{Motivo: "timeout"}
		ctx, cancel := context.WithTimeout(context.Background(), time.Nanosecond)
		defer cancel()
		<-ctx.Done()
		_, err := e.svc.ListarTalleresPorCurso(ctx, "AED")
		if !errors.Is(err, context.DeadlineExceeded) {
			t.Fatalf("esperado DeadlineExceeded, obtenido %v", err)
		}
	})
	t.Run("indisponibilidad si sirve stale", func(t *testing.T) {
		e := nuevoEntorno(t)
		e.academix.ErrTalleres = &domain.UnavailableError{Motivo: "Academix respondio 503"}
		res, err := e.svc.ListarTalleresPorCurso(context.Background(), "AED")
		if err != nil || !res.Stale {
			t.Fatalf("esperado stale, obtenido %+v err %v", res, err)
		}
	})
}

func TestTalleres_AcademixCaido(t *testing.T) {
	t.Run("sirve la copia stale", func(t *testing.T) {
		e := nuevoEntorno(t)
		e.academix.ErrTalleres = &domain.UnavailableError{Motivo: "timeout"}
		guardarJSON(t, e.cache, cache.TalleresStaleKey("AED"), []domain.Taller{taller})

		res, err := e.svc.ListarTalleresPorCurso(correlation.With(context.Background(), "c-1"), "AED")
		if err != nil || !res.Stale || len(res.Items) != 1 {
			t.Fatalf("esperada copia stale, obtenido %+v err %v", res, err)
		}
		if !strings.Contains(e.logs.String(), `"event.action":"cache_stale_served"`) {
			t.Fatalf("falta log cache_stale_served: %s", e.logs.String())
		}
	})
	t.Run("sin copia: lista vacia y stale", func(t *testing.T) {
		e := nuevoEntorno(t)
		e.academix.ErrTalleres = domain.ErrUnavailable

		res, err := e.svc.ListarTalleresPorCurso(context.Background(), "AED")
		if err != nil || !res.Stale || len(res.Items) != 0 {
			t.Fatalf("esperada lista vacia stale, obtenido %+v err %v", res, err)
		}
	})
}

func TestTalleres_RedisCaidoNoRompe(t *testing.T) {
	e := nuevoEntorno(t)
	e.academix.Talleres = []domain.Taller{taller}
	e.svc.cache = fakes.CacheRota{}

	res, err := e.svc.ListarTalleresPorCurso(context.Background(), "AED")
	if err != nil || len(res.Items) != 1 || res.Stale {
		t.Fatalf("con Redis caido debe responder desde Academix: %+v err %v", res, err)
	}
	if !strings.Contains(e.logs.String(), `"level":"WARN"`) {
		t.Fatal("una falla de cache debe registrarse como WARN")
	}
}

func TestTalleres_CodigoInvalido(t *testing.T) {
	e := nuevoEntorno(t)
	if _, err := e.svc.ListarTalleresPorCurso(context.Background(), "AED:stale"); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("esperado ErrInvalidInput, obtenido %v", err)
	}
}

func TestSolicitarReserva_SinCarnet(t *testing.T) {
	e := nuevoEntorno(t)
	_, err := e.svc.SolicitarReserva(context.Background(), 8, "e-1", "k-1")
	if !errors.Is(err, domain.ErrCarnetRequerido) {
		t.Fatalf("esperado ErrCarnetRequerido, obtenido %v", err)
	}
	if e.academix.Total() != 0 {
		t.Fatal("sin carne no se debe llamar a Academix")
	}
	if _, ok := e.cache.TTL(cache.PerfilKey(8)); ok {
		t.Fatal("un perfil sin carne no se cachea: el estudiante puede registrarlo enseguida")
	}
}

func TestSolicitarReserva_ConCarnet(t *testing.T) {
	e := nuevoEntorno(t)
	e.academix.Solicitud = domain.SolicitudReserva{TrackingID: "trk-1", Estado: "pendiente"}
	guardarJSON(t, e.cache, cache.TalleresKey("AED"), []domain.Taller{taller})
	_ = e.cache.Set(context.Background(), cache.EventoCursoKey("e-1"), []byte("AED"), time.Hour)

	got, err := e.svc.SolicitarReserva(context.Background(), 7, "e-1", "k-1")
	if err != nil || got.TrackingID != "trk-1" {
		t.Fatalf("got %+v err %v", got, err)
	}
	want := domain.Identidad{Carnet: "202100106", Correo: "a@ingenieria.usac.edu.gt", Nombre: "Ana Lopez"}
	if e.academix.UltimaIdentidad != want || e.academix.UltimaLlave != "k-1" || e.academix.UltimoEvento != "e-1" {
		t.Fatalf("Academix recibio identidad=%+v llave=%q evento=%q", e.academix.UltimaIdentidad, e.academix.UltimaLlave, e.academix.UltimoEvento)
	}
	if _, ok := e.cache.TTL(cache.TalleresKey("AED")); ok {
		t.Error("tras reservar se invalida academix:talleres:<codigo>")
	}
	if ttl, ok := e.cache.TTL(cache.PerfilKey(7)); !ok || ttl != cache.PerfilTTL {
		t.Errorf("el perfil con carne se cachea 5 min: ok=%v ttl=%v", ok, ttl)
	}
	if !strings.Contains(e.logs.String(), `"event.action":"reservation_requested"`) {
		t.Fatalf("falta auditoria reservation_requested: %s", e.logs.String())
	}

	// Segunda reserva: el perfil sale de cache, identity no se vuelve a llamar.
	_, _ = e.svc.SolicitarReserva(context.Background(), 7, "e-2", "k-2")
	if e.perfiles.Llamadas != 1 {
		t.Fatalf("identity debio llamarse 1 vez, hubo %d", e.perfiles.Llamadas)
	}
}

func TestSolicitarReserva_GeneraLlaveSiFalta(t *testing.T) {
	e := nuevoEntorno(t)
	if _, err := e.svc.SolicitarReserva(context.Background(), 7, "e-1", ""); err != nil {
		t.Fatal(err)
	}
	if e.academix.UltimaLlave == "" {
		t.Fatal("sin Idempotency-Key se genera una para que el reintento sea seguro")
	}
}

func TestSolicitarReserva_Validaciones(t *testing.T) {
	e := nuevoEntorno(t)
	casos := []struct {
		nombre  string
		usuario int64
		evento  string
		llave   string
	}{
		{"usuario cero", 0, "e-1", "k"},
		{"evento vacio", 7, "", "k"},
		{"evento con barra", 7, "../x", "k"},
		{"llave con espacios", 7, "e-1", "a b"},
	}
	for _, c := range casos {
		t.Run(c.nombre, func(t *testing.T) {
			if _, err := e.svc.SolicitarReserva(context.Background(), c.usuario, c.evento, c.llave); !errors.Is(err, domain.ErrInvalidInput) {
				t.Fatalf("esperado ErrInvalidInput, obtenido %v", err)
			}
		})
	}
}

func TestSolicitarReserva_PropagaErroresDeAcademix(t *testing.T) {
	e := nuevoEntorno(t)
	e.academix.Err = domain.ErrAlreadyExists
	if _, err := e.svc.SolicitarReserva(context.Background(), 7, "e-1", "k"); !errors.Is(err, domain.ErrAlreadyExists) {
		t.Fatalf("esperado ErrAlreadyExists, obtenido %v", err)
	}
}

func TestPerfil_IdentityCaido(t *testing.T) {
	e := nuevoEntorno(t)
	e.perfiles.Err = domain.ErrUnavailable
	if _, err := e.svc.ListarMisReservas(context.Background(), 7); !errors.Is(err, domain.ErrUnavailable) {
		t.Fatalf("esperado ErrUnavailable, obtenido %v", err)
	}
}

func TestConsultasUsanLaIdentidadDelPerfil(t *testing.T) {
	e := nuevoEntorno(t)
	e.academix.Reserva = domain.Reserva{TrackingID: "trk-1", Estado: "pendiente"}
	e.academix.Reservas = []domain.Reserva{{TrackingID: "trk-1"}}
	e.academix.Certs = []domain.Certificado{{CertificadoID: "c-1"}}
	e.academix.PDF = []byte("%PDF")
	ctx := context.Background()

	if r, err := e.svc.ObtenerReserva(ctx, 7, "trk-1"); err != nil || r.TrackingID != "trk-1" || e.academix.UltimoID != "trk-1" {
		t.Fatalf("ObtenerReserva %+v err %v", r, err)
	}
	if rs, err := e.svc.ListarMisReservas(ctx, 7); err != nil || len(rs) != 1 {
		t.Fatalf("ListarMisReservas %+v err %v", rs, err)
	}
	if cs, err := e.svc.ListarCertificados(ctx, 7); err != nil || len(cs) != 1 {
		t.Fatalf("ListarCertificados %+v err %v", cs, err)
	}
	a, err := e.svc.DescargarCertificado(ctx, 7, "c-1")
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(a.Contenido)
	if string(b) != "%PDF" || e.academix.UltimoID != "c-1" {
		t.Fatalf("PDF %q id %q", b, e.academix.UltimoID)
	}
	if e.academix.UltimaIdentidad.Carnet != "202100106" {
		t.Fatalf("sub debe ser el carne del perfil, obtenido %+v", e.academix.UltimaIdentidad)
	}

	// Ids invalidos no llegan a Academix.
	antes := e.academix.Total()
	if _, err := e.svc.ObtenerReserva(ctx, 7, "a/b"); !errors.Is(err, domain.ErrInvalidInput) {
		t.Errorf("trackingId invalido: %v", err)
	}
	if _, err := e.svc.DescargarCertificado(ctx, 7, ""); !errors.Is(err, domain.ErrInvalidInput) {
		t.Errorf("certificadoId vacio: %v", err)
	}
	if e.academix.Total() != antes {
		t.Fatal("una entrada invalida no debe llamar a Academix")
	}
}
