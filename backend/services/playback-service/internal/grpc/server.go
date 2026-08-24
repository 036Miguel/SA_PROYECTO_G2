package grpcserver

import (
	"context"
	"errors"

	"github.com/academica-vod/playback-service/internal/domain"
	"github.com/academica-vod/playback-service/internal/pb"
	"github.com/academica-vod/playback-service/internal/repository"
	"github.com/academica-vod/playback-service/internal/service"
)

// Server traduce entre el mundo protobuf (generado por protoc) y el
// mundo de dominio (domain.*). PlaybackService no sabe nada de gRPC;
// este archivo es la UNICA capa que conoce ambos lenguajes.
type Server struct {
	pb.UnimplementedPlaybackServiceServer
	playbackService *service.PlaybackService
}

func NewServer(playbackService *service.PlaybackService) *Server {
	return &Server{playbackService: playbackService}
}

func (s *Server) RegisterEvent(ctx context.Context, req *pb.RegisterEventRequest) (*pb.RegisterEventResponse, error) {
	evento := domain.EventoReproduccion{
		UsuarioID:     req.GetUsuarioId(),
		ClaseID:       req.GetClaseId(),
		TipoEvento:    req.GetTipoEvento(),
		SegundoActual: req.GetSegundoActual(),
	}

	if err := s.playbackService.RegisterEvent(ctx, evento); err != nil {
		return &pb.RegisterEventResponse{Success: false, Message: err.Error()}, nil
	}

	return &pb.RegisterEventResponse{Success: true, Message: "Evento registrado."}, nil
}

func (s *Server) SaveCheckpoint(ctx context.Context, req *pb.SaveCheckpointRequest) (*pb.SaveCheckpointResponse, error) {
	cp := domain.Checkpoint{
		UsuarioID:            req.GetUsuarioId(),
		ClaseID:              req.GetClaseId(),
		Unidad:               req.GetUnidad(),
		Tema:                 req.GetTema(),
		SegundoExacto:        req.GetSegundoExacto(),
		PorcentajeCompletado: req.GetPorcentajeCompletado(),
	}
	if v := req.GetSemestreId(); v != 0 {
		cp.SemestreID = &v
	}
	if v := req.GetCursoId(); v != 0 {
		cp.CursoID = &v
	}

	checkpointID, err := s.playbackService.SaveCheckpoint(ctx, cp)
	if err != nil {
		return &pb.SaveCheckpointResponse{Success: false, Message: err.Error()}, nil
	}

	return &pb.SaveCheckpointResponse{
		Success:      true,
		Message:      "Checkpoint guardado.",
		CheckpointId: checkpointID,
	}, nil
}

func (s *Server) GetCheckpoint(ctx context.Context, req *pb.GetCheckpointRequest) (*pb.GetCheckpointResponse, error) {
	cp, err := s.playbackService.GetCheckpoint(ctx, req.GetUsuarioId(), req.GetClaseId())
	if errors.Is(err, repository.ErrCheckpointNotFound) {
		return &pb.GetCheckpointResponse{Found: false}, nil
	}
	if err != nil {
		return nil, err
	}

	return &pb.GetCheckpointResponse{
		Found:                true,
		SegundoExacto:        cp.SegundoExacto,
		PorcentajeCompletado: cp.PorcentajeCompletado,
		Unidad:               cp.Unidad,
		Tema:                 cp.Tema,
		FechaActualizacion:   cp.FechaActualizacion.Format("2006-01-02T15:04:05Z07:00"),
	}, nil
}

func (s *Server) GetHistorialReciente(ctx context.Context, req *pb.GetHistorialRecienteRequest) (*pb.GetHistorialRecienteResponse, error) {
	items, err := s.playbackService.GetHistorialReciente(ctx, req.GetUsuarioId(), req.GetLimite())
	if err != nil {
		return nil, err
	}

	pbItems := make([]*pb.HistorialItem, 0, len(items))
	for _, it := range items {
		pbItems = append(pbItems, &pb.HistorialItem{
			ClaseId:                  it.ClaseID,
			SegundoExacto:            it.SegundoExacto,
			PorcentajeCompletado:     it.PorcentajeCompletado,
			Unidad:                   it.Unidad,
			Tema:                     it.Tema,
			FechaUltimaVisualizacion: it.FechaUltimaVisualizacion.Format("2006-01-02T15:04:05Z07:00"),
		})
	}

	return &pb.GetHistorialRecienteResponse{Items: pbItems}, nil
}
