// Package validation contiene reglas de negocio puras (sin acceso a BD)
// compartidas por los microservicios que manejan marcas de tiempo sobre
// una clase grabada. playback-service ya trabaja con "segundos" en sus
// checkpoints (ver internal/service/playback_service.go), asi que aloja
// aqui, como funcion independiente y testeable, la MISMA regla de
// negocio que catalog-service aplica al crear un capitulo (Fase 2:
// Video Chapters) — ver
// backend/services/catalog-service/src/utils/timeRangeValidator.ts.
package validation

import "fmt"

// ChapterTimeRangeError describe por que un rango de tiempo de capitulo
// es invalido.
type ChapterTimeRangeError struct {
	Reason string
}

func (e *ChapterTimeRangeError) Error() string {
	return e.Reason
}

// ValidateChapterTimeRange valida que un capitulo nuevo/editado tenga
// un tiempo de inicio y un orden validos dentro de una clase, sin
// colisionar con los capitulos ya existentes. Devuelve nil si es valido.
func ValidateChapterTimeRange(startSeconds int, orden int, videoDurationSeconds int, existingStartSeconds []int, existingOrdenes []int) error {
	if startSeconds < 0 {
		return &ChapterTimeRangeError{Reason: "el tiempo de inicio debe ser mayor o igual a 0"}
	}

	if videoDurationSeconds > 0 && startSeconds >= videoDurationSeconds {
		return &ChapterTimeRangeError{
			Reason: "el tiempo de inicio debe ser menor a la duracion total del video",
		}
	}

	if orden < 0 {
		return &ChapterTimeRangeError{Reason: "el orden debe ser mayor o igual a 0"}
	}

	for _, existente := range existingStartSeconds {
		if existente == startSeconds {
			return &ChapterTimeRangeError{
				Reason: fmt.Sprintf("ya existe un capitulo que inicia en el segundo %d", startSeconds),
			}
		}
	}

	for _, existente := range existingOrdenes {
		if existente == orden {
			return &ChapterTimeRangeError{
				Reason: fmt.Sprintf("ya existe un capitulo con el orden %d", orden),
			}
		}
	}

	return nil
}
