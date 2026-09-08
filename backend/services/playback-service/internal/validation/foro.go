package validation

import "fmt"

// MaxCuerpoDudaBytes limita el tamano de una duda o de una respuesta
// del Foro (texto plano, no Markdown enriquecido).
const MaxCuerpoDudaBytes = 4 * 1024

type ForoError struct {
	Reason string
}

func (e *ForoError) Error() string { return e.Reason }

// ValidarSegundoVideo comprueba que el segundo al que se ancla una duda
// este dentro de [0, duracionSegundos]. Cuando la duracion es desconocida
// (<= 0, p. ej. clases importadas por CSV) solo se exige que no sea
// negativo, igual criterio que ValidateNoteTimestamps para los apuntes.
func ValidarSegundoVideo(segundo int32, duracionSegundos int) error {
	if segundo < 0 {
		return &ForoError{Reason: "el segundo del video no puede ser negativo"}
	}
	if duracionSegundos > 0 && int(segundo) > duracionSegundos {
		return &ForoError{Reason: fmt.Sprintf(
			"el segundo %d supera la duracion de la clase (%d s)", segundo, duracionSegundos,
		)}
	}
	return nil
}
