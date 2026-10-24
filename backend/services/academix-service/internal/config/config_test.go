package config

import (
	"strings"
	"testing"
)

// lookupDe simula el entorno con un mapa, sin tocar las variables reales
// del proceso (las pruebas no dependen de la maquina donde corren).
func lookupDe(env map[string]string) func(string) (string, bool) {
	return func(key string) (string, bool) {
		v, ok := env[key]
		return v, ok
	}
}

func TestLoadFrom_Defaults(t *testing.T) {
	cfg := LoadFrom(lookupDe(nil))

	casos := []struct {
		nombre, obtenido, esperado string
	}{
		{"puerto gRPC", cfg.GRPCPort, "50055"},
		{"identity", cfg.IdentityGRPCAddr, "identity-service:50051"},
		{"redis host", cfg.RedisHost, "redis"},
		{"redis port", cfg.RedisPort, "6379"},
		{"entorno", cfg.ServiceEnv, "dev"},
		{"academix url", cfg.AcademixBaseURL, ""},
		{"academix secret", cfg.AcademixJWTSecret, ""},
	}
	for _, c := range casos {
		t.Run(c.nombre, func(t *testing.T) {
			if c.obtenido != c.esperado {
				t.Errorf("esperado %q, obtenido %q", c.esperado, c.obtenido)
			}
		})
	}
	if got := cfg.RedisAddr(); got != "redis:6379" {
		t.Errorf("RedisAddr esperado redis:6379, obtenido %q", got)
	}
}

func TestLoadFrom_EnvOverrides(t *testing.T) {
	cfg := LoadFrom(lookupDe(map[string]string{
		"PORT":                "6000",
		"ACADEMIX_BASE_URL":   "https://academix.example.test",
		"ACADEMIX_JWT_SECRET": "secreto-de-prueba",
		"IDENTITY_GRPC_ADDR":  "localhost:50051",
		"REDIS_HOST":          "localhost",
		"REDIS_PORT":          "6380",
		"SERVICE_ENV":         "prod",
	}))

	esperado := Config{
		GRPCPort:          "6000",
		AcademixBaseURL:   "https://academix.example.test",
		AcademixJWTSecret: "secreto-de-prueba",
		IdentityGRPCAddr:  "localhost:50051",
		RedisHost:         "localhost",
		RedisPort:         "6380",
		ServiceEnv:        "prod",
	}
	if *cfg != esperado {
		t.Fatalf("esperado %+v, obtenido %+v", esperado, *cfg)
	}
}

func TestLoadFrom_EmptyValueUsesDefault(t *testing.T) {
	cfg := LoadFrom(lookupDe(map[string]string{"PORT": "", "SERVICE_ENV": ""}))
	if cfg.GRPCPort != "50055" || cfg.ServiceEnv != "dev" {
		t.Fatalf("una variable vacia debe usar el default, obtenido %+v", *cfg)
	}
}

func TestValidate(t *testing.T) {
	casos := []struct {
		nombre    string
		env       map[string]string
		faltantes []string
	}{
		{
			nombre:    "sin valores de Academix",
			env:       nil,
			faltantes: []string{"ACADEMIX_BASE_URL", "ACADEMIX_JWT_SECRET"},
		},
		{
			nombre:    "solo falta el secreto",
			env:       map[string]string{"ACADEMIX_BASE_URL": "https://academix.example.test"},
			faltantes: []string{"ACADEMIX_JWT_SECRET"},
		},
		{
			nombre:    "solo falta la URL",
			env:       map[string]string{"ACADEMIX_JWT_SECRET": "secreto-de-prueba"},
			faltantes: []string{"ACADEMIX_BASE_URL"},
		},
		{
			nombre: "completa",
			env: map[string]string{
				"ACADEMIX_BASE_URL":   "https://academix.example.test",
				"ACADEMIX_JWT_SECRET": "secreto-de-prueba",
			},
		},
	}
	for _, c := range casos {
		t.Run(c.nombre, func(t *testing.T) {
			err := LoadFrom(lookupDe(c.env)).Validate()
			if len(c.faltantes) == 0 {
				if err != nil {
					t.Fatalf("no esperaba error, obtuve %v", err)
				}
				return
			}
			if err == nil {
				t.Fatalf("esperaba error por %v", c.faltantes)
			}
			for _, key := range c.faltantes {
				if !strings.Contains(err.Error(), key) {
					t.Errorf("el error %q debe mencionar %s", err, key)
				}
			}
		})
	}
}
