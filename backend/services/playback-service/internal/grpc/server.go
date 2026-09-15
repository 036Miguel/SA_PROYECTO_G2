package grpcserver

import (
	"context"
	"errors"

	"github.com/academica-vod/playback-service/internal/domain"
	"github.com/academica-vod/playback-service/internal/pb"
	"github.com/academica-vod/playback-service/internal/repository"
	"github.com/academica-vod/playback-service/internal/service"
)

const formatoISO8601 = "2006-01-02T15:04:05Z07:00"

// Server traduce entre el mundo protobuf (generado por protoc) y el
// mundo de dominio (domain.*). PlaybackService no sabe nada de gRPC;
// este archivo es la UNICA capa que conoce ambos lenguajes.
type Server struct {
	pb.UnimplementedPlaybackServiceServer
	playbackService *service.PlaybackService
	apunteService   *service.ApunteService
	foroService     *service.ForoService
	playlistService *service.PlaylistService
}

func NewServer(
	playbackService *service.PlaybackService,
	apunteService *service.ApunteService,
	foroService *service.ForoService,
) *Server {
	return &Server{
		playbackService: playbackService,
		apunteService:   apunteService,
		foroService:     foroService,
	}
}

func (s *Server) WithPlaylistService(playlistService *service.PlaylistService) *Server {
	s.playlistService = playlistService
	return s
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
		FechaActualizacion:   cp.FechaActualizacion.Format(formatoISO8601),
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
			FechaUltimaVisualizacion: it.FechaUltimaVisualizacion.Format(formatoISO8601),
		})
	}

	return &pb.GetHistorialRecienteResponse{Items: pbItems}, nil
}

func (s *Server) GuardarApunte(ctx context.Context, req *pb.GuardarApunteRequest) (*pb.ApunteAck, error) {
	apunteID, err := s.apunteService.GuardarApunte(
		ctx,
		req.GetUsuarioId(),
		req.GetClaseId(),
		req.GetContenidoMarkdown(),
		int(req.GetDuracionSegundos()),
	)
	if err != nil {
		return &pb.ApunteAck{Success: false, Message: err.Error()}, nil
	}

	return &pb.ApunteAck{
		Success:  true,
		Message:  "Apunte guardado.",
		ApunteId: apunteID,
	}, nil
}

func (s *Server) ObtenerApunte(ctx context.Context, req *pb.ObtenerApunteRequest) (*pb.ObtenerApunteResponse, error) {
	ap, err := s.apunteService.ObtenerApunte(ctx, req.GetUsuarioId(), req.GetClaseId())
	if errors.Is(err, repository.ErrApunteNotFound) {
		return &pb.ObtenerApunteResponse{Found: false}, nil
	}
	if err != nil {
		return nil, err
	}

	return &pb.ObtenerApunteResponse{
		Found:              true,
		ApunteId:           ap.ApunteID,
		ContenidoMarkdown:  ap.ContenidoMarkdown,
		FechaCreacion:      ap.FechaCreacion.Format(formatoISO8601),
		FechaActualizacion: ap.FechaActualizacion.Format(formatoISO8601),
	}, nil
}

func (s *Server) ListarMisApuntes(ctx context.Context, req *pb.ListarMisApuntesRequest) (*pb.ListarMisApuntesResponse, error) {
	items, err := s.apunteService.ListarMisApuntes(ctx, req.GetUsuarioId(), req.GetLimite())
	if err != nil {
		return nil, err
	}

	pbItems := make([]*pb.ApunteResumen, 0, len(items))
	for _, it := range items {
		pbItems = append(pbItems, &pb.ApunteResumen{
			ApunteId:           it.ApunteID,
			ClaseId:            it.ClaseID,
			Extracto:           it.Extracto,
			FechaActualizacion: it.FechaActualizacion.Format(formatoISO8601),
		})
	}

	return &pb.ListarMisApuntesResponse{Items: pbItems}, nil
}

func (s *Server) EliminarApunte(ctx context.Context, req *pb.EliminarApunteRequest) (*pb.ApunteAck, error) {
	err := s.apunteService.EliminarApunte(ctx, req.GetUsuarioId(), req.GetClaseId())
	if errors.Is(err, repository.ErrApunteNotFound) {
		return &pb.ApunteAck{Success: false, Message: "Apunte no encontrado."}, nil
	}
	if err != nil {
		return &pb.ApunteAck{Success: false, Message: err.Error()}, nil
	}

	return &pb.ApunteAck{Success: true, Message: "Apunte eliminado."}, nil
}

// --- Foro de Dudas ---

func (s *Server) CrearDuda(ctx context.Context, req *pb.CrearDudaRequest) (*pb.DudaAck, error) {
	dudaID, err := s.foroService.CrearDuda(
		ctx,
		req.GetUsuarioId(),
		req.GetClaseId(),
		req.GetSegundoVideo(),
		req.GetCuerpo(),
		int(req.GetDuracionSegundos()),
	)
	if err != nil {
		return &pb.DudaAck{Success: false, Message: err.Error()}, nil
	}
	return &pb.DudaAck{Success: true, Message: "Duda publicada.", DudaId: dudaID}, nil
}

func (s *Server) ListarDudasPorClase(ctx context.Context, req *pb.ListarDudasPorClaseRequest) (*pb.ListarDudasResponse, error) {
	dudas, err := s.foroService.ListarDudasPorClase(ctx, req.GetClaseId())
	if err != nil {
		return nil, err
	}

	pbDudas := make([]*pb.Duda, 0, len(dudas))
	for _, d := range dudas {
		pbRespuestas := make([]*pb.Respuesta, 0, len(d.Respuestas))
		for _, r := range d.Respuestas {
			pbRespuestas = append(pbRespuestas, respuestaToPB(r))
		}
		pbDudas = append(pbDudas, &pb.Duda{
			DudaId:         d.DudaID,
			ClaseId:        d.ClaseID,
			AutorUsuarioId: d.AutorUsuarioID,
			SegundoVideo:   d.SegundoVideo,
			Cuerpo:         d.Cuerpo,
			Resuelta:       d.Resuelta,
			FechaCreacion:  d.FechaCreacion.Format(formatoISO8601),
			Respuestas:     pbRespuestas,
		})
	}

	return &pb.ListarDudasResponse{Items: pbDudas}, nil
}

func (s *Server) ResponderDuda(ctx context.Context, req *pb.ResponderDudaRequest) (*pb.RespuestaAck, error) {
	respuestaID, err := s.foroService.ResponderDuda(ctx, req.GetUsuarioId(), req.GetDudaId(), req.GetCuerpo())
	if errors.Is(err, repository.ErrDudaNotFound) {
		return &pb.RespuestaAck{Success: false, Message: "Duda no encontrada."}, nil
	}
	if err != nil {
		return &pb.RespuestaAck{Success: false, Message: err.Error()}, nil
	}
	return &pb.RespuestaAck{Success: true, Message: "Respuesta agregada.", RespuestaId: respuestaID}, nil
}

func (s *Server) MarcarRespuestaVerificada(ctx context.Context, req *pb.MarcarRespuestaVerificadaRequest) (*pb.RespuestaAck, error) {
	err := s.foroService.MarcarRespuestaVerificada(ctx, req.GetUsuarioId(), req.GetRespuestaId(), req.GetVerificada())
	if errors.Is(err, repository.ErrRespuestaNotFound) {
		return &pb.RespuestaAck{Success: false, Message: "Respuesta no encontrada."}, nil
	}
	if err != nil {
		return &pb.RespuestaAck{Success: false, Message: err.Error()}, nil
	}
	mensaje := "Respuesta marcada como verificada."
	if !req.GetVerificada() {
		mensaje = "Se quito la verificacion de la respuesta."
	}
	return &pb.RespuestaAck{Success: true, Message: mensaje, RespuestaId: req.GetRespuestaId()}, nil
}

func (s *Server) EliminarDuda(ctx context.Context, req *pb.EliminarDudaRequest) (*pb.DudaAck, error) {
	err := s.foroService.EliminarDuda(ctx, req.GetUsuarioId(), req.GetDudaId())
	if errors.Is(err, repository.ErrDudaNotFound) {
		return &pb.DudaAck{Success: false, Message: "Duda no encontrada."}, nil
	}
	if err != nil {
		return &pb.DudaAck{Success: false, Message: err.Error()}, nil
	}
	return &pb.DudaAck{Success: true, Message: "Duda eliminada."}, nil
}

var errPlaylistsNoConfiguradas = errors.New("el servicio de playlists no esta configurado")

func playlistToPB(p *domain.Playlist) *pb.Playlist {
	items := make([]*pb.PlaylistItem, 0, len(p.Items))
	for _, it := range p.Items {
		items = append(items, &pb.PlaylistItem{
			ClaseId:       it.ClaseID,
			Orden:         it.Orden,
			FechaAgregado: it.FechaAgregado.Format(formatoISO8601),
		})
	}
	total := p.TotalClases
	if len(p.Items) > 0 {
		total = int32(len(p.Items))
	}
	return &pb.Playlist{
		PlaylistId:         p.PlaylistID,
		UsuarioId:          p.UsuarioID,
		Nombre:             p.Nombre,
		Descripcion:        p.Descripcion,
		EsPublica:          p.EsPublica,
		SlugPublico:        p.SlugPublico,
		TotalClases:        total,
		ContieneClase:      p.ContieneClase,
		FechaCreacion:      p.FechaCreacion.Format(formatoISO8601),
		FechaActualizacion: p.FechaActualizacion.Format(formatoISO8601),
		Items:              items,
	}
}

func playlistAckError(err error) *pb.PlaylistAck {
	switch {
	case errors.Is(err, repository.ErrPlaylistNotFound):
		return &pb.PlaylistAck{Success: false, Message: "Playlist no encontrada.", NoEncontrada: true}
	case errors.Is(err, repository.ErrClaseYaEnPlaylist):
		return &pb.PlaylistAck{Success: false, Message: "La clase ya esta en la playlist."}
	case errors.Is(err, repository.ErrClaseNoEnPlaylist):
		return &pb.PlaylistAck{Success: false, Message: "La clase no esta en la playlist."}
	default:
		return &pb.PlaylistAck{Success: false, Message: err.Error()}
	}
}

func (s *Server) CrearPlaylist(ctx context.Context, req *pb.CrearPlaylistRequest) (*pb.PlaylistAck, error) {
	if s.playlistService == nil {
		return nil, errPlaylistsNoConfiguradas
	}
	p, err := s.playlistService.CrearPlaylist(ctx, req.GetUsuarioId(), req.GetNombre(), req.GetDescripcion(), req.GetEsPublica())
	if err != nil {
		return playlistAckError(err), nil
	}
	return &pb.PlaylistAck{
		Success:     true,
		Message:     "Playlist creada.",
		PlaylistId:  p.PlaylistID,
		SlugPublico: p.SlugPublico,
	}, nil
}

func (s *Server) ListarMisPlaylists(ctx context.Context, req *pb.ListarMisPlaylistsRequest) (*pb.ListarMisPlaylistsResponse, error) {
	if s.playlistService == nil {
		return nil, errPlaylistsNoConfiguradas
	}
	playlists, err := s.playlistService.ListarMisPlaylists(ctx, req.GetUsuarioId(), req.GetClaseId())
	if err != nil {
		return nil, err
	}
	items := make([]*pb.Playlist, 0, len(playlists))
	for i := range playlists {
		items = append(items, playlistToPB(&playlists[i]))
	}
	return &pb.ListarMisPlaylistsResponse{Items: items}, nil
}

func (s *Server) ObtenerPlaylist(ctx context.Context, req *pb.ObtenerPlaylistRequest) (*pb.ObtenerPlaylistResponse, error) {
	if s.playlistService == nil {
		return nil, errPlaylistsNoConfiguradas
	}
	p, err := s.playlistService.ObtenerPlaylist(ctx, req.GetUsuarioId(), req.GetPlaylistId())
	if errors.Is(err, repository.ErrPlaylistNotFound) {
		return &pb.ObtenerPlaylistResponse{Found: false}, nil
	}
	if err != nil {
		return nil, err
	}
	return &pb.ObtenerPlaylistResponse{Found: true, Playlist: playlistToPB(p)}, nil
}

func (s *Server) ActualizarPlaylist(ctx context.Context, req *pb.ActualizarPlaylistRequest) (*pb.PlaylistAck, error) {
	if s.playlistService == nil {
		return nil, errPlaylistsNoConfiguradas
	}
	p, err := s.playlistService.ActualizarPlaylist(
		ctx, req.GetUsuarioId(), req.GetPlaylistId(), req.GetNombre(), req.GetDescripcion(), req.GetEsPublica(),
	)
	if err != nil {
		return playlistAckError(err), nil
	}
	return &pb.PlaylistAck{
		Success:     true,
		Message:     "Playlist actualizada.",
		PlaylistId:  p.PlaylistID,
		SlugPublico: p.SlugPublico,
	}, nil
}

func (s *Server) EliminarPlaylist(ctx context.Context, req *pb.EliminarPlaylistRequest) (*pb.PlaylistAck, error) {
	if s.playlistService == nil {
		return nil, errPlaylistsNoConfiguradas
	}
	if err := s.playlistService.EliminarPlaylist(ctx, req.GetUsuarioId(), req.GetPlaylistId()); err != nil {
		return playlistAckError(err), nil
	}
	return &pb.PlaylistAck{Success: true, Message: "Playlist eliminada.", PlaylistId: req.GetPlaylistId()}, nil
}

func (s *Server) AgregarClaseAPlaylist(ctx context.Context, req *pb.AgregarClaseAPlaylistRequest) (*pb.PlaylistAck, error) {
	if s.playlistService == nil {
		return nil, errPlaylistsNoConfiguradas
	}
	if err := s.playlistService.AgregarClase(ctx, req.GetUsuarioId(), req.GetPlaylistId(), req.GetClaseId()); err != nil {
		return playlistAckError(err), nil
	}
	return &pb.PlaylistAck{Success: true, Message: "Clase agregada a la playlist.", PlaylistId: req.GetPlaylistId()}, nil
}

func (s *Server) QuitarClaseDePlaylist(ctx context.Context, req *pb.QuitarClaseDePlaylistRequest) (*pb.PlaylistAck, error) {
	if s.playlistService == nil {
		return nil, errPlaylistsNoConfiguradas
	}
	if err := s.playlistService.QuitarClase(ctx, req.GetUsuarioId(), req.GetPlaylistId(), req.GetClaseId()); err != nil {
		return playlistAckError(err), nil
	}
	return &pb.PlaylistAck{Success: true, Message: "Clase quitada de la playlist.", PlaylistId: req.GetPlaylistId()}, nil
}

func (s *Server) ReordenarPlaylist(ctx context.Context, req *pb.ReordenarPlaylistRequest) (*pb.PlaylistAck, error) {
	if s.playlistService == nil {
		return nil, errPlaylistsNoConfiguradas
	}
	if err := s.playlistService.ReordenarClases(ctx, req.GetUsuarioId(), req.GetPlaylistId(), req.GetClaseIds()); err != nil {
		return playlistAckError(err), nil
	}
	return &pb.PlaylistAck{Success: true, Message: "Orden actualizado.", PlaylistId: req.GetPlaylistId()}, nil
}

func (s *Server) ObtenerPlaylistPublica(ctx context.Context, req *pb.ObtenerPlaylistPublicaRequest) (*pb.ObtenerPlaylistResponse, error) {
	if s.playlistService == nil {
		return nil, errPlaylistsNoConfiguradas
	}
	p, err := s.playlistService.ObtenerPlaylistPublica(ctx, req.GetSlug())
	if errors.Is(err, repository.ErrPlaylistNotFound) {
		return &pb.ObtenerPlaylistResponse{Found: false}, nil
	}
	if err != nil {
		return nil, err
	}
	return &pb.ObtenerPlaylistResponse{Found: true, Playlist: playlistToPB(p)}, nil
}

func respuestaToPB(r domain.Respuesta) *pb.Respuesta {
	var verificadaPor int64
	if r.VerificadaPorUsuarioID != nil {
		verificadaPor = *r.VerificadaPorUsuarioID
	}
	return &pb.Respuesta{
		RespuestaId:            r.RespuestaID,
		DudaId:                 r.DudaID,
		AutorUsuarioId:         r.AutorUsuarioID,
		Cuerpo:                 r.Cuerpo,
		EsRespuestaVerificada:  r.EsRespuestaVerificada,
		VerificadaPorUsuarioId: verificadaPor,
		FechaCreacion:          r.FechaCreacion.Format(formatoISO8601),
	}
}
