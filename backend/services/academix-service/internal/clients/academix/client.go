// Package academix es el adaptador HTTP hacia la API de Academix: firma el
// JWT de integracion, aplica timeouts, reintentos y circuit breaker, y
// traduce DTOs y codigos HTTP al dominio. Todo el conocimiento del JSON de
// Academix vive aqui (dto.go); el servicio solo ve tipos de domain.
package academix

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"math/rand/v2"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/sony/gobreaker/v2"

	"github.com/academica-vod/academix-service/internal/correlation"
	"github.com/academica-vod/academix-service/internal/domain"
)

// Valores de design.md 7.2.
const (
	defaultTimeout        = 3 * time.Second
	defaultPDFTimeout     = 10 * time.Second
	defaultFallosAbrir    = 5
	defaultEsperaHalfOpen = 30 * time.Second
	vidaJWT               = 60 * time.Second
	// Academix rechaza iat en el futuro; se resta un margen por desfase de reloj.
	margenReloj    = 5 * time.Second
	maxCuerpoError = 4 << 10
)

// Options configura el cliente. Los campos en cero toman los valores de
// design.md 7.2; las pruebas los reducen para no dormir.
type Options struct {
	BaseURL        string
	Secret         string
	Logger         *slog.Logger
	HTTPClient     *http.Client
	Timeout        time.Duration
	PDFTimeout     time.Duration
	Backoff        []time.Duration // espera antes de cada reintento GET
	Jitter         func(time.Duration) time.Duration
	FallosAbrir    uint32
	EsperaHalfOpen time.Duration
	Now            func() time.Time
}

type Client struct {
	base    string
	secret  []byte
	opts    Options
	http    *http.Client
	logger  *slog.Logger
	breaker *gobreaker.CircuitBreaker[*http.Response]
}

func New(o Options) (*Client, error) {
	if o.BaseURL == "" || o.Secret == "" {
		return nil, errors.New("academix: BaseURL y Secret son obligatorios")
	}
	if o.Logger == nil {
		o.Logger = slog.Default()
	}
	if o.HTTPClient == nil {
		o.HTTPClient = &http.Client{}
	}
	if o.Timeout == 0 {
		o.Timeout = defaultTimeout
	}
	if o.PDFTimeout == 0 {
		o.PDFTimeout = defaultPDFTimeout
	}
	if o.Backoff == nil {
		o.Backoff = []time.Duration{200 * time.Millisecond, 400 * time.Millisecond}
	}
	if o.Jitter == nil {
		o.Jitter = jitter
	}
	if o.FallosAbrir == 0 {
		o.FallosAbrir = defaultFallosAbrir
	}
	if o.EsperaHalfOpen == 0 {
		o.EsperaHalfOpen = defaultEsperaHalfOpen
	}
	if o.Now == nil {
		o.Now = time.Now
	}

	c := &Client{
		base:   strings.TrimRight(o.BaseURL, "/"),
		secret: []byte(o.Secret),
		opts:   o,
		http:   o.HTTPClient,
		logger: o.Logger,
	}
	c.breaker = gobreaker.NewCircuitBreaker[*http.Response](gobreaker.Settings{
		Name:        "academix",
		MaxRequests: 1,
		Timeout:     o.EsperaHalfOpen,
		ReadyToTrip: func(cnt gobreaker.Counts) bool {
			return cnt.ConsecutiveFailures >= o.FallosAbrir
		},
		// Si quien llamo cancelo, no es culpa de Academix.
		IsSuccessful:  func(err error) bool { return err == nil || errors.Is(err, errCancelado) },
		OnStateChange: c.registrarCambioDeEstado,
	})
	return c, nil
}

// jitter suma hasta un 25 % aleatorio al backoff.
func jitter(d time.Duration) time.Duration {
	if d <= 0 {
		return 0
	}
	return time.Duration(rand.Int64N(int64(d)/4 + 1))
}

func (c *Client) registrarCambioDeEstado(_ string, from, to gobreaker.State) {
	attrs := []any{"event.category", "integration", "circuit.from", from.String(), "circuit.to", to.String()}
	switch to {
	case gobreaker.StateOpen:
		c.logger.Warn("Circuit breaker de Academix abierto", append(attrs, "event.action", "circuit_opened")...)
	case gobreaker.StateClosed:
		c.logger.Info("Circuit breaker de Academix cerrado", append(attrs, "event.action", "circuit_closed")...)
	}
}

// peticion describe una llamada logica; hacer() la convierte en 1..N intentos.
type peticion struct {
	metodo      string
	ruta        string
	query       url.Values
	cuerpo      []byte
	identidad   *domain.Identidad // nil = ruta publica
	llaveIdem   string
	reintentos  int
	timeout     time.Duration
	aceptarTipo string
}

var errCancelado = errors.New("peticion cancelada por el cliente")

// fallaHTTP es un 5xx: cuenta para el breaker y se reintenta.
type fallaHTTP struct {
	status     int
	retryAfter time.Duration
}

func (f *fallaHTTP) Error() string { return "Academix respondio " + strconv.Itoa(f.status) }

// hacer ejecuta la peticion con reintentos y breaker. Devuelve la respuesta
// 2xx con el cuerpo abierto (quien llama lo cierra) o un error de dominio.
func (c *Client) hacer(ctx context.Context, p peticion) (*http.Response, error) {
	var ultimo error
	for intento := 0; intento <= p.reintentos; intento++ {
		if intento > 0 {
			if err := c.dormir(ctx, intento); err != nil {
				return nil, &domain.UnavailableError{Motivo: "peticion cancelada"}
			}
		}
		resp, err := c.breaker.Execute(func() (*http.Response, error) { return c.intentar(ctx, p, intento) })
		switch {
		case err == nil:
			return c.verificarEstado(resp)
		case errors.Is(err, gobreaker.ErrOpenState), errors.Is(err, gobreaker.ErrTooManyRequests):
			return nil, &domain.UnavailableError{Motivo: "circuit breaker abierto"}
		case errors.Is(err, errCancelado):
			return nil, &domain.UnavailableError{Motivo: "peticion cancelada"}
		}
		ultimo = err
	}
	var falla *fallaHTTP
	if errors.As(ultimo, &falla) {
		return nil, &domain.UnavailableError{RetryAfter: falla.retryAfter, Motivo: falla.Error()}
	}
	return nil, &domain.UnavailableError{Motivo: "sin respuesta de Academix"}
}

func (c *Client) dormir(ctx context.Context, intento int) error {
	base := c.opts.Backoff[min(intento-1, len(c.opts.Backoff)-1)]
	espera := base + c.opts.Jitter(base)
	if espera <= 0 {
		return ctx.Err()
	}
	t := time.NewTimer(espera)
	defer t.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-t.C:
		return nil
	}
}

// intentar hace un solo intento HTTP. 5xx y errores de red son fallas (para
// el breaker y los reintentos); 2xx y 4xx son respuestas validas.
func (c *Client) intentar(ctx context.Context, p peticion, intento int) (*http.Response, error) {
	if ctx.Err() != nil {
		return nil, errCancelado
	}
	actx, cancel := context.WithTimeout(ctx, p.timeout)
	req, err := c.armarRequest(actx, p)
	if err != nil {
		cancel()
		return nil, err
	}

	inicio := time.Now()
	resp, err := c.http.Do(req)
	duracion := time.Since(inicio)
	if err != nil {
		cancel()
		c.registrarPeticion(ctx, p, intento, 0, duracion, err)
		if ctx.Err() != nil {
			return nil, errCancelado
		}
		return nil, fmt.Errorf("transporte: %w", err)
	}
	c.registrarPeticion(ctx, p, intento, resp.StatusCode, duracion, nil)

	if resp.StatusCode >= 500 {
		retry := retryAfter(resp.Header.Get("Retry-After"))
		descartar(resp.Body)
		cancel()
		return nil, &fallaHTTP{status: resp.StatusCode, retryAfter: retry}
	}
	// El timeout sigue vigente mientras se lee el cuerpo; se libera al cerrarlo.
	resp.Body = &cuerpoConCancel{ReadCloser: resp.Body, cancel: cancel}
	return resp, nil
}

func (c *Client) armarRequest(ctx context.Context, p peticion) (*http.Request, error) {
	u := c.base + p.ruta
	if len(p.query) > 0 {
		u += "?" + p.query.Encode()
	}
	var body io.Reader
	if p.cuerpo != nil {
		body = bytes.NewReader(p.cuerpo)
	}
	req, err := http.NewRequestWithContext(ctx, p.metodo, u, body)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", p.aceptarTipo)
	if p.cuerpo != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if id := correlation.From(ctx); id != "" {
		req.Header.Set(correlation.HeaderName, id)
	}
	if p.llaveIdem != "" {
		req.Header.Set("Idempotency-Key", p.llaveIdem)
	}
	if p.identidad != nil {
		// Se firma en cada intento: el token es de vida corta.
		token, err := c.firmar(*p.identidad)
		if err != nil {
			return nil, err
		}
		req.Header.Set("Authorization", "Bearer "+token)
	}
	return req, nil
}

// firmar crea el JWT de integracion (design.md 3.3). aud va como string,
// no como arreglo, para coincidir exactamente con lo que valida Academix.
func (c *Client) firmar(id domain.Identidad) (string, error) {
	iat := c.opts.Now().Add(-margenReloj)
	claims := jwt.MapClaims{
		"iss":   "yousac",
		"aud":   "academix",
		"sub":   id.Carnet,
		"email": id.Correo,
		"name":  id.Nombre,
		"iat":   iat.Unix(),
		"exp":   iat.Add(vidaJWT).Unix(),
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(c.secret)
}

// verificarEstado traduce 4xx a errores de dominio; deja pasar 2xx.
func (c *Client) verificarEstado(resp *http.Response) (*http.Response, error) {
	if resp.StatusCode < 300 {
		return resp, nil
	}
	defer resp.Body.Close()
	msg := mensajeDeError(resp.Body)
	switch resp.StatusCode {
	case http.StatusBadRequest, http.StatusUnprocessableEntity:
		return nil, fmt.Errorf("%w: %s", domain.ErrInvalidInput, msg)
	case http.StatusUnauthorized, http.StatusForbidden:
		return nil, domain.ErrUpstreamAuth
	case http.StatusNotFound:
		return nil, domain.ErrNotFound
	case http.StatusConflict:
		return nil, domain.ErrAlreadyExists
	case http.StatusTooManyRequests:
		return nil, &domain.UnavailableError{RetryAfter: retryAfter(resp.Header.Get("Retry-After")), Motivo: "limite de peticiones"}
	}
	return nil, fmt.Errorf("Academix respondio %d inesperado", resp.StatusCode)
}

func (c *Client) registrarPeticion(ctx context.Context, p peticion, intento, status int, d time.Duration, err error) {
	outcome, nivel := "success", slog.LevelInfo
	if err != nil || status >= 500 {
		outcome, nivel = "failure", slog.LevelWarn
	}
	attrs := []slog.Attr{
		correlation.Attr(ctx),
		slog.String("event.category", "integration"),
		slog.String("event.action", "academix_request"),
		slog.String("event.outcome", outcome),
		slog.String("http.request.method", p.metodo),
		slog.String("url.path", p.ruta),
		slog.Int("http.status", status),
		slog.Int64("duration_ms", d.Milliseconds()),
		slog.Int("retry.attempt", intento),
	}
	if err != nil {
		// Solo el tipo de falla: el error de net/http incluye la URL completa.
		attrs = append(attrs, slog.String("error.type", tipoDeError(err)))
	}
	c.logger.LogAttrs(ctx, nivel, "Peticion a Academix", attrs...)
}

func tipoDeError(err error) string {
	if errors.Is(err, context.DeadlineExceeded) {
		return "timeout"
	}
	return "transport"
}

func retryAfter(v string) time.Duration {
	if s, err := strconv.Atoi(strings.TrimSpace(v)); err == nil && s > 0 {
		return time.Duration(s) * time.Second
	}
	return 0
}

func descartar(r io.ReadCloser) {
	_, _ = io.Copy(io.Discard, io.LimitReader(r, maxCuerpoError))
	_ = r.Close()
}

type cuerpoConCancel struct {
	io.ReadCloser
	cancel context.CancelFunc
}

func (b *cuerpoConCancel) Close() error {
	err := b.ReadCloser.Close()
	b.cancel()
	return err
}
