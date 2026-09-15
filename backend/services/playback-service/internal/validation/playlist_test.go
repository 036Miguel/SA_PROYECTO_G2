package validation

import (
	"regexp"
	"strings"
	"testing"
	"unicode/utf8"
)

func TestValidarNombrePlaylist(t *testing.T) {
	cases := []struct {
		name    string
		nombre  string
		want    string
		wantErr bool
	}{
		{"nombre valido", "Repaso Parcial 1", "Repaso Parcial 1", false},
		{"se recortan los espacios", "   Repaso Parcial 1  ", "Repaso Parcial 1", false},
		{"vacio", "", "", true},
		{"solo espacios", "     ", "", true},
		{"exactamente en el maximo", strings.Repeat("a", MaxNombrePlaylist), strings.Repeat("a", MaxNombrePlaylist), false},
		{"excede el maximo", strings.Repeat("a", MaxNombrePlaylist+1), "", true},
		{"maximo con tildes cuenta caracteres", strings.Repeat("á", MaxNombrePlaylist), strings.Repeat("á", MaxNombrePlaylist), false},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, err := ValidarNombrePlaylist(c.nombre)
			if c.wantErr {
				if err == nil {
					t.Errorf("esperaba error, no hubo ninguno")
				}
				return
			}
			if err != nil {
				t.Fatalf("no esperaba error, obtuve: %v", err)
			}
			if got != c.want {
				t.Errorf("esperaba %q, obtuve %q", c.want, got)
			}
		})
	}
}

func TestValidarDescripcionPlaylist(t *testing.T) {
	cases := []struct {
		name        string
		descripcion string
		wantErr     bool
	}{
		{"vacia es valida", "", false},
		{"texto normal", "Clases para el segundo parcial", false},
		{"exactamente en el maximo", strings.Repeat("b", MaxDescripcionPlaylist), false},
		{"excede el maximo", strings.Repeat("b", MaxDescripcionPlaylist+1), true},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			_, err := ValidarDescripcionPlaylist(c.descripcion)
			if c.wantErr && err == nil {
				t.Errorf("esperaba error, no hubo ninguno")
			}
			if !c.wantErr && err != nil {
				t.Errorf("no esperaba error, obtuve: %v", err)
			}
		})
	}
}

func TestValidarPlaylist_DevuelvePlaylistError(t *testing.T) {
	_, err := ValidarNombrePlaylist("")
	if _, ok := err.(*PlaylistError); !ok {
		t.Fatalf("esperaba *PlaylistError, obtuve %T", err)
	}
	if err.Error() != "el nombre de la playlist es obligatorio" {
		t.Errorf("mensaje inesperado: %q", err.Error())
	}
}

var formatoSlug = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)

func TestGenerarSlug(t *testing.T) {
	cases := []struct {
		name   string
		nombre string
		want   string
	}{
		{"nombre simple", "Repaso Parcial 1", "repaso-parcial-1-abc123"},
		{"quita tildes y enie", "Guía de Laboratorio — Diseño", "guia-de-laboratorio-diseno-abc123"},
		{"colapsa separadores repetidos", "Arq.  de   Computadoras!!", "arq-de-computadoras-abc123"},
		{"sin guiones al inicio ni al final", "  --Compiladores--  ", "compiladores-abc123"},
		{"nombre solo con simbolos usa prefijo por defecto", "¡¿??!", "playlist-abc123"},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got := GenerarSlug(c.nombre, "abc123")
			if got != c.want {
				t.Errorf("esperaba %q, obtuve %q", c.want, got)
			}
			if !formatoSlug.MatchString(got) {
				t.Errorf("el slug %q no cumple el formato [a-z0-9-]", got)
			}
		})
	}
}

func TestGenerarSlug_EsDeterministaParaElMismoSufijo(t *testing.T) {
	a := GenerarSlug("Repaso Final", "zz9999")
	b := GenerarSlug("Repaso Final", "zz9999")
	if a != b {
		t.Errorf("el mismo nombre y sufijo deberian dar el mismo slug: %q vs %q", a, b)
	}
}

func TestGenerarSlug_RecortaLaBaseLarga(t *testing.T) {
	got := GenerarSlug(strings.Repeat("palabra ", 30), "abc123")
	base := strings.TrimSuffix(got, "-abc123")

	if len(base) > MaxBaseSlug {
		t.Errorf("la base deberia medir como maximo %d, mide %d", MaxBaseSlug, len(base))
	}
	if strings.HasSuffix(base, "-") {
		t.Errorf("la base recortada no deberia terminar en guion: %q", base)
	}
	if len(got) > 80 {
		t.Errorf("el slug completo no deberia superar 80 caracteres, mide %d", len(got))
	}
}

func TestNuevoSufijoSlug(t *testing.T) {
	sufijo := NuevoSufijoSlug()
	if utf8.RuneCountInString(sufijo) != LongitudSufijoSlug {
		t.Errorf("esperaba %d caracteres, obtuve %q", LongitudSufijoSlug, sufijo)
	}
	if !regexp.MustCompile(`^[a-z0-9]+$`).MatchString(sufijo) {
		t.Errorf("el sufijo %q deberia contener solo [a-z0-9]", sufijo)
	}
	primero, segundo := NuevoSufijoSlug(), NuevoSufijoSlug()
	if primero == segundo {
		t.Errorf("dos sufijos consecutivos no deberian coincidir: %q", primero)
	}
}

func TestValidarPermutacion(t *testing.T) {
	actual := []int64{10, 20, 30}

	cases := []struct {
		name      string
		propuesta []int64
		wantErr   bool
	}{
		{"mismo orden", []int64{10, 20, 30}, false},
		{"orden invertido", []int64{30, 20, 10}, false},
		{"falta una clase", []int64{10, 20}, true},
		{"sobra una clase", []int64{10, 20, 30, 40}, true},
		{"clase ajena con la misma longitud", []int64{10, 20, 99}, true},
		{"clase repetida con la misma longitud", []int64{10, 10, 30}, true},
		{"vacia contra playlist con clases", []int64{}, true},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			err := ValidarPermutacion(actual, c.propuesta)
			if c.wantErr && err == nil {
				t.Errorf("esperaba error, no hubo ninguno")
			}
			if !c.wantErr && err != nil {
				t.Errorf("no esperaba error, obtuve: %v", err)
			}
		})
	}
}

func TestValidarPermutacion_PlaylistVacia(t *testing.T) {
	if err := ValidarPermutacion([]int64{}, []int64{}); err != nil {
		t.Errorf("reordenar una playlist vacia con una lista vacia es valido, obtuve: %v", err)
	}
}
