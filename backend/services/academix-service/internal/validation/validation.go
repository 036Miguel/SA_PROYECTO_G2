// Package validation agrupa funciones puras (sin red ni disco) que validan
// la entrada antes de usarla en llaves de cache o rutas HTTP.
package validation

import "regexp"

var (
	codigoCurso   = regexp.MustCompile(`^[A-Za-z0-9_-]{1,20}$`)
	identificador = regexp.MustCompile(`^[A-Za-z0-9-]{1,64}$`)
	llaveIdem     = regexp.MustCompile(`^[A-Za-z0-9_.:-]{1,128}$`)
)

// CodigoCurso valida curso.codigo (D3): MADISC, AED, BD1, etc.
func CodigoCurso(s string) bool { return codigoCurso.MatchString(s) }

// Identificador valida eventoId, trackingId y certificadoId (UUID u otro id
// alfanumerico con guiones).
func Identificador(s string) bool { return identificador.MatchString(s) }

// IdempotencyKey valida la llave que manda el frontend.
func IdempotencyKey(s string) bool { return llaveIdem.MatchString(s) }

// UsuarioID valida el id que llega del gateway.
func UsuarioID(id int64) bool { return id > 0 }
