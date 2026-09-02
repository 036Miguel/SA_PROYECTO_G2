package service

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"testing"

	"github.com/academica-vod/playback-service/internal/domain"
	"github.com/academica-vod/playback-service/internal/repository"
)

type fakeApunteRepository struct {
	guardados  map[string]domain.Apunte
	nextID     int64
	upsertErr  error
	borrados   []string
	listResult []domain.ApunteResumen
}

func newFakeApunteRepository() *fakeApunteRepository {
	return &fakeApunteRepository{guardados: make(map[string]domain.Apunte)}
}

func clave(usuarioID, claseID int64) string { return fmt.Sprintf("%d:%d", usuarioID, claseID) }

func (f *fakeApunteRepository) Upsert(_ context.Context, ap domain.Apunte) (int64, error) {
	if f.upsertErr != nil {
		return 0, f.upsertErr
	}
	k := clave(ap.UsuarioID, ap.ClaseID)
	if existente, ok := f.guardados[k]; ok {
		existente.ContenidoMarkdown = ap.ContenidoMarkdown
		f.guardados[k] = existente
		return existente.ApunteID, nil
	}
	f.nextID++
	ap.ApunteID = f.nextID
	f.guardados[k] = ap
	return ap.ApunteID, nil
}

func (f *fakeApunteRepository) FindByUsuarioClase(_ context.Context, usuarioID, claseID int64) (*domain.Apunte, error) {
	if ap, ok := f.guardados[clave(usuarioID, claseID)]; ok {
		return &ap, nil
	}
	return nil, repository.ErrApunteNotFound
}

func (f *fakeApunteRepository) ListByUsuario(_ context.Context, usuarioID int64, limite int32) ([]domain.ApunteResumen, error) {
	if int(limite) < len(f.listResult) {
		return f.listResult[:limite], nil
	}
	return f.listResult, nil
}

func (f *fakeApunteRepository) DeleteByUsuarioClase(_ context.Context, usuarioID, claseID int64) error {
	k := clave(usuarioID, claseID)
	if _, ok := f.guardados[k]; !ok {
		return repository.ErrApunteNotFound
	}
	delete(f.guardados, k)
	f.borrados = append(f.borrados, k)
	return nil
}

func TestGuardarApunte_CreaYActualiza(t *testing.T) {
	repo := newFakeApunteRepository()
	svc := NewApunteService(repo)

	id1, err := svc.GuardarApunte(context.Background(), 7, 42, "[10:00] Primera version", 3600)
	if err != nil {
		t.Fatalf("no esperaba error al crear: %v", err)
	}

	id2, err := svc.GuardarApunte(context.Background(), 7, 42, "[10:00] Version corregida", 3600)
	if err != nil {
		t.Fatalf("no esperaba error al actualizar: %v", err)
	}
	if id1 != id2 {
		t.Errorf("esperaba el mismo apunte_id (%d), obtuve %d", id1, id2)
	}
	if len(repo.guardados) != 1 {
		t.Errorf("esperaba 1 apunte almacenado, hay %d", len(repo.guardados))
	}
	if got := repo.guardados[clave(7, 42)].ContenidoMarkdown; got != "[10:00] Version corregida" {
		t.Errorf("el contenido no se actualizo, quedo: %q", got)
	}
}

func TestGuardarApunte_Rechazos(t *testing.T) {
	cases := []struct {
		name      string
		usuarioID int64
		claseID   int64
		contenido string
		duracion  int
	}{
		{"contenido vacio", 7, 42, "   ", 3600},
		{"usuario invalido", 0, 42, "texto", 3600},
		{"clase invalida", 7, 0, "texto", 3600},
		{"marca fuera de rango", 7, 42, "[61:00] Fuera de la clase", 3600},
		{"marca mal formada", 7, 42, "[10:99] Marca rota", 3600},
		{"excede el tamano maximo", 7, 42, strings.Repeat("a", MaxApunteBytes+1), 3600},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			repo := newFakeApunteRepository()
			svc := NewApunteService(repo)

			if _, err := svc.GuardarApunte(context.Background(), c.usuarioID, c.claseID, c.contenido, c.duracion); err == nil {
				t.Error("esperaba error, no hubo ninguno")
			}
			if len(repo.guardados) != 0 {
				t.Errorf("no deberia haberse persistido nada, hay %d apuntes", len(repo.guardados))
			}
		})
	}
}

func TestGuardarApunte_DuracionDesconocidaNoLimita(t *testing.T) {
	repo := newFakeApunteRepository()
	svc := NewApunteService(repo)

	if _, err := svc.GuardarApunte(context.Background(), 7, 42, "[999:00] Clase importada por CSV", 0); err != nil {
		t.Errorf("con duracion 0 no deberia aplicarse limite superior, obtuve: %v", err)
	}
}

func TestApunte_AislamientoPorEstudiante(t *testing.T) {
	repo := newFakeApunteRepository()
	svc := NewApunteService(repo)

	if _, err := svc.GuardarApunte(context.Background(), 7, 42, "Apunte de Ana", 3600); err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}

	if _, err := svc.ObtenerApunte(context.Background(), 99, 42); !errors.Is(err, repository.ErrApunteNotFound) {
		t.Errorf("otro usuario no deberia leer el apunte, obtuve: %v", err)
	}
	if err := svc.EliminarApunte(context.Background(), 99, 42); !errors.Is(err, repository.ErrApunteNotFound) {
		t.Errorf("otro usuario no deberia borrar el apunte, obtuve: %v", err)
	}
	if _, err := svc.ObtenerApunte(context.Background(), 7, 42); err != nil {
		t.Errorf("el dueno si deberia poder leerlo, obtuve: %v", err)
	}
}

func TestEliminarApunte_Inexistente(t *testing.T) {
	svc := NewApunteService(newFakeApunteRepository())

	if err := svc.EliminarApunte(context.Background(), 7, 42); !errors.Is(err, repository.ErrApunteNotFound) {
		t.Errorf("esperaba ErrApunteNotFound, obtuve: %v", err)
	}
}

func TestListarMisApuntes_AplicaLimitePorDefecto(t *testing.T) {
	repo := newFakeApunteRepository()
	repo.listResult = make([]domain.ApunteResumen, 30)
	svc := NewApunteService(repo)

	items, err := svc.ListarMisApuntes(context.Background(), 7, 0)
	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if len(items) != LimiteApuntesPorDefecto {
		t.Errorf("esperaba %d items, obtuve %d", LimiteApuntesPorDefecto, len(items))
	}
}
