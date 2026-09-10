package validation

import "testing"

func TestValidarSegundoVideo(t *testing.T) {
	const duracion = 3600

	cases := []struct {
		name     string
		segundo  int32
		duracion int
		wantErr  bool
	}{
		{"segundo cero", 0, duracion, false},
		{"segundo intermedio valido", 1830, duracion, false},
		{"segundo igual a la duracion", 3600, duracion, false},
		{"segundo negativo", -1, duracion, true},
		{"segundo por encima de la duracion", 3601, duracion, true},
		{"duracion cero no aplica tope", 999999, 0, false},
		{"duracion negativa no aplica tope", 999999, -1, false},
		{"duracion cero sigue rechazando negativos", -5, 0, true},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			err := ValidarSegundoVideo(c.segundo, c.duracion)
			if c.wantErr && err == nil {
				t.Errorf("esperaba error, no hubo ninguno")
			}
			if !c.wantErr && err != nil {
				t.Errorf("no esperaba error, obtuve: %v", err)
			}
		})
	}
}

func TestValidarSegundoVideo_DevuelveForoError(t *testing.T) {
	err := ValidarSegundoVideo(-1, 3600)
	if err == nil {
		t.Fatal("esperaba error")
	}
	if _, ok := err.(*ForoError); !ok {
		t.Errorf("esperaba *ForoError, obtuve %T", err)
	}
	if err.Error() == "" {
		t.Error("el error deberia traer un motivo legible")
	}
}

func TestMaxCuerpoDudaBytes(t *testing.T) {
	if MaxCuerpoDudaBytes != 4*1024 {
		t.Errorf("esperaba 4096 bytes, obtuve %d", MaxCuerpoDudaBytes)
	}
}
