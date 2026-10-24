// Package fakes contiene dobles de prueba de las interfaces del servicio.
// Los usan las pruebas de service y de grpc; no se usa en produccion.
package fakes

import (
	"bytes"
	"context"
	"errors"
	"io"
	"sync"
	"time"

	"github.com/academica-vod/academix-service/internal/correlation"
	"github.com/academica-vod/academix-service/internal/domain"
)

// Academix implementa WorkshopProvider, ReservationGateway y
// CertificateProvider en memoria y registra como lo llamaron.
type Academix struct {
	mu sync.Mutex

	Talleres    []domain.Taller
	ErrTalleres error
	Solicitud   domain.SolicitudReserva
	Reserva     domain.Reserva
	Reservas    []domain.Reserva
	Certs       []domain.Certificado
	PDF         []byte
	PDFErr      error // si no es nil, el lector entrega PDF y luego falla con este error
	ContentType string
	Err         error // para todo lo que no es talleres

	Llamadas        int
	UltimaIdentidad domain.Identidad
	UltimaLlave     string
	UltimoEvento    string
	UltimoID        string
	UltimaCorr      string
}

func (a *Academix) registrar(ctx context.Context, id domain.Identidad, extra func()) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if extra != nil {
		extra()
	}
	a.Llamadas++
	a.UltimaIdentidad = id
	a.UltimaCorr = correlation.From(ctx)
}

// Total devuelve cuantas llamadas recibio (seguro entre goroutines).
func (a *Academix) Total() int {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.Llamadas
}

func (a *Academix) ListarTalleres(ctx context.Context, curso string) ([]domain.Taller, error) {
	a.registrar(ctx, domain.Identidad{}, nil)
	return a.Talleres, a.ErrTalleres
}

func (a *Academix) SolicitarReserva(ctx context.Context, id domain.Identidad, eventoID, llave string) (domain.SolicitudReserva, error) {
	a.registrar(ctx, id, func() { a.UltimoEvento, a.UltimaLlave = eventoID, llave })
	return a.Solicitud, a.Err
}

func (a *Academix) ObtenerReserva(ctx context.Context, id domain.Identidad, trackingID string) (domain.Reserva, error) {
	a.registrar(ctx, id, func() { a.UltimoID = trackingID })
	return a.Reserva, a.Err
}

func (a *Academix) ListarReservas(ctx context.Context, id domain.Identidad) ([]domain.Reserva, error) {
	a.registrar(ctx, id, nil)
	return a.Reservas, a.Err
}

func (a *Academix) ListarCertificados(ctx context.Context, id domain.Identidad) ([]domain.Certificado, error) {
	a.registrar(ctx, id, nil)
	return a.Certs, a.Err
}

func (a *Academix) DescargarCertificado(ctx context.Context, id domain.Identidad, certID string) (*domain.Archivo, error) {
	a.registrar(ctx, id, func() { a.UltimoID = certID })
	if a.Err != nil {
		return nil, a.Err
	}
	var r io.Reader = bytes.NewReader(a.PDF)
	if a.PDFErr != nil {
		r = io.MultiReader(r, errReader{a.PDFErr})
	}
	return &domain.Archivo{ContentType: a.ContentType, Contenido: io.NopCloser(r)}, nil
}

// errReader falla siempre; simula un corte de red a mitad del PDF.
type errReader struct{ err error }

func (r errReader) Read([]byte) (int, error) { return 0, r.err }

// Perfiles implementa ProfileProvider.
type Perfiles struct {
	mu       sync.Mutex
	Datos    map[int64]domain.Perfil
	Err      error
	Llamadas int
}

func (p *Perfiles) ObtenerPerfil(_ context.Context, usuarioID int64) (domain.Perfil, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.Llamadas++
	if p.Err != nil {
		return domain.Perfil{}, p.Err
	}
	perfil, ok := p.Datos[usuarioID]
	if !ok {
		return domain.Perfil{}, domain.ErrNotFound
	}
	return perfil, nil
}

// CacheRota simula Redis caido: toda operacion falla.
type CacheRota struct{}

var errCache = errors.New("redis: connection refused")

func (CacheRota) Get(context.Context, string) ([]byte, bool, error)        { return nil, false, errCache }
func (CacheRota) Set(context.Context, string, []byte, time.Duration) error { return errCache }
func (CacheRota) Delete(context.Context, ...string) error                  { return errCache }
