package validation

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

type MarcaTiempo struct {
	Texto    string
	Segundos int
}

type NoteTimestampError struct {
	Reason string
}

func (e *NoteTimestampError) Error() string { return e.Reason }

var marcaCandidataRegex = regexp.MustCompile(`\[(\d{1,3}(?::\d{1,3}){1,2})\]`)

func ExtraerMarcasTiempo(contenido string) []MarcaTiempo {
	marcas := make([]MarcaTiempo, 0)
	for _, m := range marcaCandidataRegex.FindAllStringSubmatch(contenido, -1) {
		segundos, err := parsearMarca(m[1])
		if err != nil {
			continue
		}
		marcas = append(marcas, MarcaTiempo{Texto: m[0], Segundos: segundos})
	}
	return marcas
}

func ValidateNoteTimestamps(contenido string, duracionSegundos int) error {
	for _, m := range marcaCandidataRegex.FindAllStringSubmatch(contenido, -1) {
		segundos, err := parsearMarca(m[1])
		if err != nil {
			return &NoteTimestampError{
				Reason: fmt.Sprintf("la marca de tiempo %s no tiene un formato valido: %s", m[0], err.Error()),
			}
		}
		if duracionSegundos > 0 && segundos > duracionSegundos {
			return &NoteTimestampError{
				Reason: fmt.Sprintf(
					"la marca de tiempo %s (%d s) supera la duracion de la clase (%d s)",
					m[0], segundos, duracionSegundos,
				),
			}
		}
	}
	return nil
}

func parsearMarca(cuerpo string) (int, error) {
	partes := strings.Split(cuerpo, ":")
	valores := make([]int, 0, len(partes))
	for _, p := range partes {
		v, err := strconv.Atoi(p)
		if err != nil {
			return 0, fmt.Errorf("%q no es un numero", p)
		}
		valores = append(valores, v)
	}

	switch len(valores) {
	case 2:
		minutos, segundos := valores[0], valores[1]
		if segundos > 59 {
			return 0, fmt.Errorf("los segundos deben estar entre 0 y 59")
		}
		return minutos*60 + segundos, nil
	case 3:
		horas, minutos, segundos := valores[0], valores[1], valores[2]
		if minutos > 59 {
			return 0, fmt.Errorf("los minutos deben estar entre 0 y 59")
		}
		if segundos > 59 {
			return 0, fmt.Errorf("los segundos deben estar entre 0 y 59")
		}
		return horas*3600 + minutos*60 + segundos, nil
	default:
		return 0, fmt.Errorf("se esperaba MM:SS o HH:MM:SS")
	}
}
