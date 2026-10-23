// Package cache define la interfaz Cache (L de SOLID: Redis y memoria son
// intercambiables) y las llaves/TTL de design.md 6 y 7.2.
package cache

import (
	"context"
	"strconv"
	"sync"
	"time"
)

// Cache guarda bytes con TTL. Get devuelve ok=false en un miss; err solo
// cuando el almacen fallo (el servicio lo registra y sigue sin cache).
type Cache interface {
	Get(ctx context.Context, key string) ([]byte, bool, error)
	Set(ctx context.Context, key string, value []byte, ttl time.Duration) error
	Delete(ctx context.Context, keys ...string) error
}

const (
	TalleresTTL      = 60 * time.Second
	TalleresStaleTTL = 24 * time.Hour
	PerfilTTL        = 5 * time.Minute
)

func TalleresKey(codigo string) string      { return "academix:talleres:" + codigo }
func TalleresStaleKey(codigo string) string { return TalleresKey(codigo) + ":stale" }
func PerfilKey(usuarioID int64) string      { return "yousac:perfil:" + strconv.FormatInt(usuarioID, 10) }

// EventoCursoKey recuerda a que curso pertenece un evento, para invalidar
// academix:talleres:<codigo> tras una reserva (el request solo trae eventoId).
func EventoCursoKey(eventoID string) string { return "academix:evento-curso:" + eventoID }

type entrada struct {
	valor  []byte
	ttl    time.Duration
	expira time.Time
}

// Memory es la implementacion en memoria para pruebas.
type Memory struct {
	mu    sync.Mutex
	datos map[string]entrada
	now   func() time.Time
}

func NewMemory() *Memory {
	return &Memory{datos: map[string]entrada{}, now: time.Now}
}

func (m *Memory) Get(_ context.Context, key string) ([]byte, bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	e, ok := m.datos[key]
	if !ok || !m.now().Before(e.expira) {
		delete(m.datos, key)
		return nil, false, nil
	}
	return append([]byte(nil), e.valor...), true, nil
}

func (m *Memory) Set(_ context.Context, key string, value []byte, ttl time.Duration) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.datos[key] = entrada{valor: append([]byte(nil), value...), ttl: ttl, expira: m.now().Add(ttl)}
	return nil
}

func (m *Memory) Delete(_ context.Context, keys ...string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, k := range keys {
		delete(m.datos, k)
	}
	return nil
}

// TTL devuelve el TTL con que se guardo la llave (solo para pruebas).
func (m *Memory) TTL(key string) (time.Duration, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	e, ok := m.datos[key]
	return e.ttl, ok
}
