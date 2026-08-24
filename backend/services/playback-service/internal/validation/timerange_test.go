package validation

import "testing"

func TestValidateChapterTimeRange(t *testing.T) {
	existingStarts := []int{0, 750}
	existingOrdenes := []int{0, 1}

	cases := []struct {
		name             string
		startSeconds     int
		orden            int
		duracionSegundos int
		wantErr          bool
	}{
		{"rango valido sin colisiones", 2100, 2, 3600, false},
		{"tiempo de inicio negativo", -1, 2, 3600, true},
		{"tiempo de inicio igual a la duracion", 3600, 2, 3600, true},
		{"tiempo de inicio mayor a la duracion", 4000, 2, 3600, true},
		{"orden negativo", 2100, -1, 3600, true},
		{"tiempo de inicio duplicado", 750, 2, 3600, true},
		{"orden duplicado", 2100, 1, 3600, true},
		{"duracion desconocida (0) no aplica limite superior", 999999, 5, 0, false},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			err := ValidateChapterTimeRange(c.startSeconds, c.orden, c.duracionSegundos, existingStarts, existingOrdenes)
			if c.wantErr && err == nil {
				t.Errorf("esperaba error, no hubo ninguno")
			}
			if !c.wantErr && err != nil {
				t.Errorf("no esperaba error, obtuve: %v", err)
			}
		})
	}
}

func TestValidateChapterTimeRange_PrimerCapitulo(t *testing.T) {
	err := ValidateChapterTimeRange(0, 0, 3600, []int{}, []int{})
	if err != nil {
		t.Errorf("el primer capitulo de una clase vacia deberia ser valido, obtuve: %v", err)
	}
}
