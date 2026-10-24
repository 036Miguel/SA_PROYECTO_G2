// Package service contiene las reglas de negocio de la integracion con
// Academix: carne obligatorio, idempotencia, cache y degradacion. Depende
// solo de interfaces (D de SOLID); main.go inyecta las implementaciones.
package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"strconv"
	"time"

	"github.com/academica-vod/academix-service/internal/cache"
	"github.com/academica-vod/academix-service/internal/correlation"
	"github.com/academica-vod/academix-service/internal/domain"
	"github.com/academica-vod/academix-service/internal/validation"
)

// Interfaces pequenas por capacidad (I de SOLID).
type WorkshopProvider interface {
	ListarTalleres(ctx context.Context, cursoCodigo string) ([]domain.Taller, error)
}

type ReservationGateway interface {
	SolicitarReserva(ctx context.Context, id domain.Identidad, eventoID, idempotencyKey string) (domain.SolicitudReserva, error)
	ObtenerReserva(ctx context.Context, id domain.Identidad, trackingID string) (domain.Reserva, error)
	ListarReservas(ctx context.Context, id domain.Identidad) ([]domain.Reserva, error)
}

type CertificateProvider interface {
	ListarCertificados(ctx context.Context, id domain.Identidad) ([]domain.Certificado, error)
	DescargarCertificado(ctx context.Context, id domain.Identidad, certificadoID string) (*domain.Archivo, error)
}

type ProfileProvider interface {
	ObtenerPerfil(ctx context.Context, usuarioID int64) (domain.Perfil, error)
}

// Deps agrupa las dependencias que inyecta main.go.
type Deps struct {
	Talleres     WorkshopProvider
	Reservas     ReservationGateway
	Certificados CertificateProvider
	Perfiles     ProfileProvider
	Cache        cache.Cache
	Logger       *slog.Logger
}

type AcademixService struct {
	talleres     WorkshopProvider
	reservas     ReservationGateway
	certificados CertificateProvider
	perfiles     ProfileProvider
	cache        cache.Cache
	logger       *slog.Logger
}

func New(d Deps) *AcademixService {
	if d.Logger == nil {
		d.Logger = slog.Default()
	}
	return &AcademixService{
		talleres: d.Talleres, reservas: d.Reservas, certificados: d.Certificados,
		perfiles: d.Perfiles, cache: d.Cache, logger: d.Logger,
	}
}

// ResultadoTalleres: Stale=true cuando Academix no respondio y se sirvio
// la copia de respaldo (o una lista vacia si no habia copia).
type ResultadoTalleres struct {
	Items []domain.Taller
	Stale bool
}

func invalido(msg string) error { return fmt.Errorf("%w: %s", domain.ErrInvalidInput, msg) }

// ListarTalleresPorCurso: cache -> Academix -> copia stale -> vacia+stale.
// Solo la indisponibilidad (timeout, transporte, breaker, 5xx, 429 o modo
// deshabilitado) degrada; auth rechazada, entrada invalida o cancelacion del
// llamante se devuelven como error para no verse como catalogo vacio.
func (s *AcademixService) ListarTalleresPorCurso(ctx context.Context, codigo string) (ResultadoTalleres, error) {
	if !validation.CodigoCurso(codigo) {
		return ResultadoTalleres{}, invalido("cursoCodigo invalido")
	}
	var items []domain.Taller
	if s.leerJSON(ctx, cache.TalleresKey(codigo), &items) {
		return ResultadoTalleres{Items: items}, nil
	}

	items, err := s.talleres.ListarTalleres(ctx, codigo)
	if err == nil {
		s.guardarTalleres(ctx, codigo, items)
		return ResultadoTalleres{Items: items}, nil
	}
	if cerr := ctx.Err(); cerr != nil {
		// El llamante cancelo o vencio su plazo: no es una falla de Academix.
		s.avisarTalleres(ctx, codigo, "caller_context", cerr)
		return ResultadoTalleres{}, cerr
	}
	if !errors.Is(err, domain.ErrUnavailable) {
		s.avisarTalleres(ctx, codigo, "not_degradable", err)
		return ResultadoTalleres{}, err
	}

	var copia []domain.Taller
	encontrada := s.leerJSON(ctx, cache.TalleresStaleKey(codigo), &copia)
	s.logger.LogAttrs(ctx, slog.LevelWarn, "Academix fallo, se sirve copia de respaldo",
		correlation.Attr(ctx),
		slog.String("event.category", "integration"),
		slog.String("event.action", "cache_stale_served"),
		slog.String("curso.codigo", codigo),
		slog.Bool("cache.stale_found", encontrada),
		slog.String("error.message", err.Error()),
	)
	if copia == nil {
		copia = []domain.Taller{}
	}
	return ResultadoTalleres{Items: copia, Stale: true}, nil
}

// avisarTalleres registra por que no se degrado (WARN academix_request).
func (s *AcademixService) avisarTalleres(ctx context.Context, codigo, motivo string, err error) {
	s.logger.LogAttrs(ctx, slog.LevelWarn, "Academix fallo sin degradacion",
		correlation.Attr(ctx),
		slog.String("event.category", "integration"),
		slog.String("event.action", "academix_request"),
		slog.String("event.outcome", "failure"),
		slog.String("curso.codigo", codigo),
		slog.String("degradation.skipped_reason", motivo),
		slog.String("error.message", err.Error()),
	)
}

func (s *AcademixService) guardarTalleres(ctx context.Context, codigo string, items []domain.Taller) {
	b, err := json.Marshal(items)
	if err != nil {
		return
	}
	if !s.escribir(ctx, cache.TalleresKey(codigo), b, cache.TalleresTTL) ||
		!s.escribir(ctx, cache.TalleresStaleKey(codigo), b, cache.TalleresStaleTTL) {
		return
	}
	for _, t := range items {
		if !validation.Identificador(t.EventoID) {
			continue
		}
		if !s.escribir(ctx, cache.EventoCursoKey(t.EventoID), []byte(codigo), cache.TalleresStaleTTL) {
			return
		}
	}
}

// SolicitarReserva exige carne (RF-065). Tras el 202 invalida la cache de
// talleres del curso, si se conoce, para que los cupos se refresquen.
func (s *AcademixService) SolicitarReserva(ctx context.Context, usuarioID int64, eventoID, llave string) (domain.SolicitudReserva, error) {
	if !validation.Identificador(eventoID) {
		return domain.SolicitudReserva{}, invalido("eventoId invalido")
	}
	if llave == "" {
		// Sin llave del cliente se genera una: al menos el reintento interno es seguro.
		llave = correlation.New()
	} else if !validation.IdempotencyKey(llave) {
		return domain.SolicitudReserva{}, invalido("Idempotency-Key invalida")
	}
	id, err := s.identidad(ctx, usuarioID)
	if err != nil {
		return domain.SolicitudReserva{}, err
	}

	res, err := s.reservas.SolicitarReserva(ctx, id, eventoID, llave)
	s.auditarReserva(ctx, usuarioID, eventoID, res.TrackingID, err)
	if err != nil {
		return domain.SolicitudReserva{}, err
	}
	if codigo, ok, _ := s.leer(ctx, cache.EventoCursoKey(eventoID)); ok {
		s.borrar(ctx, cache.TalleresKey(string(codigo)))
	}
	return res, nil
}

func (s *AcademixService) auditarReserva(ctx context.Context, usuarioID int64, eventoID, trackingID string, err error) {
	attrs := []slog.Attr{
		correlation.Attr(ctx),
		slog.String("event.category", "audit"),
		slog.String("event.action", "reservation_requested"),
		slog.String("user.id", strconv.FormatInt(usuarioID, 10)),
		slog.String("evento.id", eventoID),
	}
	if err != nil {
		s.logger.LogAttrs(ctx, slog.LevelWarn, "Solicitud de reserva rechazada",
			append(attrs, slog.String("event.outcome", "failure"), slog.String("error.message", err.Error()))...)
		return
	}
	s.logger.LogAttrs(ctx, slog.LevelInfo, "Reserva solicitada",
		append(attrs, slog.String("event.outcome", "success"), slog.String("tracking.id", trackingID))...)
}

func (s *AcademixService) ObtenerReserva(ctx context.Context, usuarioID int64, trackingID string) (domain.Reserva, error) {
	if !validation.Identificador(trackingID) {
		return domain.Reserva{}, invalido("trackingId invalido")
	}
	id, err := s.identidad(ctx, usuarioID)
	if err != nil {
		return domain.Reserva{}, err
	}
	return s.reservas.ObtenerReserva(ctx, id, trackingID)
}

func (s *AcademixService) ListarMisReservas(ctx context.Context, usuarioID int64) ([]domain.Reserva, error) {
	id, err := s.identidad(ctx, usuarioID)
	if err != nil {
		return nil, err
	}
	return s.reservas.ListarReservas(ctx, id)
}

// ListarCertificados no se cachea: el estado cambia con una revocacion.
func (s *AcademixService) ListarCertificados(ctx context.Context, usuarioID int64) ([]domain.Certificado, error) {
	id, err := s.identidad(ctx, usuarioID)
	if err != nil {
		return nil, err
	}
	return s.certificados.ListarCertificados(ctx, id)
}

// DescargarCertificado devuelve el PDF abierto; el handler lo trocea.
func (s *AcademixService) DescargarCertificado(ctx context.Context, usuarioID int64, certificadoID string) (*domain.Archivo, error) {
	if !validation.Identificador(certificadoID) {
		return nil, invalido("certificadoId invalido")
	}
	id, err := s.identidad(ctx, usuarioID)
	if err != nil {
		return nil, err
	}
	return s.certificados.DescargarCertificado(ctx, id, certificadoID)
}

// identidad resuelve el sujeto del JWT desde el perfil del usuarioId
// autenticado (nunca desde el cliente). Sin carne no hay integracion.
func (s *AcademixService) identidad(ctx context.Context, usuarioID int64) (domain.Identidad, error) {
	if !validation.UsuarioID(usuarioID) {
		return domain.Identidad{}, invalido("usuarioId invalido")
	}
	key := cache.PerfilKey(usuarioID)
	var perfil domain.Perfil
	if !s.leerJSON(ctx, key, &perfil) {
		var err error
		perfil, err = s.perfiles.ObtenerPerfil(ctx, usuarioID)
		if err != nil {
			return domain.Identidad{}, err
		}
		// Sin carne no se cachea: el estudiante puede registrarlo y reintentar ya.
		if perfil.Carnet != "" {
			if b, err := json.Marshal(perfil); err == nil {
				s.escribir(ctx, key, b, cache.PerfilTTL)
			}
		}
	}
	if perfil.Carnet == "" {
		return domain.Identidad{}, domain.ErrCarnetRequerido
	}
	return domain.Identidad{Carnet: perfil.Carnet, Correo: perfil.Correo, Nombre: perfil.NombreCompleto}, nil
}

// --- cache tolerante a fallas: un error se registra como WARN y se sigue ---

func (s *AcademixService) leer(ctx context.Context, key string) ([]byte, bool, error) {
	b, ok, err := s.cache.Get(ctx, key)
	if err != nil {
		s.avisarCache(ctx, "get", key, err)
	}
	return b, ok && err == nil, err
}

func (s *AcademixService) leerJSON(ctx context.Context, key string, dst any) bool {
	b, ok, _ := s.leer(ctx, key)
	if !ok {
		return false
	}
	if err := json.Unmarshal(b, dst); err != nil {
		s.avisarCache(ctx, "decode", key, err)
		return false
	}
	return true
}

func (s *AcademixService) escribir(ctx context.Context, key string, b []byte, ttl time.Duration) bool {
	if err := s.cache.Set(ctx, key, b, ttl); err != nil {
		s.avisarCache(ctx, "set", key, err)
		return false
	}
	return true
}

func (s *AcademixService) borrar(ctx context.Context, key string) {
	if err := s.cache.Delete(ctx, key); err != nil {
		s.avisarCache(ctx, "delete", key, err)
	}
}

func (s *AcademixService) avisarCache(ctx context.Context, op, key string, err error) {
	s.logger.LogAttrs(ctx, slog.LevelWarn, "Cache no disponible, se continua sin ella",
		correlation.Attr(ctx),
		slog.String("event.category", "integration"),
		slog.String("cache.operation", op),
		slog.String("cache.key", key),
		slog.String("error.message", err.Error()),
	)
}
