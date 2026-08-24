package repository

import (
	"context"
	"database/sql"

	"github.com/academica-vod/playback-service/internal/domain"
)

type EventoRepository interface {
	Insert(ctx context.Context, evento domain.EventoReproduccion) error
}

type mysqlEventoRepository struct {
	db *sql.DB
}

func NewMySQLEventoRepository(db *sql.DB) EventoRepository {
	return &mysqlEventoRepository{db: db}
}

func (r *mysqlEventoRepository) Insert(ctx context.Context, evento domain.EventoReproduccion) error {
	_, err := r.db.ExecContext(ctx,
		`INSERT INTO evento_reproduccion (usuario_id_ref, clase_id_ref, tipo_evento, segundo_actual)
		 VALUES (?, ?, ?, ?)`,
		evento.UsuarioID, evento.ClaseID, evento.TipoEvento, evento.SegundoActual,
	)
	return err
}
