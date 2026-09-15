package service

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/academica-vod/playback-service/internal/domain"
	"github.com/academica-vod/playback-service/internal/repository"
	"github.com/academica-vod/playback-service/internal/validation"
)

const maxIntentosSlug = 3

type PlaylistService struct {
	repo        repository.PlaylistRepository
	nuevoSufijo func() string
}

func NewPlaylistService(repo repository.PlaylistRepository) *PlaylistService {
	return &PlaylistService{repo: repo, nuevoSufijo: validation.NuevoSufijoSlug}
}

func (s *PlaylistService) CrearPlaylist(
	ctx context.Context,
	usuarioID int64,
	nombre, descripcion string,
	esPublica bool,
) (*domain.Playlist, error) {
	if usuarioID <= 0 {
		return nil, fmt.Errorf("usuario_id es obligatorio")
	}
	nombre, err := validation.ValidarNombrePlaylist(nombre)
	if err != nil {
		return nil, err
	}
	descripcion, err = validation.ValidarDescripcionPlaylist(descripcion)
	if err != nil {
		return nil, err
	}

	p := domain.Playlist{
		UsuarioID:   usuarioID,
		Nombre:      nombre,
		Descripcion: descripcion,
		EsPublica:   esPublica,
		Items:       make([]domain.PlaylistItem, 0),
	}

	for intento := 1; ; intento++ {
		if esPublica {
			p.SlugPublico = validation.GenerarSlug(nombre, s.nuevoSufijo())
		}
		id, err := s.repo.CrearPlaylist(ctx, p)
		if errors.Is(err, repository.ErrSlugDuplicado) && intento < maxIntentosSlug {
			continue
		}
		if err != nil {
			return nil, fmt.Errorf("no se pudo crear la playlist: %w", err)
		}
		p.PlaylistID = id
		return &p, nil
	}
}

func (s *PlaylistService) ListarMisPlaylists(ctx context.Context, usuarioID, claseID int64) ([]domain.Playlist, error) {
	if usuarioID <= 0 {
		return nil, fmt.Errorf("usuario_id es obligatorio")
	}
	if claseID < 0 {
		return nil, fmt.Errorf("clase_id no puede ser negativo")
	}
	return s.repo.ListarPorUsuario(ctx, usuarioID, claseID)
}

func (s *PlaylistService) obtenerPropia(ctx context.Context, usuarioID, playlistID int64) (*domain.Playlist, error) {
	if usuarioID <= 0 || playlistID <= 0 {
		return nil, fmt.Errorf("usuario_id y playlist_id son obligatorios")
	}
	p, err := s.repo.ObtenerPlaylist(ctx, playlistID)
	if err != nil {
		return nil, err
	}
	if p.UsuarioID != usuarioID {
		return nil, repository.ErrPlaylistNotFound
	}
	return p, nil
}

func (s *PlaylistService) ObtenerPlaylist(ctx context.Context, usuarioID, playlistID int64) (*domain.Playlist, error) {
	return s.obtenerPropia(ctx, usuarioID, playlistID)
}

func (s *PlaylistService) ActualizarPlaylist(
	ctx context.Context,
	usuarioID, playlistID int64,
	nombre, descripcion string,
	esPublica bool,
) (*domain.Playlist, error) {
	nombre, err := validation.ValidarNombrePlaylist(nombre)
	if err != nil {
		return nil, err
	}
	descripcion, err = validation.ValidarDescripcionPlaylist(descripcion)
	if err != nil {
		return nil, err
	}

	p, err := s.obtenerPropia(ctx, usuarioID, playlistID)
	if err != nil {
		return nil, err
	}
	p.Nombre = nombre
	p.Descripcion = descripcion
	p.EsPublica = esPublica

	generaSlug := esPublica && p.SlugPublico == ""
	for intento := 1; ; intento++ {
		if generaSlug {
			p.SlugPublico = validation.GenerarSlug(nombre, s.nuevoSufijo())
		}
		err := s.repo.ActualizarPlaylist(ctx, *p)
		if generaSlug && errors.Is(err, repository.ErrSlugDuplicado) && intento < maxIntentosSlug {
			continue
		}
		if err != nil {
			return nil, fmt.Errorf("no se pudo actualizar la playlist: %w", err)
		}
		return p, nil
	}
}

func (s *PlaylistService) EliminarPlaylist(ctx context.Context, usuarioID, playlistID int64) error {
	if _, err := s.obtenerPropia(ctx, usuarioID, playlistID); err != nil {
		return err
	}
	return s.repo.EliminarPlaylist(ctx, playlistID)
}

func contieneClase(items []domain.PlaylistItem, claseID int64) bool {
	for _, it := range items {
		if it.ClaseID == claseID {
			return true
		}
	}
	return false
}

func (s *PlaylistService) AgregarClase(ctx context.Context, usuarioID, playlistID, claseID int64) error {
	if claseID <= 0 {
		return fmt.Errorf("clase_id es obligatorio")
	}
	p, err := s.obtenerPropia(ctx, usuarioID, playlistID)
	if err != nil {
		return err
	}
	if contieneClase(p.Items, claseID) {
		return repository.ErrClaseYaEnPlaylist
	}

	var ultimo int32
	for _, it := range p.Items {
		if it.Orden > ultimo {
			ultimo = it.Orden
		}
	}
	return s.repo.AgregarItem(ctx, playlistID, claseID, ultimo+1)
}

func (s *PlaylistService) QuitarClase(ctx context.Context, usuarioID, playlistID, claseID int64) error {
	if claseID <= 0 {
		return fmt.Errorf("clase_id es obligatorio")
	}
	p, err := s.obtenerPropia(ctx, usuarioID, playlistID)
	if err != nil {
		return err
	}
	if !contieneClase(p.Items, claseID) {
		return repository.ErrClaseNoEnPlaylist
	}

	restantes := make([]int64, 0, len(p.Items)-1)
	for _, it := range p.Items {
		if it.ClaseID != claseID {
			restantes = append(restantes, it.ClaseID)
		}
	}
	return s.repo.ReemplazarOrden(ctx, playlistID, restantes)
}

func (s *PlaylistService) ReordenarClases(ctx context.Context, usuarioID, playlistID int64, claseIDs []int64) error {
	p, err := s.obtenerPropia(ctx, usuarioID, playlistID)
	if err != nil {
		return err
	}
	actual := make([]int64, 0, len(p.Items))
	for _, it := range p.Items {
		actual = append(actual, it.ClaseID)
	}
	if err := validation.ValidarPermutacion(actual, claseIDs); err != nil {
		return err
	}
	return s.repo.ReemplazarOrden(ctx, playlistID, claseIDs)
}

func (s *PlaylistService) ObtenerPlaylistPublica(ctx context.Context, slug string) (*domain.Playlist, error) {
	slug = strings.TrimSpace(slug)
	if slug == "" {
		return nil, repository.ErrPlaylistNotFound
	}
	p, err := s.repo.ObtenerPlaylistPorSlug(ctx, slug)
	if err != nil {
		return nil, err
	}
	if !p.EsPublica {
		return nil, repository.ErrPlaylistNotFound
	}
	return p, nil
}
