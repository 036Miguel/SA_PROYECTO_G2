package logging

import (
	"context"
	"io"
	"log/slog"
)

// Campos estaticos del contrato de log (design.md 8.3). Una linea JSON por
// evento, con llaves estilo ECS para que Logstash/Kibana filtren igual que
// en el resto de servicios.
const (
	serviceName   = "academix-service"
	serviceSystem = "yousac"
	timeLayout    = "2006-01-02T15:04:05.000Z07:00"
)

// New construye el logger del servicio sobre slog.JSONHandler. Renombra
// time/level/msg a @timestamp/log.level/message y agrega severity con los
// valores de Cloud Logging (plan B de recoleccion).
func New(w io.Writer, env string, level slog.Leveler) *slog.Logger {
	base := slog.NewJSONHandler(w, &slog.HandlerOptions{
		Level:       level,
		ReplaceAttr: renombrar,
	})
	return slog.New(severityHandler{base}).With(
		slog.String("service.name", serviceName),
		slog.String("service.system", serviceSystem),
		slog.String("service.environment", env),
	)
}

func renombrar(groups []string, a slog.Attr) slog.Attr {
	if len(groups) > 0 {
		return a
	}
	switch a.Key {
	case slog.TimeKey:
		return slog.String("@timestamp", a.Value.Time().UTC().Format(timeLayout))
	case slog.LevelKey:
		lvl, _ := a.Value.Any().(slog.Level)
		return slog.String("log.level", nombreNivel(lvl))
	case slog.MessageKey:
		return slog.Attr{Key: "message", Value: a.Value}
	}
	return a
}

// severityHandler agrega "severity" a cada registro: ReplaceAttr solo puede
// transformar una llave, no emitir dos a partir del nivel.
type severityHandler struct {
	slog.Handler
}

func (h severityHandler) Handle(ctx context.Context, r slog.Record) error {
	r = r.Clone()
	r.AddAttrs(slog.String("severity", severidad(r.Level)))
	return h.Handler.Handle(ctx, r)
}

func (h severityHandler) WithAttrs(attrs []slog.Attr) slog.Handler {
	return severityHandler{h.Handler.WithAttrs(attrs)}
}

func (h severityHandler) WithGroup(name string) slog.Handler {
	return severityHandler{h.Handler.WithGroup(name)}
}

// nombreNivel normaliza niveles intermedios (ej. INFO+2) al nivel base.
func nombreNivel(l slog.Level) string {
	switch {
	case l >= slog.LevelError:
		return "ERROR"
	case l >= slog.LevelWarn:
		return "WARN"
	case l >= slog.LevelInfo:
		return "INFO"
	default:
		return "DEBUG"
	}
}

func severidad(l slog.Level) string {
	if s := nombreNivel(l); s != "WARN" {
		return s
	}
	return "WARNING"
}
