package repository

import (
	"context"
	"database/sql"
	"errors"

	"github.com/academica-vod/playback-service/internal/domain"
)

var ErrCheckpointNotFound = errors.New("checkpoint no encontrado")

type CheckpointRepository interface {
	Upsert(ctx context.Context, cp domain.Checkpoint) (int64, error)
	FindByUsuarioClase(ctx context.Context, usuarioID, claseID int64) (*domain.Checkpoint, error)
}

type mysqlCheckpointRepository struct {
	db *sql.DB
}

func NewMySQLCheckpointRepository(db *sql.DB) CheckpointRepository {
	return &mysqlCheckpointRepository{db: db}
}

// Upsert aprovecha el UNIQUE KEY uk_checkpoint (usuario_id_ref, clase_id_ref)
// para hacer un INSERT ... ON DUPLICATE KEY UPDATE atomico: sin esto,
// habria una condicion de carrera entre un SELECT previo y el
// INSERT/UPDATE si el mismo usuario mandara dos checkpoints casi
// simultaneos (ej. al cambiar de pestana rapido).
func (r *mysqlCheckpointRepository) Upsert(ctx context.Context, cp domain.Checkpoint) (int64, error) {
	result, err := r.db.ExecContext(ctx,
		`INSERT INTO checkpoint_avance
			(usuario_id_ref, clase_id_ref, semestre_ref, curso_ref, unidad, tema, segundo_exacto, porcentaje_completado)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
		 ON DUPLICATE KEY UPDATE
			semestre_ref = VALUES(semestre_ref),
			curso_ref = VALUES(curso_ref),
			unidad = VALUES(unidad),
			tema = VALUES(tema),
			segundo_exacto = VALUES(segundo_exacto),
			porcentaje_completado = VALUES(porcentaje_completado)`,
		cp.UsuarioID, cp.ClaseID, cp.SemestreID, cp.CursoID, cp.Unidad, cp.Tema, cp.SegundoExacto, cp.PorcentajeCompletado,
	)
	if err != nil {
		return 0, err
	}

	// LastInsertId() solo es fiable en el caso INSERT; en una rama
	// UPDATE (via ON DUPLICATE KEY), MySQL con el driver Go puede
	// devolver 0 dependiendo del caso, asi que se recupera el id real
	// explicitamente si hace falta.
	checkpointID, err := result.LastInsertId()
	if err != nil || checkpointID == 0 {
		var existingID int64
		queryErr := r.db.QueryRowContext(ctx,
			`SELECT checkpoint_id FROM checkpoint_avance WHERE usuario_id_ref = ? AND clase_id_ref = ?`,
			cp.UsuarioID, cp.ClaseID,
		).Scan(&existingID)
		if queryErr != nil {
			return 0, queryErr
		}
		return existingID, nil
	}

	return checkpointID, nil
}

func (r *mysqlCheckpointRepository) FindByUsuarioClase(ctx context.Context, usuarioID, claseID int64) (*domain.Checkpoint, error) {
	var cp domain.Checkpoint
	err := r.db.QueryRowContext(ctx,
		`SELECT checkpoint_id, usuario_id_ref, clase_id_ref, unidad, tema,
				segundo_exacto, porcentaje_completado, fecha_actualizacion
		 FROM checkpoint_avance
		 WHERE usuario_id_ref = ? AND clase_id_ref = ?`,
		usuarioID, claseID,
	).Scan(
		&cp.CheckpointID, &cp.UsuarioID, &cp.ClaseID, &cp.Unidad, &cp.Tema,
		&cp.SegundoExacto, &cp.PorcentajeCompletado, &cp.FechaActualizacion,
	)

	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrCheckpointNotFound
	}
	if err != nil {
		return nil, err
	}

	return &cp, nil
}
