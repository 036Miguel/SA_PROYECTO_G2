package repository

import (
	"context"
	"database/sql"
	"errors"

	"github.com/academica-vod/playback-service/internal/domain"
)

var ErrApunteNotFound = errors.New("apunte no encontrado")

type ApunteRepository interface {
	Upsert(ctx context.Context, ap domain.Apunte) (int64, error)
	FindByUsuarioClase(ctx context.Context, usuarioID, claseID int64) (*domain.Apunte, error)
	ListByUsuario(ctx context.Context, usuarioID int64, limite int32) ([]domain.ApunteResumen, error)
	DeleteByUsuarioClase(ctx context.Context, usuarioID, claseID int64) error
}

type mysqlApunteRepository struct {
	db *sql.DB
}

func NewMySQLApunteRepository(db *sql.DB) ApunteRepository {
	return &mysqlApunteRepository{db: db}
}

func (r *mysqlApunteRepository) Upsert(ctx context.Context, ap domain.Apunte) (int64, error) {
	result, err := r.db.ExecContext(ctx,
		`INSERT INTO apunte (usuario_id_ref, clase_id_ref, contenido_markdown)
		 VALUES (?, ?, ?)
		 ON DUPLICATE KEY UPDATE contenido_markdown = VALUES(contenido_markdown)`,
		ap.UsuarioID, ap.ClaseID, ap.ContenidoMarkdown,
	)
	if err != nil {
		return 0, err
	}

	apunteID, err := result.LastInsertId()
	if err != nil || apunteID == 0 {
		var existingID int64
		queryErr := r.db.QueryRowContext(ctx,
			`SELECT apunte_id FROM apunte WHERE usuario_id_ref = ? AND clase_id_ref = ?`,
			ap.UsuarioID, ap.ClaseID,
		).Scan(&existingID)
		if queryErr != nil {
			return 0, queryErr
		}
		return existingID, nil
	}

	return apunteID, nil
}

func (r *mysqlApunteRepository) FindByUsuarioClase(ctx context.Context, usuarioID, claseID int64) (*domain.Apunte, error) {
	var ap domain.Apunte
	err := r.db.QueryRowContext(ctx,
		`SELECT apunte_id, usuario_id_ref, clase_id_ref, contenido_markdown,
				fecha_creacion, fecha_actualizacion
		 FROM apunte
		 WHERE usuario_id_ref = ? AND clase_id_ref = ?`,
		usuarioID, claseID,
	).Scan(
		&ap.ApunteID, &ap.UsuarioID, &ap.ClaseID, &ap.ContenidoMarkdown,
		&ap.FechaCreacion, &ap.FechaActualizacion,
	)

	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrApunteNotFound
	}
	if err != nil {
		return nil, err
	}

	return &ap, nil
}

func (r *mysqlApunteRepository) ListByUsuario(ctx context.Context, usuarioID int64, limite int32) ([]domain.ApunteResumen, error) {
	rows, err := r.db.QueryContext(ctx,
		`SELECT apunte_id, clase_id_ref, LEFT(contenido_markdown, 160), fecha_actualizacion
		 FROM apunte
		 WHERE usuario_id_ref = ?
		 ORDER BY fecha_actualizacion DESC
		 LIMIT ?`,
		usuarioID, limite,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]domain.ApunteResumen, 0)
	for rows.Next() {
		var it domain.ApunteResumen
		if err := rows.Scan(&it.ApunteID, &it.ClaseID, &it.Extracto, &it.FechaActualizacion); err != nil {
			return nil, err
		}
		items = append(items, it)
	}

	return items, rows.Err()
}

func (r *mysqlApunteRepository) DeleteByUsuarioClase(ctx context.Context, usuarioID, claseID int64) error {
	result, err := r.db.ExecContext(ctx,
		`DELETE FROM apunte WHERE usuario_id_ref = ? AND clase_id_ref = ?`,
		usuarioID, claseID,
	)
	if err != nil {
		return err
	}

	filas, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if filas == 0 {
		return ErrApunteNotFound
	}

	return nil
}
