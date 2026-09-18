package domain

import "time"

// EventoReproduccion es un registro crudo de actividad (log append-only).
type EventoReproduccion struct {
	UsuarioID     int64
	ClaseID       int64
	TipoEvento    string
	SegundoActual int32
}

// Checkpoint es el ultimo punto de avance conocido para un usuario+clase.
type Checkpoint struct {
	CheckpointID         int64
	UsuarioID            int64
	ClaseID              int64
	SemestreID           *int64
	CursoID              *int64
	Unidad               string
	Tema                 string
	SegundoExacto        int32
	PorcentajeCompletado float64
	FechaActualizacion   time.Time
}

// HistorialItem es una fila de la seccion "Continuar Viendo".
type HistorialItem struct {
	ClaseID                  int64
	SegundoExacto            int32
	PorcentajeCompletado     float64
	Unidad                   string
	Tema                     string
	FechaUltimaVisualizacion time.Time
}

type Apunte struct {
	ApunteID           int64
	UsuarioID          int64
	ClaseID            int64
	ContenidoMarkdown  string
	FechaCreacion      time.Time
	FechaActualizacion time.Time
}

type ApunteResumen struct {
	ApunteID           int64
	ClaseID            int64
	Extracto           string
	FechaActualizacion time.Time
}

// Duda es una pregunta del Foro anclada a un segundo exacto de una clase.
type Duda struct {
	DudaID             int64
	ClaseID            int64
	AutorUsuarioID     int64
	SegundoVideo       int32
	Cuerpo             string
	Resuelta           bool
	FechaCreacion      time.Time
	FechaActualizacion time.Time
	Respuestas         []Respuesta
}

type Playlist struct {
	PlaylistID         int64
	UsuarioID          int64
	Nombre             string
	Descripcion        string
	EsPublica          bool
	SlugPublico        string
	TotalClases        int32
	ContieneClase      bool
	FechaCreacion      time.Time
	FechaActualizacion time.Time
	Items              []PlaylistItem
}

type PlaylistItem struct {
	ClaseID       int64
	Orden         int32
	FechaAgregado time.Time
}

// Respuesta es un mensaje del hilo de una duda. La marca de verificada
// la aplica un catedratico/auxiliar/administrador (el rol lo valida el
// Gateway; aqui solo se guarda quien la marco).
type Respuesta struct {
	RespuestaID            int64
	DudaID                 int64
	AutorUsuarioID         int64
	Cuerpo                 string
	EsRespuestaVerificada  bool
	VerificadaPorUsuarioID *int64
	FechaCreacion          time.Time
	FechaActualizacion     time.Time
}
