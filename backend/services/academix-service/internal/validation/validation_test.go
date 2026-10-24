package validation

import (
	"strings"
	"testing"
)

func TestValidadores(t *testing.T) {
	casos := []struct {
		nombre string
		ok     bool
		got    bool
	}{
		{"curso valido", true, CodigoCurso("AED")},
		{"curso con guion", true, CodigoCurso("SO1-B")},
		{"curso vacio", false, CodigoCurso("")},
		{"curso con separador de llave", false, CodigoCurso("AED:stale")},
		{"curso demasiado largo", false, CodigoCurso(strings.Repeat("A", 21))},
		{"uuid valido", true, Identificador("6f1c2a5e-0000-4000-8000-000000000001")},
		{"id con barra", false, Identificador("../certificates")},
		{"id vacio", false, Identificador("")},
		{"llave idempotente", true, IdempotencyKey("res-1:abc_2.x")},
		{"llave con espacio", false, IdempotencyKey("a b")},
		{"llave vacia", false, IdempotencyKey("")},
		{"usuario positivo", true, UsuarioID(1)},
		{"usuario cero", false, UsuarioID(0)},
	}
	for _, c := range casos {
		t.Run(c.nombre, func(t *testing.T) {
			if c.got != c.ok {
				t.Fatalf("esperado %v, obtenido %v", c.ok, c.got)
			}
		})
	}
}
