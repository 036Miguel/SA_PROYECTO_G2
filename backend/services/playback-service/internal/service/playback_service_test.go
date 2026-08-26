package service

import (
	"context"
	"errors"
	"fmt"
	"testing"

	"github.com/academica-vod/playback-service/internal/domain"
	"github.com/academica-vod/playback-service/internal/repository"
)

// Fakes de las 3 interfaces de repositorio (DIP) — permiten probar
// PlaybackService sin levantar MySQL real.

type fakeEventoRepository struct {
	insertados []domain.EventoReproduccion
	err        error
}

func (f *fakeEventoRepository) Insert(_ context.Context, evento domain.EventoReproduccion) error {
	if f.err != nil {
		return f.err
	}
	f.insertados = append(f.insertados, evento)
	return nil
}

type fakeCheckpointRepository struct {
	upsertCalls []domain.Checkpoint
	upsertErr   error
	nextID      int64
	existentes  map[string]*domain.Checkpoint
}

func newFakeCheckpointRepository() *fakeCheckpointRepository {
	return &fakeCheckpointRepository{existentes: make(map[string]*domain.Checkpoint)}
}

func (f *fakeCheckpointRepository) Upsert(_ context.Context, cp domain.Checkpoint) (int64, error) {
	if f.upsertErr != nil {
		return 0, f.upsertErr
	}
	f.upsertCalls = append(f.upsertCalls, cp)
	f.nextID++
	return f.nextID, nil
}

func (f *fakeCheckpointRepository) FindByUsuarioClase(_ context.Context, usuarioID, claseID int64) (*domain.Checkpoint, error) {
	if cp, ok := f.existentes[fmt.Sprintf("%d:%d", usuarioID, claseID)]; ok {
		return cp, nil
	}
	return nil, repository.ErrCheckpointNotFound
}

type historialUpsertCall struct {
	usuarioID, claseID, checkpointID int64
}

type fakeHistorialRepository struct {
	upsertCalls []historialUpsertCall
	upsertErr   error
	items       []domain.HistorialItem
}

func (f *fakeHistorialRepository) Upsert(_ context.Context, usuarioID, claseID, checkpointID int64) error {
	if f.upsertErr != nil {
		return f.upsertErr
	}
	f.upsertCalls = append(f.upsertCalls, historialUpsertCall{usuarioID, claseID, checkpointID})
	return nil
}

func (f *fakeHistorialRepository) FindRecienteByUsuario(_ context.Context, _ int64, _ int32) ([]domain.HistorialItem, error) {
	return f.items, nil
}

func TestRegisterEvent_AceptaTiposValidos(t *testing.T) {
	for _, tipo := range []string{"PLAY", "PAUSE", "SEEK", "STOP"} {
		eventoRepo := &fakeEventoRepository{}
		svc := NewPlaybackService(eventoRepo, newFakeCheckpointRepository(), &fakeHistorialRepository{})

		err := svc.RegisterEvent(context.Background(), domain.EventoReproduccion{
			UsuarioID: 1, ClaseID: 10, TipoEvento: tipo, SegundoActual: 30,
		})

		if err != nil {
			t.Errorf("tipo %q deberia ser valido, obtuve error: %v", tipo, err)
		}
		if len(eventoRepo.insertados) != 1 {
			t.Errorf("tipo %q: esperaba 1 evento insertado, obtuve %d", tipo, len(eventoRepo.insertados))
		}
	}
}

func TestRegisterEvent_RechazaTipoInvalido(t *testing.T) {
	eventoRepo := &fakeEventoRepository{}
	svc := NewPlaybackService(eventoRepo, newFakeCheckpointRepository(), &fakeHistorialRepository{})

	err := svc.RegisterEvent(context.Background(), domain.EventoReproduccion{
		UsuarioID: 1, ClaseID: 10, TipoEvento: "REWIND", SegundoActual: 30,
	})

	if err == nil {
		t.Fatal("esperaba error por tipo_evento invalido, no hubo ninguno")
	}
	if len(eventoRepo.insertados) != 0 {
		t.Error("no deberia haber insertado nada con un tipo_evento invalido")
	}
}

func TestRegisterEvent_RechazaSegundoNegativo(t *testing.T) {
	eventoRepo := &fakeEventoRepository{}
	svc := NewPlaybackService(eventoRepo, newFakeCheckpointRepository(), &fakeHistorialRepository{})

	err := svc.RegisterEvent(context.Background(), domain.EventoReproduccion{
		UsuarioID: 1, ClaseID: 10, TipoEvento: "PLAY", SegundoActual: -1,
	})

	if err == nil {
		t.Fatal("esperaba error por segundo_actual negativo, no hubo ninguno")
	}
}

func TestSaveCheckpoint_RechazaSegundoNegativo(t *testing.T) {
	svc := NewPlaybackService(&fakeEventoRepository{}, newFakeCheckpointRepository(), &fakeHistorialRepository{})

	_, err := svc.SaveCheckpoint(context.Background(), domain.Checkpoint{
		UsuarioID: 1, ClaseID: 10, SegundoExacto: -5, PorcentajeCompletado: 50,
	})

	if err == nil {
		t.Fatal("esperaba error por segundo_exacto negativo, no hubo ninguno")
	}
}

func TestSaveCheckpoint_RechazaPorcentajeFueraDeRango(t *testing.T) {
	cases := []float64{-0.1, 100.1, 200, -50}
	for _, porcentaje := range cases {
		svc := NewPlaybackService(&fakeEventoRepository{}, newFakeCheckpointRepository(), &fakeHistorialRepository{})
		_, err := svc.SaveCheckpoint(context.Background(), domain.Checkpoint{
			UsuarioID: 1, ClaseID: 10, SegundoExacto: 30, PorcentajeCompletado: porcentaje,
		})
		if err == nil {
			t.Errorf("porcentaje %v deberia ser rechazado, no hubo error", porcentaje)
		}
	}
}

func TestSaveCheckpoint_AceptaLimitesDeRango(t *testing.T) {
	for _, porcentaje := range []float64{0, 100} {
		checkpointRepo := newFakeCheckpointRepository()
		svc := NewPlaybackService(&fakeEventoRepository{}, checkpointRepo, &fakeHistorialRepository{})

		id, err := svc.SaveCheckpoint(context.Background(), domain.Checkpoint{
			UsuarioID: 1, ClaseID: 10, SegundoExacto: 30, PorcentajeCompletado: porcentaje,
		})

		if err != nil {
			t.Errorf("porcentaje %v deberia ser valido, obtuve error: %v", porcentaje, err)
		}
		if id == 0 {
			t.Errorf("porcentaje %v: esperaba un checkpointID distinto de 0", porcentaje)
		}
	}
}

func TestSaveCheckpoint_ActualizaHistorialTrasGuardarElCheckpoint(t *testing.T) {
	checkpointRepo := newFakeCheckpointRepository()
	historialRepo := &fakeHistorialRepository{}
	svc := NewPlaybackService(&fakeEventoRepository{}, checkpointRepo, historialRepo)

	checkpointID, err := svc.SaveCheckpoint(context.Background(), domain.Checkpoint{
		UsuarioID: 7, ClaseID: 42, SegundoExacto: 120, PorcentajeCompletado: 55.5,
	})
	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}

	if len(historialRepo.upsertCalls) != 1 {
		t.Fatalf("esperaba 1 actualizacion de historial, obtuve %d", len(historialRepo.upsertCalls))
	}
	llamada := historialRepo.upsertCalls[0]
	if llamada.usuarioID != 7 || llamada.claseID != 42 || llamada.checkpointID != checkpointID {
		t.Errorf("historial actualizado con datos incorrectos: %+v (checkpointID esperado %d)", llamada, checkpointID)
	}
}

func TestSaveCheckpoint_NoActualizaHistorialSiFallaElCheckpoint(t *testing.T) {
	checkpointRepo := newFakeCheckpointRepository()
	checkpointRepo.upsertErr = errors.New("fallo de conexion simulado")
	historialRepo := &fakeHistorialRepository{}
	svc := NewPlaybackService(&fakeEventoRepository{}, checkpointRepo, historialRepo)

	_, err := svc.SaveCheckpoint(context.Background(), domain.Checkpoint{
		UsuarioID: 1, ClaseID: 10, SegundoExacto: 30, PorcentajeCompletado: 50,
	})

	if err == nil {
		t.Fatal("esperaba que el error del repositorio de checkpoints se propagara")
	}
	if len(historialRepo.upsertCalls) != 0 {
		t.Error("no deberia haber tocado el historial si el checkpoint fallo")
	}
}

func TestGetCheckpoint_PropagaNoEncontrado(t *testing.T) {
	svc := NewPlaybackService(&fakeEventoRepository{}, newFakeCheckpointRepository(), &fakeHistorialRepository{})

	_, err := svc.GetCheckpoint(context.Background(), 1, 999)

	if !errors.Is(err, repository.ErrCheckpointNotFound) {
		t.Errorf("esperaba ErrCheckpointNotFound, obtuve: %v", err)
	}
}

func TestGetCheckpoint_DevuelveElCheckpointExistente(t *testing.T) {
	checkpointRepo := newFakeCheckpointRepository()
	esperado := &domain.Checkpoint{CheckpointID: 5, UsuarioID: 1, ClaseID: 10, SegundoExacto: 200}
	checkpointRepo.existentes["1:10"] = esperado

	svc := NewPlaybackService(&fakeEventoRepository{}, checkpointRepo, &fakeHistorialRepository{})
	cp, err := svc.GetCheckpoint(context.Background(), 1, 10)

	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if cp.SegundoExacto != 200 {
		t.Errorf("esperaba segundo_exacto=200, obtuve %d", cp.SegundoExacto)
	}
}

func TestGetHistorialReciente_DelegaAlRepositorio(t *testing.T) {
	historialRepo := &fakeHistorialRepository{
		items: []domain.HistorialItem{{ClaseID: 1}, {ClaseID: 2}},
	}
	svc := NewPlaybackService(&fakeEventoRepository{}, newFakeCheckpointRepository(), historialRepo)

	items, err := svc.GetHistorialReciente(context.Background(), 1, 10)

	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if len(items) != 2 {
		t.Errorf("esperaba 2 items del historial, obtuve %d", len(items))
	}
}
