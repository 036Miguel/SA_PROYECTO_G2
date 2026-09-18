package service

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"testing"

	"github.com/academica-vod/playback-service/internal/domain"
	"github.com/academica-vod/playback-service/internal/repository"
	"github.com/academica-vod/playback-service/internal/validation"
)

type agregarItemCall struct {
	playlistID int64
	claseID    int64
	orden      int32
}

type reemplazarOrdenCall struct {
	playlistID int64
	claseIDs   []int64
}

type fakePlaylistRepository struct {
	playlists map[int64]*domain.Playlist
	nextID    int64

	slugsDuplicados int
	crearErr        error

	slugsIntentados []string
	agregarCalls    []agregarItemCall
	reemplazoCalls  []reemplazarOrdenCall
	eliminadas      []int64
	listarUsuarioID int64
	listarClaseID   int64
}

func newFakePlaylistRepository() *fakePlaylistRepository {
	return &fakePlaylistRepository{playlists: make(map[int64]*domain.Playlist)}
}

func (f *fakePlaylistRepository) sembrar(id, usuarioID int64, esPublica bool, slug string, claseIDs ...int64) {
	p := &domain.Playlist{
		PlaylistID:  id,
		UsuarioID:   usuarioID,
		Nombre:      "Playlist sembrada",
		EsPublica:   esPublica,
		SlugPublico: slug,
		Items:       make([]domain.PlaylistItem, 0, len(claseIDs)),
	}
	for i, c := range claseIDs {
		p.Items = append(p.Items, domain.PlaylistItem{ClaseID: c, Orden: int32(i + 1)})
	}
	f.playlists[id] = p
	if id > f.nextID {
		f.nextID = id
	}
}

func (f *fakePlaylistRepository) CrearPlaylist(_ context.Context, p domain.Playlist) (int64, error) {
	if f.crearErr != nil {
		return 0, f.crearErr
	}
	f.slugsIntentados = append(f.slugsIntentados, p.SlugPublico)
	if f.slugsDuplicados > 0 {
		f.slugsDuplicados--
		return 0, repository.ErrSlugDuplicado
	}
	f.nextID++
	p.PlaylistID = f.nextID
	f.playlists[p.PlaylistID] = &p
	return p.PlaylistID, nil
}

func (f *fakePlaylistRepository) copia(p *domain.Playlist) *domain.Playlist {
	c := *p
	c.Items = append([]domain.PlaylistItem(nil), p.Items...)
	return &c
}

func (f *fakePlaylistRepository) ObtenerPlaylist(_ context.Context, playlistID int64) (*domain.Playlist, error) {
	if p, ok := f.playlists[playlistID]; ok {
		return f.copia(p), nil
	}
	return nil, repository.ErrPlaylistNotFound
}

func (f *fakePlaylistRepository) ObtenerPlaylistPorSlug(_ context.Context, slug string) (*domain.Playlist, error) {
	for _, p := range f.playlists {
		if p.SlugPublico == slug {
			return f.copia(p), nil
		}
	}
	return nil, repository.ErrPlaylistNotFound
}

func (f *fakePlaylistRepository) ListarPorUsuario(_ context.Context, usuarioID, claseID int64) ([]domain.Playlist, error) {
	f.listarUsuarioID = usuarioID
	f.listarClaseID = claseID
	items := make([]domain.Playlist, 0)
	for _, p := range f.playlists {
		if p.UsuarioID != usuarioID {
			continue
		}
		c := *f.copia(p)
		c.TotalClases = int32(len(p.Items))
		c.ContieneClase = claseID > 0 && contieneClase(p.Items, claseID)
		items = append(items, c)
	}
	return items, nil
}

func (f *fakePlaylistRepository) ActualizarPlaylist(_ context.Context, p domain.Playlist) error {
	f.slugsIntentados = append(f.slugsIntentados, p.SlugPublico)
	if f.slugsDuplicados > 0 {
		f.slugsDuplicados--
		return repository.ErrSlugDuplicado
	}
	f.playlists[p.PlaylistID] = f.copia(&p)
	return nil
}

func (f *fakePlaylistRepository) EliminarPlaylist(_ context.Context, playlistID int64) error {
	delete(f.playlists, playlistID)
	f.eliminadas = append(f.eliminadas, playlistID)
	return nil
}

func (f *fakePlaylistRepository) AgregarItem(_ context.Context, playlistID, claseID int64, orden int32) error {
	f.agregarCalls = append(f.agregarCalls, agregarItemCall{playlistID, claseID, orden})
	p := f.playlists[playlistID]
	p.Items = append(p.Items, domain.PlaylistItem{ClaseID: claseID, Orden: orden})
	return nil
}

func (f *fakePlaylistRepository) ReemplazarOrden(_ context.Context, playlistID int64, claseIDs []int64) error {
	f.reemplazoCalls = append(f.reemplazoCalls, reemplazarOrdenCall{playlistID, append([]int64(nil), claseIDs...)})
	p := f.playlists[playlistID]
	p.Items = make([]domain.PlaylistItem, 0, len(claseIDs))
	for i, c := range claseIDs {
		p.Items = append(p.Items, domain.PlaylistItem{ClaseID: c, Orden: int32(i + 1)})
	}
	return nil
}

func servicioConSufijos(repo repository.PlaylistRepository, sufijos ...string) *PlaylistService {
	svc := NewPlaylistService(repo)
	i := 0
	svc.nuevoSufijo = func() string {
		s := sufijos[i%len(sufijos)]
		i++
		return s
	}
	return svc
}

func TestCrearPlaylist_PrivadaNoGeneraSlug(t *testing.T) {
	repo := newFakePlaylistRepository()
	svc := servicioConSufijos(repo, "aaaaaa")

	p, err := svc.CrearPlaylist(context.Background(), 7, "  Repaso Parcial 1  ", "  Para el examen  ", false)
	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if p.PlaylistID != 1 {
		t.Errorf("esperaba playlist_id 1, obtuve %d", p.PlaylistID)
	}
	if p.SlugPublico != "" {
		t.Errorf("una playlist privada no deberia tener slug, tiene %q", p.SlugPublico)
	}

	guardada := repo.playlists[p.PlaylistID]
	if guardada.Nombre != "Repaso Parcial 1" || guardada.Descripcion != "Para el examen" {
		t.Errorf("nombre y descripcion deberian llegar recortados: %+v", guardada)
	}
	if guardada.UsuarioID != 7 || guardada.EsPublica {
		t.Errorf("campos mal mapeados: %+v", guardada)
	}
}

func TestCrearPlaylist_PublicaGeneraSlug(t *testing.T) {
	repo := newFakePlaylistRepository()
	svc := servicioConSufijos(repo, "abc123")

	p, err := svc.CrearPlaylist(context.Background(), 7, "Guía de Laboratorio 4", "", true)
	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if p.SlugPublico != "guia-de-laboratorio-4-abc123" {
		t.Errorf("slug inesperado: %q", p.SlugPublico)
	}
	if repo.playlists[p.PlaylistID].SlugPublico != p.SlugPublico {
		t.Error("el slug devuelto no coincide con el persistido")
	}
}

func TestCrearPlaylist_ReintentaSiElSlugColisiona(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.slugsDuplicados = 1
	svc := servicioConSufijos(repo, "aaaaaa", "bbbbbb")

	p, err := svc.CrearPlaylist(context.Background(), 7, "Repaso", "", true)
	if err != nil {
		t.Fatalf("una colision de slug deberia reintentarse, obtuve: %v", err)
	}
	want := []string{"repaso-aaaaaa", "repaso-bbbbbb"}
	if !reflect.DeepEqual(repo.slugsIntentados, want) {
		t.Errorf("esperaba los intentos %v, obtuve %v", want, repo.slugsIntentados)
	}
	if p.SlugPublico != "repaso-bbbbbb" {
		t.Errorf("deberia quedar el slug del segundo intento, quedo %q", p.SlugPublico)
	}
}

func TestCrearPlaylist_DesisteTrasVariasColisiones(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.slugsDuplicados = 99
	svc := servicioConSufijos(repo, "aaaaaa")

	if _, err := svc.CrearPlaylist(context.Background(), 7, "Repaso", "", true); err == nil {
		t.Fatal("esperaba error tras agotar los reintentos")
	}
	if len(repo.slugsIntentados) != maxIntentosSlug {
		t.Errorf("esperaba %d intentos, hubo %d", maxIntentosSlug, len(repo.slugsIntentados))
	}
}

func TestCrearPlaylist_Rechazos(t *testing.T) {
	cases := []struct {
		name        string
		usuarioID   int64
		nombre      string
		descripcion string
	}{
		{"usuario invalido", 0, "Repaso", ""},
		{"usuario negativo", -1, "Repaso", ""},
		{"nombre vacio", 7, "", ""},
		{"nombre solo espacios", 7, "    ", ""},
		{"nombre excede el maximo", 7, strings.Repeat("a", validation.MaxNombrePlaylist+1), ""},
		{"descripcion excede el maximo", 7, "Repaso", strings.Repeat("b", validation.MaxDescripcionPlaylist+1)},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			repo := newFakePlaylistRepository()
			svc := servicioConSufijos(repo, "aaaaaa")

			if _, err := svc.CrearPlaylist(context.Background(), c.usuarioID, c.nombre, c.descripcion, true); err == nil {
				t.Error("esperaba error, no hubo ninguno")
			}
			if len(repo.playlists) != 0 {
				t.Errorf("no deberia haberse persistido nada, hay %d playlists", len(repo.playlists))
			}
		})
	}
}

func TestCrearPlaylist_PropagaErrorDelRepositorio(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.crearErr = errors.New("fallo de base de datos")
	svc := servicioConSufijos(repo, "aaaaaa")

	if _, err := svc.CrearPlaylist(context.Background(), 7, "Repaso", "", false); err == nil {
		t.Error("esperaba que el error del repositorio se propagara")
	}
}

func TestObtenerPlaylist_SoloElDueno(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10, 20)
	svc := servicioConSufijos(repo, "aaaaaa")

	p, err := svc.ObtenerPlaylist(context.Background(), 7, 5)
	if err != nil {
		t.Fatalf("el dueno deberia poder verla: %v", err)
	}
	if len(p.Items) != 2 {
		t.Errorf("esperaba 2 clases, obtuve %d", len(p.Items))
	}
}

func TestObtenerPlaylist_AjenaEInexistenteSonIndistinguibles(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10)
	svc := servicioConSufijos(repo, "aaaaaa")

	_, errAjena := svc.ObtenerPlaylist(context.Background(), 99, 5)
	_, errInexistente := svc.ObtenerPlaylist(context.Background(), 99, 404)

	if !errors.Is(errAjena, repository.ErrPlaylistNotFound) {
		t.Errorf("playlist ajena: esperaba ErrPlaylistNotFound, obtuve %v", errAjena)
	}
	if !errors.Is(errInexistente, repository.ErrPlaylistNotFound) {
		t.Errorf("playlist inexistente: esperaba ErrPlaylistNotFound, obtuve %v", errInexistente)
	}
	if errAjena.Error() != errInexistente.Error() {
		t.Errorf("los mensajes deberian ser identicos: %q vs %q", errAjena, errInexistente)
	}
}

func TestOperacionesDeDueno_RechazanPlaylistAjena(t *testing.T) {
	ctx := context.Background()
	operaciones := map[string]func(svc *PlaylistService) error{
		"actualizar": func(svc *PlaylistService) error {
			_, err := svc.ActualizarPlaylist(ctx, 99, 5, "Otro nombre", "", true)
			return err
		},
		"eliminar":  func(svc *PlaylistService) error { return svc.EliminarPlaylist(ctx, 99, 5) },
		"agregar":   func(svc *PlaylistService) error { return svc.AgregarClase(ctx, 99, 5, 30) },
		"quitar":    func(svc *PlaylistService) error { return svc.QuitarClase(ctx, 99, 5, 10) },
		"reordenar": func(svc *PlaylistService) error { return svc.ReordenarClases(ctx, 99, 5, []int64{20, 10}) },
	}

	for nombre, op := range operaciones {
		t.Run(nombre, func(t *testing.T) {
			repo := newFakePlaylistRepository()
			repo.sembrar(5, 7, false, "", 10, 20)
			svc := servicioConSufijos(repo, "aaaaaa")

			if err := op(svc); !errors.Is(err, repository.ErrPlaylistNotFound) {
				t.Errorf("esperaba ErrPlaylistNotFound, obtuve %v", err)
			}
			if len(repo.agregarCalls) != 0 || len(repo.reemplazoCalls) != 0 || len(repo.eliminadas) != 0 {
				t.Error("un usuario ajeno no deberia haber modificado nada")
			}
			if repo.playlists[5].Nombre != "Playlist sembrada" {
				t.Error("un usuario ajeno no deberia haber renombrado la playlist")
			}
		})
	}
}

func TestOperacionesDeDueno_RechazanIdsInvalidos(t *testing.T) {
	ctx := context.Background()
	repo := newFakePlaylistRepository()
	svc := servicioConSufijos(repo, "aaaaaa")

	if _, err := svc.ObtenerPlaylist(ctx, 0, 5); err == nil {
		t.Error("usuario 0 deberia rechazarse")
	}
	if _, err := svc.ObtenerPlaylist(ctx, 7, 0); err == nil {
		t.Error("playlist 0 deberia rechazarse")
	}
	if err := svc.AgregarClase(ctx, 7, 5, 0); err == nil {
		t.Error("clase 0 deberia rechazarse al agregar")
	}
	if err := svc.QuitarClase(ctx, 7, 5, -1); err == nil {
		t.Error("clase negativa deberia rechazarse al quitar")
	}
}

func TestActualizarPlaylist_PublicarGeneraSlug(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10)
	svc := servicioConSufijos(repo, "abc123")

	p, err := svc.ActualizarPlaylist(context.Background(), 7, 5, "Repaso Final", "", true)
	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if p.SlugPublico != "repaso-final-abc123" {
		t.Errorf("slug inesperado: %q", p.SlugPublico)
	}
	if !repo.playlists[5].EsPublica {
		t.Error("la playlist deberia quedar publica")
	}
}

func TestActualizarPlaylist_RepublicarYRenombrarConservanElSlug(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, true, "repaso-original-abc123", 10)
	svc := servicioConSufijos(repo, "zzzzzz")

	p, err := svc.ActualizarPlaylist(context.Background(), 7, 5, "Un nombre totalmente nuevo", "", true)
	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if p.SlugPublico != "repaso-original-abc123" {
		t.Errorf("el slug no deberia cambiar, quedo %q", p.SlugPublico)
	}
}

func TestActualizarPlaylist_DespublicarConservaElSlug(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, true, "repaso-abc123", 10)
	svc := servicioConSufijos(repo, "zzzzzz")

	p, err := svc.ActualizarPlaylist(context.Background(), 7, 5, "Repaso", "", false)
	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if p.EsPublica {
		t.Error("la playlist deberia quedar privada")
	}
	if repo.playlists[5].SlugPublico != "repaso-abc123" {
		t.Errorf("despublicar no deberia borrar el slug, quedo %q", repo.playlists[5].SlugPublico)
	}
}

func TestActualizarPlaylist_PublicarReintentaSiElSlugColisiona(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10)
	repo.slugsDuplicados = 1
	svc := servicioConSufijos(repo, "aaaaaa", "bbbbbb")

	p, err := svc.ActualizarPlaylist(context.Background(), 7, 5, "Repaso", "", true)
	if err != nil {
		t.Fatalf("una colision de slug deberia reintentarse, obtuve: %v", err)
	}
	want := []string{"repaso-aaaaaa", "repaso-bbbbbb"}
	if !reflect.DeepEqual(repo.slugsIntentados, want) {
		t.Errorf("esperaba los intentos %v, obtuve %v", want, repo.slugsIntentados)
	}
	if p.SlugPublico != "repaso-bbbbbb" || repo.playlists[5].SlugPublico != "repaso-bbbbbb" {
		t.Errorf("deberia quedar el slug del segundo intento, quedo %q", p.SlugPublico)
	}
}

func TestActualizarPlaylist_DesisteTrasVariasColisiones(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10)
	repo.slugsDuplicados = 99
	svc := servicioConSufijos(repo, "aaaaaa")

	if _, err := svc.ActualizarPlaylist(context.Background(), 7, 5, "Repaso", "", true); !errors.Is(err, repository.ErrSlugDuplicado) {
		t.Fatalf("esperaba ErrSlugDuplicado tras agotar los reintentos, obtuve %v", err)
	}
	if len(repo.slugsIntentados) != maxIntentosSlug {
		t.Errorf("esperaba %d intentos, hubo %d", maxIntentosSlug, len(repo.slugsIntentados))
	}
	if repo.playlists[5].EsPublica {
		t.Error("si no se pudo generar el enlace, la playlist deberia seguir privada")
	}
}

func TestActualizarPlaylist_SinPublicarNoReintenta(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10)
	repo.slugsDuplicados = 99
	svc := servicioConSufijos(repo, "aaaaaa")

	if _, err := svc.ActualizarPlaylist(context.Background(), 7, 5, "Repaso", "", false); err == nil {
		t.Fatal("esperaba que el error del repositorio se propagara")
	}
	if len(repo.slugsIntentados) != 1 {
		t.Errorf("sin slug nuevo no deberia reintentarse, hubo %d intentos", len(repo.slugsIntentados))
	}
}

func TestActualizarPlaylist_RechazaNombreInvalidoSinTocarNada(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10)
	svc := servicioConSufijos(repo, "aaaaaa")

	if _, err := svc.ActualizarPlaylist(context.Background(), 7, 5, "   ", "", true); err == nil {
		t.Error("esperaba error por nombre vacio")
	}
	if repo.playlists[5].EsPublica || repo.playlists[5].Nombre != "Playlist sembrada" {
		t.Error("una actualizacion invalida no deberia modificar la playlist")
	}
}

func TestEliminarPlaylist_Dueno(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10)
	svc := servicioConSufijos(repo, "aaaaaa")

	if err := svc.EliminarPlaylist(context.Background(), 7, 5); err != nil {
		t.Fatalf("el dueno deberia poder eliminarla: %v", err)
	}
	if len(repo.eliminadas) != 1 || repo.eliminadas[0] != 5 {
		t.Errorf("esperaba eliminar la playlist 5, obtuve %v", repo.eliminadas)
	}
}

func TestAgregarClase_VaAlFinal(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10, 20)
	svc := servicioConSufijos(repo, "aaaaaa")

	if err := svc.AgregarClase(context.Background(), 7, 5, 30); err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	want := []agregarItemCall{{playlistID: 5, claseID: 30, orden: 3}}
	if !reflect.DeepEqual(repo.agregarCalls, want) {
		t.Errorf("esperaba %+v, obtuve %+v", want, repo.agregarCalls)
	}
}

func TestAgregarClase_EnPlaylistVaciaEmpiezaEnUno(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "")
	svc := servicioConSufijos(repo, "aaaaaa")

	if err := svc.AgregarClase(context.Background(), 7, 5, 30); err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if len(repo.agregarCalls) != 1 || repo.agregarCalls[0].orden != 1 {
		t.Errorf("la primera clase deberia quedar con orden 1: %+v", repo.agregarCalls)
	}
}

func TestAgregarClase_RechazaDuplicada(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10, 20)
	svc := servicioConSufijos(repo, "aaaaaa")

	err := svc.AgregarClase(context.Background(), 7, 5, 20)
	if !errors.Is(err, repository.ErrClaseYaEnPlaylist) {
		t.Errorf("esperaba ErrClaseYaEnPlaylist, obtuve %v", err)
	}
	if len(repo.agregarCalls) != 0 {
		t.Error("no deberia haberse insertado la clase repetida")
	}
}

func TestQuitarClase_CompactaElOrden(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10, 20, 30, 40)
	svc := servicioConSufijos(repo, "aaaaaa")

	if err := svc.QuitarClase(context.Background(), 7, 5, 20); err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if len(repo.reemplazoCalls) != 1 {
		t.Fatalf("esperaba 1 reemplazo de orden, hubo %d", len(repo.reemplazoCalls))
	}
	if got := repo.reemplazoCalls[0].claseIDs; !reflect.DeepEqual(got, []int64{10, 30, 40}) {
		t.Errorf("esperaba [10 30 40], obtuve %v", got)
	}
	for i, it := range repo.playlists[5].Items {
		if it.Orden != int32(i+1) {
			t.Errorf("el orden deberia quedar compacto, la posicion %d tiene orden %d", i, it.Orden)
		}
	}
}

func TestQuitarClase_UltimaDejaLaPlaylistVacia(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10)
	svc := servicioConSufijos(repo, "aaaaaa")

	if err := svc.QuitarClase(context.Background(), 7, 5, 10); err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if got := repo.reemplazoCalls[0].claseIDs; len(got) != 0 {
		t.Errorf("esperaba lista vacia, obtuve %v", got)
	}
}

func TestQuitarClase_RechazaClaseQueNoEsta(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10, 20)
	svc := servicioConSufijos(repo, "aaaaaa")

	err := svc.QuitarClase(context.Background(), 7, 5, 99)
	if !errors.Is(err, repository.ErrClaseNoEnPlaylist) {
		t.Errorf("esperaba ErrClaseNoEnPlaylist, obtuve %v", err)
	}
	if len(repo.reemplazoCalls) != 0 {
		t.Error("no deberia haberse reescrito el orden")
	}
}

func TestReordenarClases_PermutacionValida(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "", 10, 20, 30)
	svc := servicioConSufijos(repo, "aaaaaa")

	if err := svc.ReordenarClases(context.Background(), 7, 5, []int64{30, 10, 20}); err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if got := repo.reemplazoCalls[0].claseIDs; !reflect.DeepEqual(got, []int64{30, 10, 20}) {
		t.Errorf("esperaba [30 10 20], obtuve %v", got)
	}
}

func TestReordenarClases_RechazaListasQueNoSonPermutacion(t *testing.T) {
	cases := []struct {
		name      string
		propuesta []int64
	}{
		{"falta una clase", []int64{30, 10}},
		{"sobra una clase", []int64{30, 10, 20, 40}},
		{"clase repetida", []int64{30, 30, 20}},
		{"clase ajena", []int64{30, 10, 99}},
		{"lista vacia", []int64{}},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			repo := newFakePlaylistRepository()
			repo.sembrar(5, 7, false, "", 10, 20, 30)
			svc := servicioConSufijos(repo, "aaaaaa")

			if err := svc.ReordenarClases(context.Background(), 7, 5, c.propuesta); err == nil {
				t.Error("esperaba error, no hubo ninguno")
			}
			if len(repo.reemplazoCalls) != 0 {
				t.Error("no deberia haberse reescrito el orden")
			}
		})
	}
}

func TestObtenerPlaylistPublica_Publica(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, true, "lab4-abc123", 10, 20)
	svc := servicioConSufijos(repo, "aaaaaa")

	p, err := svc.ObtenerPlaylistPublica(context.Background(), "  lab4-abc123 ")
	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if p.PlaylistID != 5 || len(p.Items) != 2 {
		t.Errorf("playlist inesperada: %+v", p)
	}
}

func TestObtenerPlaylistPublica_PrivadaConSlugNoSeRevela(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(5, 7, false, "lab4-abc123", 10)
	svc := servicioConSufijos(repo, "aaaaaa")

	_, err := svc.ObtenerPlaylistPublica(context.Background(), "lab4-abc123")
	if !errors.Is(err, repository.ErrPlaylistNotFound) {
		t.Errorf("esperaba ErrPlaylistNotFound, obtuve %v", err)
	}
}

func TestObtenerPlaylistPublica_SlugInexistenteOVacio(t *testing.T) {
	repo := newFakePlaylistRepository()
	svc := servicioConSufijos(repo, "aaaaaa")

	for _, slug := range []string{"no-existe-000000", "", "   "} {
		if _, err := svc.ObtenerPlaylistPublica(context.Background(), slug); !errors.Is(err, repository.ErrPlaylistNotFound) {
			t.Errorf("slug %q: esperaba ErrPlaylistNotFound, obtuve %v", slug, err)
		}
	}
}

func TestListarMisPlaylists_SoloLasPropiasYContieneClase(t *testing.T) {
	repo := newFakePlaylistRepository()
	repo.sembrar(1, 7, false, "", 10, 20)
	repo.sembrar(2, 7, true, "otra-abc123", 30)
	repo.sembrar(3, 99, false, "", 10)
	svc := servicioConSufijos(repo, "aaaaaa")

	items, err := svc.ListarMisPlaylists(context.Background(), 7, 10)
	if err != nil {
		t.Fatalf("no esperaba error: %v", err)
	}
	if len(items) != 2 {
		t.Fatalf("esperaba solo las 2 playlists del usuario 7, obtuve %d", len(items))
	}
	if repo.listarUsuarioID != 7 || repo.listarClaseID != 10 {
		t.Errorf("parametros mal delegados: usuario %d, clase %d", repo.listarUsuarioID, repo.listarClaseID)
	}
	for _, p := range items {
		if p.UsuarioID != 7 {
			t.Errorf("se colo una playlist ajena: %+v", p)
		}
		if want := p.PlaylistID == 1; p.ContieneClase != want {
			t.Errorf("playlist %d: contiene_clase deberia ser %v", p.PlaylistID, want)
		}
	}
}

func TestListarMisPlaylists_Rechazos(t *testing.T) {
	svc := servicioConSufijos(newFakePlaylistRepository(), "aaaaaa")

	if _, err := svc.ListarMisPlaylists(context.Background(), 0, 0); err == nil {
		t.Error("usuario 0 deberia rechazarse")
	}
	if _, err := svc.ListarMisPlaylists(context.Background(), 7, -1); err == nil {
		t.Error("clase negativa deberia rechazarse")
	}
}
