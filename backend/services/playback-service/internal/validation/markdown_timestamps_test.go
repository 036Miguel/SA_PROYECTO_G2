package validation

import "testing"

func TestValidateNoteTimestamps(t *testing.T) {
	const duracion = 3600 // clase de 1 hora

	cases := []struct {
		name      string
		contenido string
		duracion  int
		wantErr   bool
	}{
		{"apunte sin ninguna marca", "# Resumen\n\nSolo texto en Markdown.", duracion, false},
		{"marca MM:SS valida", "[18:45] Inversion de dependencias", duracion, false},
		{"marca HH:MM:SS valida", "[00:59:30] Cierre de la clase", duracion, false},
		{"varias marcas validas", "[00:00] Intro\n[12:30] Teoria\n[35:10] Codigo", duracion, false},
		{"minutos mayores a 59 en forma MM:SS", "[90:00] Minuto noventa", 6000, false},
		{"segundos invalidos", "[18:75] Marca rota", duracion, true},
		{"minutos invalidos en HH:MM:SS", "[01:75:00] Marca rota", duracion, true},
		{"marca que excede la duracion", "[61:00] Fuera de rango", duracion, true},
		{"marca exactamente igual a la duracion", "[60:00] Justo al final", duracion, false},
		{"duracion desconocida no aplica limite", "[999:00] Clase importada por CSV", 0, false},
		{"una marca valida y otra invalida", "[10:00] Bien\n[10:99] Mal", duracion, true},
		{"texto con corchetes que no son marcas", "Ver [1] y [nota] al pie.", duracion, false},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			err := ValidateNoteTimestamps(c.contenido, c.duracion)
			if c.wantErr && err == nil {
				t.Errorf("esperaba error, no hubo ninguno")
			}
			if !c.wantErr && err != nil {
				t.Errorf("no esperaba error, obtuve: %v", err)
			}
		})
	}
}

func TestExtraerMarcasTiempo(t *testing.T) {
	contenido := "[00:00] Intro\ntexto\n[12:30] Teoria\n[01:00:05] Cierre"

	marcas := ExtraerMarcasTiempo(contenido)
	if len(marcas) != 3 {
		t.Fatalf("esperaba 3 marcas, obtuve %d", len(marcas))
	}

	esperados := []int{0, 750, 3605}
	for i, esperado := range esperados {
		if marcas[i].Segundos != esperado {
			t.Errorf("marca %d (%s): esperaba %d s, obtuve %d s",
				i, marcas[i].Texto, esperado, marcas[i].Segundos)
		}
	}
}

func TestExtraerMarcasTiempo_OmiteMalFormadas(t *testing.T) {
	marcas := ExtraerMarcasTiempo("[10:00] Bien\n[10:99] Mal")
	if len(marcas) != 1 {
		t.Fatalf("esperaba 1 marca extraida, obtuve %d", len(marcas))
	}
	if marcas[0].Segundos != 600 {
		t.Errorf("esperaba 600 s, obtuve %d s", marcas[0].Segundos)
	}

	if err := ValidateNoteTimestamps("[10:00] Bien\n[10:99] Mal", 3600); err == nil {
		t.Error("la validacion deberia rechazar la marca mal formada")
	}
}
