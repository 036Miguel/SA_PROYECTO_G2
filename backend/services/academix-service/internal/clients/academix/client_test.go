package academix

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"github.com/academica-vod/academix-service/internal/correlation"
	"github.com/academica-vod/academix-service/internal/domain"
)

const secreto = "secreto-de-prueba"

var estudiante = domain.Identidad{Carnet: "202100106", Correo: "x@ingenieria.usac.edu.gt", Nombre: "Ana Lopez"}

// nuevoCliente apunta el cliente al httptest server con backoff en cero
// para que las pruebas de reintentos no duerman.
func nuevoCliente(t *testing.T, h http.HandlerFunc) (*Client, *bytes.Buffer) {
	t.Helper()
	srv := httptest.NewServer(h)
	t.Cleanup(srv.Close)
	var logs bytes.Buffer
	c, err := New(Options{
		BaseURL: srv.URL + "/api",
		Secret:  secreto,
		Logger:  slog.New(slog.NewJSONHandler(&logs, nil)),
		Timeout: 200 * time.Millisecond,
		Backoff: []time.Duration{0, 0},
		Jitter:  func(time.Duration) time.Duration { return 0 },
	})
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	return c, &logs
}

func ctxConCorrelacion() context.Context {
	return correlation.With(context.Background(), "corr-123")
}

func responderJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

func TestNew_ValidaOpciones(t *testing.T) {
	if _, err := New(Options{Secret: secreto}); err == nil {
		t.Error("sin BaseURL debe fallar")
	}
	if _, err := New(Options{BaseURL: "http://x/api"}); err == nil {
		t.Error("sin secreto debe fallar")
	}
}

func TestListarTalleres_MapeaDTOyEsPublico(t *testing.T) {
	c, _ := nuevoCliente(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/catalog/eventos" || r.URL.Query().Get("curso") != "AED" {
			t.Errorf("ruta inesperada %s?%s", r.URL.Path, r.URL.RawQuery)
		}
		if r.Header.Get("Authorization") != "" {
			t.Error("el catalogo es publico: no debe llevar JWT")
		}
		if r.Header.Get("X-Correlation-Id") != "corr-123" {
			t.Errorf("X-Correlation-Id no propagado: %q", r.Header.Get("X-Correlation-Id"))
		}
		responderJSON(w, 200, map[string]any{"items": []map[string]any{{
			"eventoId": "e-1", "titulo": "Docker", "categoria": "Taller", "curso": "AED",
			"descripcion": "x", "ponenteNombre": "Ing. P", "ponenteTitulo": "MSc",
			"fecha": "2026-11-01", "hora": "10:00", "duracion": "2 h",
			"cuposTotales": 30, "cuposDisponibles": 12, "prerequisitos": "ninguno",
			"ubicacion": "T3", "creditos": 2, "tags": []string{"devops", "cloud"},
		}}})
	})

	items, err := c.ListarTalleres(ctxConCorrelacion(), "AED")
	if err != nil {
		t.Fatalf("ListarTalleres: %v", err)
	}
	want := domain.Taller{
		EventoID: "e-1", Titulo: "Docker", Categoria: "Taller", Curso: "AED",
		PonenteNombre: "Ing. P", PonenteTitulo: "MSc", Fecha: "2026-11-01", Hora: "10:00",
		Duracion: "2 h", CuposTotales: 30, CuposDisponibles: 12, Ubicacion: "T3",
		Creditos: 2, Etiquetas: []string{"devops", "cloud"},
	}
	if len(items) != 1 || !reflect.DeepEqual(items[0], want) {
		t.Fatalf("mapeo incorrecto:\n got %+v\nwant %+v", items, want)
	}
}

func TestSolicitarReserva_FirmaJWTyEnviaCabeceras(t *testing.T) {
	c, logs := nuevoCliente(t, func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/api/reservations/" {
			t.Errorf("esperado POST /api/reservations/, obtenido %s %s", r.Method, r.URL.Path)
		}
		verificarJWT(t, r.Header.Get("Authorization"))
		if r.Header.Get("Idempotency-Key") != "llave-1" {
			t.Errorf("Idempotency-Key: %q", r.Header.Get("Idempotency-Key"))
		}
		var body map[string]string
		_ = json.NewDecoder(r.Body).Decode(&body)
		if body["eventoId"] != "e-1" || len(body) != 1 {
			t.Errorf("body inesperado %v", body)
		}
		responderJSON(w, 202, map[string]string{"trackingId": "trk-1", "message": "ok"})
	})

	got, err := c.SolicitarReserva(ctxConCorrelacion(), estudiante, "e-1", "llave-1")
	if err != nil {
		t.Fatalf("SolicitarReserva: %v", err)
	}
	if got.TrackingID != "trk-1" || got.Estado != "pendiente" {
		t.Fatalf("respuesta inesperada %+v", got)
	}
	if strings.Contains(logs.String(), "Bearer") || strings.Contains(logs.String(), secreto) {
		t.Fatal("los logs no deben contener el JWT ni el secreto")
	}
	if !strings.Contains(logs.String(), `"event.action":"academix_request"`) ||
		!strings.Contains(logs.String(), `"http.status":202`) {
		t.Fatalf("falta el log academix_request: %s", logs.String())
	}
}

func verificarJWT(t *testing.T, header string) {
	t.Helper()
	raw, ok := strings.CutPrefix(header, "Bearer ")
	if !ok {
		t.Fatalf("Authorization sin Bearer: %q", header)
	}
	claims := jwt.MapClaims{}
	tok, err := jwt.ParseWithClaims(raw, claims, func(*jwt.Token) (any, error) { return []byte(secreto), nil },
		jwt.WithValidMethods([]string{"HS256"}), jwt.WithIssuer("yousac"), jwt.WithAudience("academix"),
		jwt.WithIssuedAt(), jwt.WithExpirationRequired())
	if err != nil || !tok.Valid {
		t.Fatalf("JWT invalido: %v", err)
	}
	if claims["sub"] != estudiante.Carnet || claims["email"] != estudiante.Correo || claims["name"] != estudiante.Nombre {
		t.Errorf("claims de identidad incorrectos: %v", claims)
	}
	if claims["aud"] != "academix" {
		t.Errorf("aud debe ser el string \"academix\", obtenido %#v", claims["aud"])
	}
	iat, _ := claims["iat"].(float64)
	exp, _ := claims["exp"].(float64)
	if d := exp - iat; d <= 0 || d > 300 {
		t.Errorf("exp-iat debe estar en (0,300], obtenido %v", d)
	}
}

func TestGET_ReintentaDosVecesEn5xx(t *testing.T) {
	var hits atomic.Int32
	c, _ := nuevoCliente(t, func(w http.ResponseWriter, r *http.Request) {
		if hits.Add(1) <= 2 {
			w.WriteHeader(http.StatusBadGateway)
			return
		}
		responderJSON(w, 200, map[string]any{"items": []any{}})
	})

	if _, err := c.ListarTalleres(context.Background(), "AED"); err != nil {
		t.Fatalf("el tercer intento debio tener exito: %v", err)
	}
	if hits.Load() != 3 {
		t.Fatalf("esperados 3 intentos, hubo %d", hits.Load())
	}
}

func TestGET_AgotaReintentosDevuelveUnavailable(t *testing.T) {
	var hits atomic.Int32
	c, _ := nuevoCliente(t, func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.WriteHeader(http.StatusInternalServerError)
	})

	_, err := c.ListarReservas(context.Background(), estudiante)
	if !errors.Is(err, domain.ErrUnavailable) {
		t.Fatalf("esperado ErrUnavailable, obtenido %v", err)
	}
	if hits.Load() != 3 {
		t.Fatalf("GET: 1 intento + 2 reintentos, hubo %d", hits.Load())
	}
}

func TestPOST_ReintentaUnaVezConLaMismaLlave(t *testing.T) {
	var mu sync.Mutex
	var llaves []string
	c, _ := nuevoCliente(t, func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		llaves = append(llaves, r.Header.Get("Idempotency-Key"))
		mu.Unlock()
		w.WriteHeader(http.StatusInternalServerError)
	})

	_, err := c.SolicitarReserva(context.Background(), estudiante, "e-1", "llave-fija")
	if !errors.Is(err, domain.ErrUnavailable) {
		t.Fatalf("esperado ErrUnavailable, obtenido %v", err)
	}
	if len(llaves) != 2 || llaves[0] != "llave-fija" || llaves[1] != "llave-fija" {
		t.Fatalf("POST: maximo 1 reintento con la misma llave, obtenido %v", llaves)
	}
}

func TestTimeoutDevuelveUnavailable(t *testing.T) {
	c, _ := nuevoCliente(t, func(w http.ResponseWriter, r *http.Request) {
		select {
		case <-r.Context().Done():
		case <-time.After(2 * time.Second):
		}
	})

	_, err := c.ListarTalleres(context.Background(), "AED")
	if !errors.Is(err, domain.ErrUnavailable) {
		t.Fatalf("timeout debe mapear a ErrUnavailable, obtenido %v", err)
	}
}

func TestCircuitBreaker_AbreTras5FallosYNoLlamaMas(t *testing.T) {
	var hits atomic.Int32
	c, logs := nuevoCliente(t, func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.WriteHeader(http.StatusServiceUnavailable)
	})
	ctx := context.Background()

	_, _ = c.ListarTalleres(ctx, "AED") // 3 fallos
	_, _ = c.ListarTalleres(ctx, "AED") // 2 fallos mas: se abre en el 5.o
	if hits.Load() != 5 {
		t.Fatalf("el breaker debio abrir tras 5 fallos, hubo %d llamadas", hits.Load())
	}
	_, err := c.ListarTalleres(ctx, "AED")
	if !errors.Is(err, domain.ErrUnavailable) {
		t.Fatalf("breaker abierto debe dar ErrUnavailable, obtenido %v", err)
	}
	if hits.Load() != 5 {
		t.Fatalf("con el breaker abierto no debe llamar al servidor, hubo %d", hits.Load())
	}
	if !strings.Contains(logs.String(), `"event.action":"circuit_opened"`) {
		t.Fatalf("falta el log circuit_opened: %s", logs.String())
	}
}

func TestCircuitBreaker_Los4xxNoLoAbren(t *testing.T) {
	var hits atomic.Int32
	c, _ := nuevoCliente(t, func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.WriteHeader(http.StatusNotFound)
	})
	for i := 0; i < 7; i++ {
		_, _ = c.ObtenerReserva(context.Background(), estudiante, "trk-1")
	}
	if hits.Load() != 7 {
		t.Fatalf("los 404 no son fallas de Academix: esperado 7 llamadas, hubo %d", hits.Load())
	}
}

func TestCircuitBreaker_HalfOpenYCierra(t *testing.T) {
	var fallar atomic.Bool
	fallar.Store(true)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if fallar.Load() {
			w.WriteHeader(http.StatusInternalServerError)
			return
		}
		responderJSON(w, 200, map[string]any{"items": []any{}})
	}))
	t.Cleanup(srv.Close)
	var logs bytes.Buffer
	c, _ := New(Options{
		BaseURL: srv.URL, Secret: secreto, Logger: slog.New(slog.NewJSONHandler(&logs, nil)),
		Backoff: []time.Duration{0, 0}, Jitter: func(time.Duration) time.Duration { return 0 },
		EsperaHalfOpen: 20 * time.Millisecond,
	})
	ctx := context.Background()
	_, _ = c.ListarTalleres(ctx, "AED")
	_, _ = c.ListarTalleres(ctx, "AED")

	fallar.Store(false)
	time.Sleep(40 * time.Millisecond)
	if _, err := c.ListarTalleres(ctx, "AED"); err != nil {
		t.Fatalf("en half-open una llamada exitosa debe pasar: %v", err)
	}
	if !strings.Contains(logs.String(), `"event.action":"circuit_closed"`) {
		t.Fatalf("falta el log circuit_closed: %s", logs.String())
	}
}

func TestMapeoDeEstados(t *testing.T) {
	casos := []struct {
		nombre string
		status int
		want   error
	}{
		{"400 validacion", 400, domain.ErrInvalidInput},
		{"401 token", 401, domain.ErrUpstreamAuth},
		{"403 token", 403, domain.ErrUpstreamAuth},
		{"404 no es suyo", 404, domain.ErrNotFound},
		{"409 duplicada", 409, domain.ErrAlreadyExists},
		{"503 broker", 503, domain.ErrUnavailable},
	}
	for _, tc := range casos {
		t.Run(tc.nombre, func(t *testing.T) {
			c, _ := nuevoCliente(t, func(w http.ResponseWriter, r *http.Request) {
				if tc.status == 503 {
					w.Header().Set("Retry-After", "5")
				}
				responderJSON(w, tc.status, map[string]string{"message": "x"})
			})
			_, err := c.SolicitarReserva(context.Background(), estudiante, "e-1", "k")
			if !errors.Is(err, tc.want) {
				t.Fatalf("esperado %v, obtenido %v", tc.want, err)
			}
			if tc.status == 503 {
				var ue *domain.UnavailableError
				if !errors.As(err, &ue) || ue.RetryAfter != 5*time.Second {
					t.Fatalf("debe propagar Retry-After=5s, obtenido %#v", err)
				}
			}
		})
	}
}

func TestObtenerReserva_MapeaAmbasFormas(t *testing.T) {
	casos := []struct {
		nombre string
		body   map[string]any
		want   domain.Reserva
	}{
		{
			nombre: "pendiente",
			body:   map[string]any{"trackingId": "trk-1", "estado": "pendiente", "mensaje": "Tu solicitud sigue en proceso."},
			want:   domain.Reserva{TrackingID: "trk-1", Estado: "pendiente"},
		},
		{
			nombre: "procesada",
			body: map[string]any{
				"reservaId": "r-1", "trackingId": "trk-1", "eventoId": "e-1", "estudianteId": "202100106",
				"estado": "confirmada", "ticketId": "t-1", "codigoValidacion": "ABC123", "motivoRechazo": nil,
				"fechaCreacion": "2026-10-22T10:00:00Z", "fechaProcesado": "2026-10-22T10:00:02Z",
			},
			want: domain.Reserva{
				TrackingID: "trk-1", EventoID: "e-1", Estado: "confirmada", TicketID: "t-1",
				CodigoValidacion: "ABC123", FechaCreacion: "2026-10-22T10:00:00Z", FechaProcesado: "2026-10-22T10:00:02Z",
			},
		},
	}
	for _, tc := range casos {
		t.Run(tc.nombre, func(t *testing.T) {
			c, logs := nuevoCliente(t, func(w http.ResponseWriter, r *http.Request) {
				if r.URL.Path != "/api/reservations/trk-1" {
					t.Errorf("ruta %s", r.URL.Path)
				}
				verificarJWT(t, r.Header.Get("Authorization"))
				responderJSON(w, 200, tc.body)
			})
			got, err := c.ObtenerReserva(context.Background(), estudiante, "trk-1")
			if err != nil || got != tc.want {
				t.Fatalf("got %+v err %v, want %+v", got, err, tc.want)
			}
			if strings.Contains(logs.String(), "ABC123") {
				t.Fatal("codigoValidacion no debe aparecer en logs")
			}
		})
	}
}

func TestListarReservasYCertificados_Mapean(t *testing.T) {
	c, _ := nuevoCliente(t, func(w http.ResponseWriter, r *http.Request) {
		verificarJWT(t, r.Header.Get("Authorization"))
		switch r.URL.Path {
		case "/api/reservations":
			responderJSON(w, 200, map[string]any{"items": []map[string]any{{"trackingId": "trk-1", "eventoId": "e-1", "estado": "rechazada", "motivoRechazo": "sin cupos"}}})
		case "/api/certificates":
			responderJSON(w, 200, map[string]any{"items": []map[string]any{{
				"certificadoId": "c-1", "diplomaId": "D-1", "eventoTitulo": "Docker", "curso": "AED",
				"fechaEmision": "2026-11-01", "fechaExpiracion": "2028-11-01", "creditos": 2,
				"estado": "valido", "codigoAutenticidad": "HMAC", "urlVerificacion": "https://a/v/HMAC",
			}}})
		default:
			t.Errorf("ruta inesperada %s", r.URL.Path)
		}
	})
	ctx := context.Background()

	reservas, err := c.ListarReservas(ctx, estudiante)
	if err != nil || len(reservas) != 1 || reservas[0] != (domain.Reserva{TrackingID: "trk-1", EventoID: "e-1", Estado: "rechazada", MotivoRechazo: "sin cupos"}) {
		t.Fatalf("reservas: %+v err %v", reservas, err)
	}
	certs, err := c.ListarCertificados(ctx, estudiante)
	want := domain.Certificado{
		CertificadoID: "c-1", DiplomaID: "D-1", EventoTitulo: "Docker", Curso: "AED",
		FechaEmision: "2026-11-01", FechaExpiracion: "2028-11-01", Creditos: 2, Estado: "valido",
		CodigoAutenticidad: "HMAC", URLVerificacion: "https://a/v/HMAC",
	}
	if err != nil || len(certs) != 1 || certs[0] != want {
		t.Fatalf("certificados: %+v err %v", certs, err)
	}
}

func TestDescargarCertificado(t *testing.T) {
	pdf := bytes.Repeat([]byte("%PDF-1.4 contenido "), 5000)
	c, _ := nuevoCliente(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/certificates/c-1/pdf" {
			w.WriteHeader(404)
			return
		}
		verificarJWT(t, r.Header.Get("Authorization"))
		w.Header().Set("Content-Type", "application/pdf")
		_, _ = w.Write(pdf)
	})

	archivo, err := c.DescargarCertificado(context.Background(), estudiante, "c-1")
	if err != nil {
		t.Fatalf("DescargarCertificado: %v", err)
	}
	defer archivo.Contenido.Close()
	got, _ := io.ReadAll(archivo.Contenido)
	if archivo.ContentType != "application/pdf" || !bytes.Equal(got, pdf) {
		t.Fatalf("PDF corrupto o content-type %q", archivo.ContentType)
	}

	if _, err := c.DescargarCertificado(context.Background(), estudiante, "otro"); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("certificado ajeno: esperado ErrNotFound, obtenido %v", err)
	}
}

func TestDeshabilitado_SiempreUnavailable(t *testing.T) {
	d := Deshabilitado{Motivo: "faltan variables"}
	ctx := context.Background()
	errs := []error{}
	_, err := d.ListarTalleres(ctx, "AED")
	errs = append(errs, err)
	_, err = d.SolicitarReserva(ctx, estudiante, "e", "k")
	errs = append(errs, err)
	_, err = d.ObtenerReserva(ctx, estudiante, "t")
	errs = append(errs, err)
	_, err = d.ListarReservas(ctx, estudiante)
	errs = append(errs, err)
	_, err = d.ListarCertificados(ctx, estudiante)
	errs = append(errs, err)
	_, err = d.DescargarCertificado(ctx, estudiante, "c")
	errs = append(errs, err)
	for i, e := range errs {
		if !errors.Is(e, domain.ErrUnavailable) {
			t.Errorf("metodo %d: esperado ErrUnavailable, obtenido %v", i, e)
		}
	}
}
