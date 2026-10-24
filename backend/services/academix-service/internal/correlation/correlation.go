// Package correlation transporta el correlation_id (D12) dentro del
// context.Context, desde la metadata gRPC hasta los clientes salientes.
package correlation

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"log/slog"
)

// MetadataKey es la llave de metadata gRPC y HeaderName el header HTTP.
const (
	MetadataKey = "x-correlation-id"
	HeaderName  = "X-Correlation-Id"
	maxLen      = 128
)

type ctxKey struct{}

// With guarda el id en el contexto.
func With(ctx context.Context, id string) context.Context {
	return context.WithValue(ctx, ctxKey{}, id)
}

// From devuelve el id guardado o "" si no hay.
func From(ctx context.Context) string {
	id, _ := ctx.Value(ctxKey{}).(string)
	return id
}

// Attr es el atributo de log listo para slog.
func Attr(ctx context.Context) slog.Attr {
	return slog.String("correlation_id", From(ctx))
}

// Sanitize acepta el id recibido solo si es corto y de caracteres seguros
// (evita inyectar saltos de linea en headers o logs); si no, genera uno.
func Sanitize(id string) string {
	if id == "" || len(id) > maxLen {
		return New()
	}
	for _, r := range id {
		ok := r == '-' || r == '_' || r == '.' ||
			(r >= '0' && r <= '9') || (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z')
		if !ok {
			return New()
		}
	}
	return id
}

// New genera un id aleatorio de 32 caracteres hexadecimales.
func New() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
