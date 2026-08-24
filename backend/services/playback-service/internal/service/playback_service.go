package service

import (
	"context"
	"fmt"

	"github.com/academica-vod/playback-service/internal/domain"
	"github.com/academica-vod/playback-service/internal/repository"
)

var tiposEventoValidos = map[string]bool{
	"PLAY":  true,
	"PAUSE": true,
	"SEEK":  true,
	"STOP":  true,
}

// PlaybackService depende de las INTERFACES de los repositorios, nunca
// de la implementacion MySQL concreta (DIP) — permite sustituirlas por
// mocks/stubs en pruebas unitarias sin levantar una base de datos real.
type PlaybackService struct {
	eventoRepo     repository.EventoRepository
	checkpointRepo repository.CheckpointRepository
	historialRepo  repository.HistorialRepository
}

func NewPlaybackService(
	eventoRepo repository.EventoRepository,
	checkpointRepo repository.CheckpointRepository,
	historialRepo repository.HistorialRepository,
) *PlaybackService {
	return &PlaybackService{
		eventoRepo:     eventoRepo,
		checkpointRepo: checkpointRepo,
		historialRepo:  historialRepo,
	}
}

func (s *PlaybackService) RegisterEvent(ctx context.Context, evento domain.EventoReproduccion) error {
	if !tiposEventoValidos[evento.TipoEvento] {
		return fmt.Errorf("tipo_evento invalido: %q (valores permitidos: PLAY, PAUSE, SEEK, STOP)", evento.TipoEvento)
	}
	if evento.SegundoActual < 0 {
		return fmt.Errorf("segundo_actual no puede ser negativo")
	}
	return s.eventoRepo.Insert(ctx, evento)
}

func (s *PlaybackService) SaveCheckpoint(ctx context.Context, cp domain.Checkpoint) (int64, error) {
	if cp.SegundoExacto < 0 {
		return 0, fmt.Errorf("segundo_exacto no puede ser negativo")
	}
	if cp.PorcentajeCompletado < 0 || cp.PorcentajeCompletado > 100 {
		return 0, fmt.Errorf("porcentaje_completado debe estar entre 0 y 100")
	}

	checkpointID, err := s.checkpointRepo.Upsert(ctx, cp)
	if err != nil {
		return 0, fmt.Errorf("no se pudo guardar el checkpoint: %w", err)
	}

	// El historial reciente se actualiza siempre que se guarda un
	// checkpoint, para que "Continuar Viendo" refleje la ultima clase vista.
	if err := s.historialRepo.Upsert(ctx, cp.UsuarioID, cp.ClaseID, checkpointID); err != nil {
		return 0, fmt.Errorf("no se pudo actualizar el historial reciente: %w", err)
	}

	return checkpointID, nil
}

func (s *PlaybackService) GetCheckpoint(ctx context.Context, usuarioID, claseID int64) (*domain.Checkpoint, error) {
	return s.checkpointRepo.FindByUsuarioClase(ctx, usuarioID, claseID)
}

func (s *PlaybackService) GetHistorialReciente(ctx context.Context, usuarioID int64, limite int32) ([]domain.HistorialItem, error) {
	return s.historialRepo.FindRecienteByUsuario(ctx, usuarioID, limite)
}
