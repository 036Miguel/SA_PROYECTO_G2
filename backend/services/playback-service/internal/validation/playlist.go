package validation

import (
	"crypto/rand"
	"fmt"
	"math/big"
	"strings"
	"unicode/utf8"
)

const (
	MaxNombrePlaylist      = 120
	MaxDescripcionPlaylist = 500
	MaxBaseSlug            = 60
	LongitudSufijoSlug     = 6
)

const alfabetoSufijo = "abcdefghijklmnopqrstuvwxyz0123456789"

type PlaylistError struct {
	Reason string
}

func (e *PlaylistError) Error() string { return e.Reason }

func ValidarNombrePlaylist(nombre string) (string, error) {
	nombre = strings.TrimSpace(nombre)
	if nombre == "" {
		return "", &PlaylistError{Reason: "el nombre de la playlist es obligatorio"}
	}
	if utf8.RuneCountInString(nombre) > MaxNombrePlaylist {
		return "", &PlaylistError{Reason: fmt.Sprintf(
			"el nombre de la playlist no puede superar %d caracteres", MaxNombrePlaylist,
		)}
	}
	return nombre, nil
}

func ValidarDescripcionPlaylist(descripcion string) (string, error) {
	descripcion = strings.TrimSpace(descripcion)
	if utf8.RuneCountInString(descripcion) > MaxDescripcionPlaylist {
		return "", &PlaylistError{Reason: fmt.Sprintf(
			"la descripcion no puede superar %d caracteres", MaxDescripcionPlaylist,
		)}
	}
	return descripcion, nil
}

var reemplazoAcentos = strings.NewReplacer(
	"á", "a", "é", "e", "í", "i", "ó", "o", "ú", "u",
	"à", "a", "è", "e", "ì", "i", "ò", "o", "ù", "u",
	"ä", "a", "ë", "e", "ï", "i", "ö", "o", "ü", "u",
	"â", "a", "ê", "e", "î", "i", "ô", "o", "û", "u",
	"ñ", "n", "ç", "c",
)

func GenerarSlug(nombre, sufijo string) string {
	base := reemplazoAcentos.Replace(strings.ToLower(nombre))

	var sb strings.Builder
	guionPendiente := false
	for _, r := range base {
		esValido := (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9')
		if !esValido {
			guionPendiente = sb.Len() > 0
			continue
		}
		if guionPendiente {
			sb.WriteByte('-')
			guionPendiente = false
		}
		sb.WriteRune(r)
	}

	limpio := sb.String()
	if len(limpio) > MaxBaseSlug {
		limpio = strings.TrimRight(limpio[:MaxBaseSlug], "-")
	}
	if limpio == "" {
		limpio = "playlist"
	}
	return limpio + "-" + sufijo
}

func NuevoSufijoSlug() string {
	b := make([]byte, LongitudSufijoSlug)
	limite := big.NewInt(int64(len(alfabetoSufijo)))
	for i := range b {
		n, err := rand.Int(rand.Reader, limite)
		if err != nil {
			b[i] = alfabetoSufijo[0]
			continue
		}
		b[i] = alfabetoSufijo[n.Int64()]
	}
	return string(b)
}

func ValidarPermutacion(actual, propuesta []int64) error {
	if len(propuesta) != len(actual) {
		return &PlaylistError{Reason: fmt.Sprintf(
			"el nuevo orden debe incluir exactamente %d clases, llegaron %d", len(actual), len(propuesta),
		)}
	}

	pendientes := make(map[int64]bool, len(actual))
	for _, id := range actual {
		pendientes[id] = true
	}
	vistos := make(map[int64]bool, len(propuesta))
	for _, id := range propuesta {
		if vistos[id] {
			return &PlaylistError{Reason: fmt.Sprintf("la clase %d aparece repetida en el nuevo orden", id)}
		}
		vistos[id] = true
		if !pendientes[id] {
			return &PlaylistError{Reason: fmt.Sprintf("la clase %d no pertenece a la playlist", id)}
		}
	}
	return nil
}
