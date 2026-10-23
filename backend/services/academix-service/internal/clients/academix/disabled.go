package academix

import (
	"context"

	"github.com/academica-vod/academix-service/internal/domain"
)

// Deshabilitado reemplaza al cliente cuando faltan ACADEMIX_BASE_URL o
// ACADEMIX_JWT_SECRET: el pod arranca y cada llamada responde UNAVAILABLE.
type Deshabilitado struct {
	Motivo string
}

func (d Deshabilitado) err() error { return &domain.UnavailableError{Motivo: d.Motivo} }

func (d Deshabilitado) ListarTalleres(context.Context, string) ([]domain.Taller, error) {
	return nil, d.err()
}

func (d Deshabilitado) SolicitarReserva(context.Context, domain.Identidad, string, string) (domain.SolicitudReserva, error) {
	return domain.SolicitudReserva{}, d.err()
}

func (d Deshabilitado) ObtenerReserva(context.Context, domain.Identidad, string) (domain.Reserva, error) {
	return domain.Reserva{}, d.err()
}

func (d Deshabilitado) ListarReservas(context.Context, domain.Identidad) ([]domain.Reserva, error) {
	return nil, d.err()
}

func (d Deshabilitado) ListarCertificados(context.Context, domain.Identidad) ([]domain.Certificado, error) {
	return nil, d.err()
}

func (d Deshabilitado) DescargarCertificado(context.Context, domain.Identidad, string) (*domain.Archivo, error) {
	return nil, d.err()
}
