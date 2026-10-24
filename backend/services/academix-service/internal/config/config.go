package config

import (
	"fmt"
	"os"
	"strings"

	"github.com/joho/godotenv"
)

// Config agrupa todas las variables de entorno del servicio. Se carga una
// sola vez al arrancar (ver main.go), igual que en playback-service.
type Config struct {
	GRPCPort          string
	AcademixBaseURL   string
	AcademixJWTSecret string
	IdentityGRPCAddr  string
	RedisHost         string
	RedisPort         string
	ServiceEnv        string
}

// Load lee el .env local (si existe) y luego el entorno del proceso. En
// Docker/K8s no hay .env: las variables llegan inyectadas.
func Load() *Config {
	_ = godotenv.Load()
	return LoadFrom(os.LookupEnv)
}

// LoadFrom es la version pura del cargador: recibe la funcion de busqueda
// para poder probarlo sin tocar el entorno real. No falla por valores de
// Academix faltantes; eso lo decide quien llame a Validate.
func LoadFrom(lookup func(string) (string, bool)) *Config {
	get := func(key, fallback string) string {
		if v, ok := lookup(key); ok && v != "" {
			return v
		}
		return fallback
	}
	return &Config{
		GRPCPort:          get("PORT", "50055"),
		AcademixBaseURL:   get("ACADEMIX_BASE_URL", ""),
		AcademixJWTSecret: get("ACADEMIX_JWT_SECRET", ""),
		IdentityGRPCAddr:  get("IDENTITY_GRPC_ADDR", "identity-service:50051"),
		RedisHost:         get("REDIS_HOST", "redis"),
		RedisPort:         get("REDIS_PORT", "6379"),
		ServiceEnv:        get("SERVICE_ENV", "dev"),
	}
}

// Validate reporta las variables necesarias para hablar con Academix que
// faltan. El esqueleto arranca igual sin ellas; la logica de integracion
// (T09) debe consultarlo antes de firmar peticiones.
func (c *Config) Validate() error {
	var faltantes []string
	if c.AcademixBaseURL == "" {
		faltantes = append(faltantes, "ACADEMIX_BASE_URL")
	}
	if c.AcademixJWTSecret == "" {
		faltantes = append(faltantes, "ACADEMIX_JWT_SECRET")
	}
	if len(faltantes) > 0 {
		return fmt.Errorf("faltan variables de entorno de Academix: %s", strings.Join(faltantes, ", "))
	}
	return nil
}

// RedisAddr devuelve host:puerto listo para el cliente de Redis.
func (c *Config) RedisAddr() string {
	return c.RedisHost + ":" + c.RedisPort
}
