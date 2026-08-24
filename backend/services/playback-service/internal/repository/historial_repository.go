package repository

import (
	"context"
	"database/sql"

	"github.com/academica-vod/playback-service/internal/domain"
)

type HistorialRepository interface {
	Upsert(ctx context.Context, usuarioID, claseID, checkpointID int64) error
	FindRecienteByUsuario(ctx context.Context, usuarioID int64, limite int32) ([]domain.HistorialItem, error)
}

type mysqlHistorialRepository struct {
	db *sql.DB
}

func NewMySQLHistorialRepository(db *sql.DB) HistorialRepository {
	return &mysqlHistorialRepository{db: db}
}

// Upsert usa el UNIQUE KEY uk_historial_usuario_clase (agregado en
// sql/09_alter_historial_unique.sql) para que cada clase aparezca UNA
// sola vez en "Continuar Viendo", refrescando su fecha cada vez que el
// estudiante vuelve a verla, en vez de acumular un registro por sesion.
func (r *mysqlHistorialRepository) Upsert(ctx context.Context, usuarioID, claseID, checkpointID int64) error {
	_, err := r.db.ExecContext(ctx,
		`INSERT INTO historial_reciente (checkpoint_id, usuario_id_ref, clase_id_ref, fecha_ultima_visualizacion)
		 VALUES (?, ?, ?, CURRENT_TIMESTAMP)
		 ON DUPLICATE KEY UPDATE
			checkpoint_id = VALUES(checkpoint_id),
			fecha_ultima_visualizacion = CURRENT_TIMESTAMP`,
		checkpointID, usuarioID, claseID,
	)
	return err
}

func (r *mysqlHistorialRepository) FindRecienteByUsuario(ctx context.Context, usuarioID int64, limite int32) ([]domain.HistorialItem, error) {
	if limite <= 0 {
		limite = 10
	}

	rows, err := r.db.QueryContext(ctx,
		`SELECT c.clase_id_ref, c.segundo_exacto, c.porcentaje_completado, c.unidad, c.tema,
				h.fecha_ultima_visualizacion
		 FROM historial_reciente h
		 JOIN checkpoint_avance c ON c.checkpoint_id = h.checkpoint_id
		 WHERE h.usuario_id_ref = ?
		 ORDER BY h.fecha_ultima_visualizacion DESC
		 LIMIT ?`,
		usuarioID, limite,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]domain.HistorialItem, 0)
	for rows.Next() {
		var item domain.HistorialItem
		if err := rows.Scan(
			&item.ClaseID, &item.SegundoExacto, &item.PorcentajeCompletado,
			&item.Unidad, &item.Tema, &item.FechaUltimaVisualizacion,
		); err != nil {
			return nil, err
		}
		items = append(items, item)
	}

	return items, rows.Err()
}
