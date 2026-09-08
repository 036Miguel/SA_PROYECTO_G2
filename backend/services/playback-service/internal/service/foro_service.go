package service

import (
	"context"
	"fmt"
	"strings"

	"github.com/academica-vod/playback-service/internal/domain"
	"github.com/academica-vod/playback-service/internal/repository"
	"github.com/academica-vod/playback-service/internal/validation"
)

// ForoService concentra las reglas del Foro de Dudas. No sabe nada de
// gRPC ni de SQL: recibe el repositorio por interfaz y devuelve errores
// de dominio en espanol, igual patron que ApunteService.
type ForoService struct {
	foroRepo repository.ForoRepository
}

func NewForoService(foroRepo repository.ForoRepository) *ForoService {
	return &ForoService{foroRepo: foroRepo}
}

func (s *ForoService) CrearDuda(
	ctx context.Context,
	usuarioID, claseID int64,
	segundoVideo int32,
	cuerpo string,
	duracionSegundos int,
) (int64, error) {
	if usuarioID <= 0 || claseID <= 0 {
		return 0, fmt.Errorf("usuario_id y clase_id son obligatorios")
	}
	cuerpo = strings.TrimSpace(cuerpo)
	if cuerpo == "" {
		return 0, fmt.Errorf("la duda no puede estar vacia")
	}
	if len(cuerpo) > validation.MaxCuerpoDudaBytes {
		return 0, fmt.Errorf(
			"la duda excede el tamano maximo permitido (%d KB)",
			validation.MaxCuerpoDudaBytes/1024,
		)
	}
	if err := validation.ValidarSegundoVideo(segundoVideo, duracionSegundos); err != nil {
		return 0, err
	}

	dudaID, err := s.foroRepo.CrearDuda(ctx, domain.Duda{
		ClaseID:        claseID,
		AutorUsuarioID: usuarioID,
		SegundoVideo:   segundoVideo,
		Cuerpo:         cuerpo,
	})
	if err != nil {
		return 0, fmt.Errorf("no se pudo crear la duda: %w", err)
	}
	return dudaID, nil
}

func (s *ForoService) ListarDudasPorClase(ctx context.Context, claseID int64) ([]domain.Duda, error) {
	if claseID <= 0 {
		return nil, fmt.Errorf("clase_id es obligatorio")
	}
	return s.foroRepo.ListarDudasPorClase(ctx, claseID)
}

func (s *ForoService) ResponderDuda(ctx context.Context, usuarioID, dudaID int64, cuerpo string) (int64, error) {
	if usuarioID <= 0 || dudaID <= 0 {
		return 0, fmt.Errorf("usuario_id y duda_id son obligatorios")
	}
	cuerpo = strings.TrimSpace(cuerpo)
	if cuerpo == "" {
		return 0, fmt.Errorf("la respuesta no puede estar vacia")
	}
	if len(cuerpo) > validation.MaxCuerpoDudaBytes {
		return 0, fmt.Errorf(
			"la respuesta excede el tamano maximo permitido (%d KB)",
			validation.MaxCuerpoDudaBytes/1024,
		)
	}

	// La duda debe existir; propaga repository.ErrDudaNotFound.
	if _, err := s.foroRepo.ObtenerDuda(ctx, dudaID); err != nil {
		return 0, err
	}

	respuestaID, err := s.foroRepo.CrearRespuesta(ctx, domain.Respuesta{
		DudaID:         dudaID,
		AutorUsuarioID: usuarioID,
		Cuerpo:         cuerpo,
	})
	if err != nil {
		return 0, fmt.Errorf("no se pudo guardar la respuesta: %w", err)
	}
	return respuestaID, nil
}

// MarcarRespuestaVerificada persiste la marca. El control de rol
// (catedratico/auxiliar/administrador) lo hace el API Gateway antes de
// llegar aqui; este servicio solo registra quien la marco.
func (s *ForoService) MarcarRespuestaVerificada(ctx context.Context, usuarioID, respuestaID int64, verificada bool) error {
	if usuarioID <= 0 || respuestaID <= 0 {
		return fmt.Errorf("usuario_id y respuesta_id son obligatorios")
	}
	resp, err := s.foroRepo.ObtenerRespuesta(ctx, respuestaID)
	if err != nil {
		return err
	}
	if err := s.foroRepo.MarcarRespuestaVerificada(ctx, respuestaID, usuarioID, verificada); err != nil {
		return err
	}
	// Mantiene duda.resuelta coherente con si queda alguna respuesta verificada.
	return s.foroRepo.RecalcularResuelta(ctx, resp.DudaID)
}

func (s *ForoService) EliminarDuda(ctx context.Context, usuarioID, dudaID int64) error {
	if usuarioID <= 0 || dudaID <= 0 {
		return fmt.Errorf("usuario_id y duda_id son obligatorios")
	}
	duda, err := s.foroRepo.ObtenerDuda(ctx, dudaID)
	if err != nil {
		return err
	}
	if duda.AutorUsuarioID != usuarioID {
		return fmt.Errorf("solo el autor puede eliminar su duda")
	}
	return s.foroRepo.EliminarDuda(ctx, dudaID)
}
