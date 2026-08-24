package config

import (
	"fmt"
	"os"

	"github.com/joho/godotenv"
)

// Config agrupa todas las variables de entorno del servicio. Se carga
// una sola vez al arrancar (ver main.go), evitando leer os.Getenv
// disperso por todo el codigo.
type Config struct {
	GRPCPort   string
	DBHost     string
	DBPort     string
	DBName     string
	DBUser     string
	DBPassword string
}

func Load() (*Config, error) {
	_ = godotenv.Load() // si no existe .env (ej. en Docker se inyectan env vars directas), se ignora

	cfg := &Config{
		GRPCPort:   getEnv("GRPC_PORT", "50052"),
		DBHost:     os.Getenv("DB_HOST"),
		DBPort:     getEnv("DB_PORT", "3306"),
		DBName:     os.Getenv("DB_NAME"),
		DBUser:     os.Getenv("DB_USER"),
		DBPassword: os.Getenv("DB_PASSWORD"),
	}

	if cfg.DBHost == "" || cfg.DBName == "" || cfg.DBUser == "" {
		return nil, fmt.Errorf("faltan variables de entorno obligatorias: DB_HOST, DB_NAME, DB_USER")
	}

	return cfg, nil
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
