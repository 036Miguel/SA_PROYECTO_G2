package service

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/academica-vod/playback-service/internal/domain"
	"github.com/academica-vod/playback-service/internal/repository"
	"github.com/academica-vod/playback-service/internal/validation"
)

type marcarVerificadaCall struct {
	respuestaID int64
	usuarioID   int64
	verificada  bool
}

type fakeForoRepository struct {
	dudas      map[int64]domain.Duda
	respuestas map[int64]domain.Respuesta

	nextDudaID      int64
	nextRespuestaID int64

	crearDudaErr      error
	crearRespuestaErr error
	marcarErr         error

	listarResult  []domain.Duda
	listarClaseID int64

	marcarCalls     []marcarVerificadaCall
	recalcularCalls []int64
	eliminadas      []int64
}

func newFakeForoRepository() *fakeForoRepository {
	return &fakeForoRepository{
		dudas:      make(map[int64]domain.Duda),
		respuestas: make(map[int64]domain.Respuesta),
	}
}

func (f *fakeForoRepository) CrearDuda(_ context.Context, d domain.Duda) (int64, error) {
	if f.crearDudaErr != nil {
		return 0, f.crearDudaErr
	}
	f.nextDudaID++
	d.DudaID = f.nextDudaID
	f.dudas[d.DudaID] = d
	return d.DudaID, nil
}

func (f *fakeForoRepository) ListarDudasPorClase(_ context.Context, claseID int64) ([]domain.Duda, error) {
	f.listarClaseID = claseID
	return f.listarResult, nil
}

func (f *fakeForoRepository) ObtenerDuda(_ context.Context, dudaID int64) (*domain.Duda, error) {
	if d, ok := f.dudas[dudaID]; ok {
		return &d, nil
	}
	return nil, repository.ErrDudaNotFound
}

func (f *fakeForoRepository) CrearRespuesta(_ context.Context, r domain.Respuesta) (int64, error) {
	if f.crearRespuestaErr != nil {
		return 0, f.crearRespuestaErr
	}
	f.nextRespuestaID++
	r.RespuestaID = f.nextRespuestaID
	f.respuestas[r.RespuestaID] = r
	return r.RespuestaID, nil
}

func (f *fakeForoRepository) ObtenerRespuesta(_ context.Context, respuestaID int64) (*domain.Respuesta, error) {
	if r, ok := f.respuestas[respuestaID]; ok {
		return &r, nil
	}
	return nil, repository.ErrRespuestaNotFound
}

func (f *fakeForoRepository) MarcarRespuestaVerificada(_ context.Context, respuestaID, verificadaPorUsuarioID int64, verificada bool) error {
	if f.marcarErr != nil {
		return f.marcarErr
	}
	f.marcarCalls = append(f.marcarCalls, marcarVerificadaCall{
		respuestaID: respuestaID,
		usuarioID:   verificadaPorUsuarioID,
		verificada:  verificada,
	})
	return nil
}

func (f *fakeForoRepository) RecalcularResuelta(_ context.Context, dudaID int64) error {
	f.recalcularCalls = append(f.recalcularCalls, dudaID)
	return nil
}

func (f *fakeForoRepository) EliminarDuda(_ context.Context, dudaID int64) error {
	delete(f.dudas, dudaID)
	f.eliminadas = append(f.eliminadas, dudaID)
	return nil
}

// ---------- CrearDuda ----------

func TestCrearDuda_CaminoFeliz(t *testing.T) {
	repo := newFakeForoRepository()
	svc := NewForoService(repo)

	dudaID, err := svc.CrearDuda(context.Background(), 7, 42, 930, "  Por que se usa un mutex aqui?  ", 3600)
	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if dudaID != 1 {
		t.Errorf("esperaba duda_id 1, obtuve %d", dudaID)
	}

	guardada, ok := repo.dudas[dudaID]
	if !ok {
		t.Fatal("la duda no quedo persistida")
	}
	// El servicio aplica TrimSpace antes de guardar.
	if guardada.Cuerpo != "Por que se usa un mutex aqui?" {
		t.Errorf("el cuerpo no se recorto, quedo: %q", guardada.Cuerpo)
	}
	if guardada.AutorUsuarioID != 7 || guardada.ClaseID != 42 || guardada.SegundoVideo != 930 {
		t.Errorf("campos mal mapeados: %+v", guardada)
	}
}

func TestCrearDuda_Rechazos(t *testing.T) {
	cuerpoValido := "Duda valida"

	cases := []struct {
		name      string
		usuarioID int64
		claseID   int64
		segundo   int32
		cuerpo    string
		duracion  int
	}{
		{"usuario invalido", 0, 42, 100, cuerpoValido, 3600},
		{"usuario negativo", -1, 42, 100, cuerpoValido, 3600},
		{"clase invalida", 7, 0, 100, cuerpoValido, 3600},
		{"cuerpo vacio", 7, 42, 100, "", 3600},
		{"cuerpo solo espacios", 7, 42, 100, "     ", 3600},
		{"cuerpo excede el maximo", 7, 42, 100, strings.Repeat("a", validation.MaxCuerpoDudaBytes+1), 3600},
		{"segundo negativo", 7, 42, -1, cuerpoValido, 3600},
		{"segundo por encima de la duracion", 7, 42, 3601, cuerpoValido, 3600},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			repo := newFakeForoRepository()
			svc := NewForoService(repo)

			if _, err := svc.CrearDuda(context.Background(), c.usuarioID, c.claseID, c.segundo, c.cuerpo, c.duracion); err == nil {
				t.Error("esperaba error, no hubo ninguno")
			}
			if len(repo.dudas) != 0 {
				t.Errorf("no deberia haberse persistido nada, hay %d dudas", len(repo.dudas))
			}
		})
	}
}

func TestCrearDuda_AceptaLosLimites(t *testing.T) {
	cases := []struct {
		name     string
		segundo  int32
		cuerpo   string
		duracion int
	}{
		{"cuerpo exactamente en el maximo", 100, strings.Repeat("a", validation.MaxCuerpoDudaBytes), 3600},
		{"segundo igual a la duracion", 3600, "Duda al final", 3600},
		{"segundo cero", 0, "Duda al inicio", 3600},
		{"duracion desconocida no limita", 999999, "Clase importada por CSV", 0},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			repo := newFakeForoRepository()
			svc := NewForoService(repo)

			if _, err := svc.CrearDuda(context.Background(), 7, 42, c.segundo, c.cuerpo, c.duracion); err != nil {
				t.Errorf("no esperaba error, obtuve: %v", err)
			}
			if len(repo.dudas) != 1 {
				t.Errorf("esperaba 1 duda persistida, hay %d", len(repo.dudas))
			}
		})
	}
}

func TestCrearDuda_PropagaErrorDelRepositorio(t *testing.T) {
	repo := newFakeForoRepository()
	repo.crearDudaErr = errors.New("fallo de base de datos")
	svc := NewForoService(repo)

	if _, err := svc.CrearDuda(context.Background(), 7, 42, 100, "Duda", 3600); err == nil {
		t.Error("esperaba que el error del repositorio se propagara")
	}
}

// ---------- ListarDudasPorClase ----------

func TestListarDudasPorClase_RechazaClaseInvalida(t *testing.T) {
	svc := NewForoService(newFakeForoRepository())

	for _, claseID := range []int64{0, -1} {
		if _, err := svc.ListarDudasPorClase(context.Background(), claseID); err == nil {
			t.Errorf("clase_id %d deberia rechazarse", claseID)
		}
	}
}

func TestListarDudasPorClase_DelegaAlRepositorio(t *testing.T) {
	repo := newFakeForoRepository()
	repo.listarResult = []domain.Duda{
		{DudaID: 1, SegundoVideo: 30},
		{DudaID: 2, SegundoVideo: 900},
	}
	svc := NewForoService(repo)

	items, err := svc.ListarDudasPorClase(context.Background(), 42)
	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if len(items) != 2 {
		t.Errorf("esperaba 2 dudas, obtuve %d", len(items))
	}
	if repo.listarClaseID != 42 {
		t.Errorf("esperaba que consultara la clase 42, consulto la %d", repo.listarClaseID)
	}
}

// ---------- ResponderDuda ----------

func TestResponderDuda_CaminoFeliz(t *testing.T) {
	repo := newFakeForoRepository()
	repo.dudas[5] = domain.Duda{DudaID: 5, ClaseID: 42, AutorUsuarioID: 7}
	svc := NewForoService(repo)

	respuestaID, err := svc.ResponderDuda(context.Background(), 9, 5, "  Porque protege el mapa compartido.  ")
	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}

	guardada, ok := repo.respuestas[respuestaID]
	if !ok {
		t.Fatal("la respuesta no quedo persistida")
	}
	if guardada.Cuerpo != "Porque protege el mapa compartido." {
		t.Errorf("el cuerpo no se recorto, quedo: %q", guardada.Cuerpo)
	}
	if guardada.DudaID != 5 || guardada.AutorUsuarioID != 9 {
		t.Errorf("campos mal mapeados: %+v", guardada)
	}
	if guardada.EsRespuestaVerificada {
		t.Error("una respuesta nueva no deberia venir marcada como verificada")
	}
}

func TestResponderDuda_Rechazos(t *testing.T) {
	cases := []struct {
		name      string
		usuarioID int64
		dudaID    int64
		cuerpo    string
	}{
		{"usuario invalido", 0, 5, "Respuesta"},
		{"duda invalida", 9, 0, "Respuesta"},
		{"cuerpo vacio", 9, 5, ""},
		{"cuerpo solo espacios", 9, 5, "   "},
		{"cuerpo excede el maximo", 9, 5, strings.Repeat("a", validation.MaxCuerpoDudaBytes+1)},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			repo := newFakeForoRepository()
			repo.dudas[5] = domain.Duda{DudaID: 5}
			svc := NewForoService(repo)

			if _, err := svc.ResponderDuda(context.Background(), c.usuarioID, c.dudaID, c.cuerpo); err == nil {
				t.Error("esperaba error, no hubo ninguno")
			}
			if len(repo.respuestas) != 0 {
				t.Errorf("no deberia haberse persistido nada, hay %d respuestas", len(repo.respuestas))
			}
		})
	}
}

func TestResponderDuda_PropagaDudaInexistente(t *testing.T) {
	repo := newFakeForoRepository()
	svc := NewForoService(repo)

	_, err := svc.ResponderDuda(context.Background(), 9, 404, "Respuesta a una duda que no existe")
	if !errors.Is(err, repository.ErrDudaNotFound) {
		t.Errorf("esperaba ErrDudaNotFound, obtuve: %v", err)
	}
	if len(repo.respuestas) != 0 {
		t.Error("no deberia crearse una respuesta huerfana")
	}
}

// ---------- MarcarRespuestaVerificada ----------
func TestMarcarRespuestaVerificada_RecalculaLaDudaDeLaRespuesta(t *testing.T) {
	repo := newFakeForoRepository()
	repo.dudas[5] = domain.Duda{DudaID: 5}
	repo.dudas[8] = domain.Duda{DudaID: 8}
	repo.respuestas[77] = domain.Respuesta{RespuestaID: 77, DudaID: 8}
	svc := NewForoService(repo)

	if err := svc.MarcarRespuestaVerificada(context.Background(), 3, 77, true); err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}

	if len(repo.marcarCalls) != 1 {
		t.Fatalf("esperaba 1 llamada a MarcarRespuestaVerificada, hubo %d", len(repo.marcarCalls))
	}
	llamada := repo.marcarCalls[0]
	if llamada.respuestaID != 77 || llamada.usuarioID != 3 || !llamada.verificada {
		t.Errorf("la marca se aplico con datos incorrectos: %+v", llamada)
	}

	if len(repo.recalcularCalls) != 1 {
		t.Fatalf("esperaba 1 recalculo, hubo %d", len(repo.recalcularCalls))
	}
	if repo.recalcularCalls[0] != 8 {
		t.Errorf("esperaba recalcular la duda 8 (la de la respuesta), recalculo la %d", repo.recalcularCalls[0])
	}
}

func TestMarcarRespuestaVerificada_DesmarcarTambienRecalcula(t *testing.T) {
	repo := newFakeForoRepository()
	repo.respuestas[77] = domain.Respuesta{RespuestaID: 77, DudaID: 8, EsRespuestaVerificada: true}
	svc := NewForoService(repo)

	if err := svc.MarcarRespuestaVerificada(context.Background(), 3, 77, false); err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if len(repo.marcarCalls) != 1 || repo.marcarCalls[0].verificada {
		t.Errorf("esperaba una desmarca, obtuve: %+v", repo.marcarCalls)
	}
	if len(repo.recalcularCalls) != 1 || repo.recalcularCalls[0] != 8 {
		t.Errorf("esperaba recalcular la duda 8, obtuve: %v", repo.recalcularCalls)
	}
}

func TestMarcarRespuestaVerificada_RespuestaInexistente(t *testing.T) {
	repo := newFakeForoRepository()
	svc := NewForoService(repo)

	err := svc.MarcarRespuestaVerificada(context.Background(), 3, 404, true)
	if !errors.Is(err, repository.ErrRespuestaNotFound) {
		t.Errorf("esperaba ErrRespuestaNotFound, obtuve: %v", err)
	}
	if len(repo.marcarCalls) != 0 || len(repo.recalcularCalls) != 0 {
		t.Error("no deberia haberse marcado ni recalculado nada")
	}
}

func TestMarcarRespuestaVerificada_RechazaIdsInvalidos(t *testing.T) {
	cases := []struct {
		name        string
		usuarioID   int64
		respuestaID int64
	}{
		{"usuario invalido", 0, 77},
		{"respuesta invalida", 3, 0},
		{"ambos invalidos", 0, 0},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			repo := newFakeForoRepository()
			svc := NewForoService(repo)

			if err := svc.MarcarRespuestaVerificada(context.Background(), c.usuarioID, c.respuestaID, true); err == nil {
				t.Error("esperaba error, no hubo ninguno")
			}
			if len(repo.marcarCalls) != 0 {
				t.Error("no deberia haberse aplicado la marca")
			}
		})
	}
}

func TestMarcarRespuestaVerificada_NoValidaSeccionEnElServicio(t *testing.T) {
	repo := newFakeForoRepository()
	repo.respuestas[77] = domain.Respuesta{RespuestaID: 77, DudaID: 8}
	svc := NewForoService(repo)
	if err := svc.MarcarRespuestaVerificada(context.Background(), 99999, 77, true); err != nil {
		t.Errorf("el servicio no filtra por seccion, no deberia fallar aqui: %v", err)
	}
}

// ---------- EliminarDuda ----------

func TestEliminarDuda_SoloElAutor(t *testing.T) {
	repo := newFakeForoRepository()
	repo.dudas[5] = domain.Duda{DudaID: 5, AutorUsuarioID: 7}
	svc := NewForoService(repo)

	if err := svc.EliminarDuda(context.Background(), 99, 5); err == nil {
		t.Error("un usuario que no es el autor no deberia poder eliminar la duda")
	}
	if len(repo.eliminadas) != 0 {
		t.Error("no deberia haberse eliminado nada")
	}
	if err := svc.EliminarDuda(context.Background(), 7, 5); err != nil {
		t.Errorf("el autor deberia poder eliminar su duda, obtuve: %v", err)
	}
	if len(repo.eliminadas) != 1 || repo.eliminadas[0] != 5 {
		t.Errorf("esperaba que se eliminara la duda 5, obtuve: %v", repo.eliminadas)
	}
}

func TestEliminarDuda_DudaInexistente(t *testing.T) {
	repo := newFakeForoRepository()
	svc := NewForoService(repo)

	err := svc.EliminarDuda(context.Background(), 7, 404)
	if !errors.Is(err, repository.ErrDudaNotFound) {
		t.Errorf("esperaba ErrDudaNotFound, obtuve: %v", err)
	}
}

func TestEliminarDuda_RechazaIdsInvalidos(t *testing.T) {
	cases := []struct {
		name      string
		usuarioID int64
		dudaID    int64
	}{
		{"usuario invalido", 0, 5},
		{"duda invalida", 7, 0},
		{"ambos invalidos", 0, 0},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			repo := newFakeForoRepository()
			repo.dudas[5] = domain.Duda{DudaID: 5, AutorUsuarioID: 7}
			svc := NewForoService(repo)

			if err := svc.EliminarDuda(context.Background(), c.usuarioID, c.dudaID); err == nil {
				t.Error("esperaba error, no hubo ninguno")
			}
			if len(repo.eliminadas) != 0 {
				t.Error("no deberia haberse eliminado nada")
			}
		})
	}
}
