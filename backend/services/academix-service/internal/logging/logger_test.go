package logging

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"strings"
	"testing"
	"time"
)

func decodificar(t *testing.T, buf *bytes.Buffer) map[string]any {
	t.Helper()
	linea := strings.TrimSpace(buf.String())
	if strings.Contains(linea, "\n") {
		t.Fatalf("se esperaba una sola linea de log, obtenido:\n%s", linea)
	}
	var campos map[string]any
	if err := json.Unmarshal([]byte(linea), &campos); err != nil {
		t.Fatalf("la linea no es JSON valido: %v\n%s", err, linea)
	}
	return campos
}

func TestNew_LogContract(t *testing.T) {
	var buf bytes.Buffer
	logger := New(&buf, "prod", slog.LevelDebug)

	logger.Info("Servidor iniciado", "event.category", "integration")
	campos := decodificar(t, &buf)

	esperados := map[string]string{
		"log.level":           "INFO",
		"severity":            "INFO",
		"message":             "Servidor iniciado",
		"service.name":        "academix-service",
		"service.system":      "yousac",
		"service.environment": "prod",
		"event.category":      "integration",
	}
	for k, v := range esperados {
		if campos[k] != v {
			t.Errorf("campo %q: esperado %q, obtenido %v", k, v, campos[k])
		}
	}

	// Las llaves por defecto de slog no deben aparecer: se renombran.
	for _, k := range []string{"time", "level", "msg"} {
		if _, ok := campos[k]; ok {
			t.Errorf("la llave por defecto %q no debe estar en la salida", k)
		}
	}

	ts, ok := campos["@timestamp"].(string)
	if !ok {
		t.Fatalf("@timestamp ausente o no es string: %v", campos["@timestamp"])
	}
	if _, err := time.Parse("2006-01-02T15:04:05.000Z07:00", ts); err != nil {
		t.Errorf("@timestamp %q no es RFC3339 con milisegundos: %v", ts, err)
	}
	if !strings.HasSuffix(ts, "Z") {
		t.Errorf("@timestamp %q debe estar en UTC", ts)
	}
}

func TestNew_LevelToSeverity(t *testing.T) {
	casos := []struct {
		nombre    string
		log       func(*slog.Logger)
		logLevel  string
		severidad string
	}{
		{"debug", func(l *slog.Logger) { l.Debug("x") }, "DEBUG", "DEBUG"},
		{"info", func(l *slog.Logger) { l.Info("x") }, "INFO", "INFO"},
		{"warn", func(l *slog.Logger) { l.Warn("x") }, "WARN", "WARNING"},
		{"error", func(l *slog.Logger) { l.Error("x") }, "ERROR", "ERROR"},
	}
	for _, c := range casos {
		t.Run(c.nombre, func(t *testing.T) {
			var buf bytes.Buffer
			c.log(New(&buf, "dev", slog.LevelDebug))
			campos := decodificar(t, &buf)
			if campos["log.level"] != c.logLevel {
				t.Errorf("log.level: esperado %q, obtenido %v", c.logLevel, campos["log.level"])
			}
			if campos["severity"] != c.severidad {
				t.Errorf("severity: esperado %q, obtenido %v", c.severidad, campos["severity"])
			}
		})
	}
}

func TestNew_WithKeepsContract(t *testing.T) {
	var buf bytes.Buffer
	New(&buf, "dev", slog.LevelInfo).With("correlation_id", "abc-123").Warn("Academix lento")
	campos := decodificar(t, &buf)

	if campos["correlation_id"] != "abc-123" {
		t.Errorf("correlation_id esperado abc-123, obtenido %v", campos["correlation_id"])
	}
	if campos["severity"] != "WARNING" || campos["service.name"] != "academix-service" {
		t.Errorf("With no debe perder severity ni campos estaticos: %v", campos)
	}
}

func TestNew_RespectsMinimumLevel(t *testing.T) {
	var buf bytes.Buffer
	New(&buf, "dev", slog.LevelInfo).Debug("no debe salir")
	if buf.Len() != 0 {
		t.Fatalf("DEBUG no debe emitirse con nivel minimo INFO: %s", buf.String())
	}
}
