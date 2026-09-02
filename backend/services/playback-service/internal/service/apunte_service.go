package service

import (
	"context"
	"fmt"
	"strings"

	"github.com/academica-vod/playback-service/internal/domain"
	"github.com/academica-vod/playback-service/internal/repository"
	"github.com/academica-vod/playback-service/internal/validation"
)

const MaxApunteBytes = 64 * 1024

const LimiteApuntesPorDefecto = 20

type ApunteService struct {
	apunteRepo repository.ApunteRepository
}

func NewApunteService(apunteRepo repository.ApunteRepository) *ApunteService {
	return &ApunteService{apunteRepo: apunteRepo}
}

func (s *ApunteService) GuardarApunte(
	ctx context.Context,
	usuarioID, claseID int64,
	contenidoMarkdown string,
	duracionSegundos int,
) (int64, error) {
	if usuarioID <= 0 || claseID <= 0 {
		return 0, fmt.Errorf("usuario_id y clase_id son obligatorios")
	}
	if strings.TrimSpace(contenidoMarkdown) == "" {
		return 0, fmt.Errorf("el apunte no puede estar vacio")
	}
	if len(contenidoMarkdown) > MaxApunteBytes {
		return 0, fmt.Errorf(
			"el apunte excede el tamano maximo permitido (%d KB)",
			MaxApunteBytes/1024,
		)
	}

	if err := validation.ValidateNoteTimestamps(contenidoMarkdown, duracionSegundos); err != nil {
		return 0, err
	}

	apunteID, err := s.apunteRepo.Upsert(ctx, domain.Apunte{
		UsuarioID:         usuarioID,
		ClaseID:           claseID,
		ContenidoMarkdown: contenidoMarkdown,
	})
	if err != nil {
		return 0, fmt.Errorf("no se pudo guardar el apunte: %w", err)
	}

	return apunteID, nil
}

func (s *ApunteService) ObtenerApunte(ctx context.Context, usuarioID, claseID int64) (*domain.Apunte, error) {
	return s.apunteRepo.FindByUsuarioClase(ctx, usuarioID, claseID)
}

func (s *ApunteService) ListarMisApuntes(ctx context.Context, usuarioID int64, limite int32) ([]domain.ApunteResumen, error) {
	if limite <= 0 {
		limite = LimiteApuntesPorDefecto
	}
	return s.apunteRepo.ListByUsuario(ctx, usuarioID, limite)
}

func (s *ApunteService) EliminarApunte(ctx context.Context, usuarioID, claseID int64) error {
	return s.apunteRepo.DeleteByUsuarioClase(ctx, usuarioID, claseID)
}
