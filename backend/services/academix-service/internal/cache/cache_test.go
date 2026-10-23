package cache

import (
	"context"
	"testing"
	"time"
)

func TestKeys(t *testing.T) {
	casos := map[string]string{
		TalleresKey("AED"):      "academix:talleres:AED",
		TalleresStaleKey("AED"): "academix:talleres:AED:stale",
		PerfilKey(42):           "yousac:perfil:42",
		EventoCursoKey("e-1"):   "academix:evento-curso:e-1",
	}
	for got, want := range casos {
		if got != want {
			t.Errorf("esperado %q, obtenido %q", want, got)
		}
	}
	if TalleresTTL != 60*time.Second || TalleresStaleTTL != 24*time.Hour || PerfilTTL != 5*time.Minute {
		t.Fatalf("TTLs fuera de design 7.2: %v %v %v", TalleresTTL, TalleresStaleTTL, PerfilTTL)
	}
}

func TestMemory_SetGetDelete(t *testing.T) {
	ctx := context.Background()
	m := NewMemory()

	if _, ok, err := m.Get(ctx, "x"); ok || err != nil {
		t.Fatalf("miss esperado, obtenido ok=%v err=%v", ok, err)
	}
	if err := m.Set(ctx, "x", []byte("v"), time.Minute); err != nil {
		t.Fatal(err)
	}
	v, ok, err := m.Get(ctx, "x")
	if !ok || err != nil || string(v) != "v" {
		t.Fatalf("hit esperado, obtenido %q ok=%v err=%v", v, ok, err)
	}
	if ttl, _ := m.TTL("x"); ttl != time.Minute {
		t.Errorf("TTL esperado 1m, obtenido %v", ttl)
	}
	if err := m.Delete(ctx, "x"); err != nil {
		t.Fatal(err)
	}
	if _, ok, _ := m.Get(ctx, "x"); ok {
		t.Fatal("la llave debio borrarse")
	}
}

func TestMemory_Expira(t *testing.T) {
	ctx := context.Background()
	ahora := time.Unix(1000, 0)
	m := NewMemory()
	m.now = func() time.Time { return ahora }

	_ = m.Set(ctx, "x", []byte("v"), time.Second)
	ahora = ahora.Add(2 * time.Second)
	if _, ok, _ := m.Get(ctx, "x"); ok {
		t.Fatal("la llave debio expirar")
	}
}

func TestRedis_ErrorSinServidor(t *testing.T) {
	// Puerto cerrado: el cliente debe devolver error (el servicio decide
	// ignorarlo), nunca colgarse ni entrar en panico.
	r := NewRedis("127.0.0.1:1", 200*time.Millisecond)
	t.Cleanup(func() { _ = r.Close() })
	ctx := context.Background()

	if _, _, err := r.Get(ctx, "x"); err == nil {
		t.Error("Get debe fallar sin servidor")
	}
	if err := r.Set(ctx, "x", []byte("v"), time.Second); err == nil {
		t.Error("Set debe fallar sin servidor")
	}
	if err := r.Delete(ctx, "x"); err == nil {
		t.Error("Delete debe fallar sin servidor")
	}
}
