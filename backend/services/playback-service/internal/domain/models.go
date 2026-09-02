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
