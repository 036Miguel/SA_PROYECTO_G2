package repository

import (
	"context"
	"database/sql"
	"errors"
	"strings"

	"github.com/academica-vod/playback-service/internal/domain"
)

var (
	ErrDudaNotFound      = errors.New("duda no encontrada")
	ErrRespuestaNotFound = errors.New("respuesta no encontrada")
)

// ForoRepository es la puerta a las tablas duda / duda_respuesta de
// playback_db. El service depende solo de esta interfaz, por lo que en
// las pruebas se sustituye por un fake en memoria.
type ForoRepository interface {
	CrearDuda(ctx context.Context, d domain.Duda) (int64, error)
	ListarDudasPorClase(ctx context.Context, claseID int64) ([]domain.Duda, error)
	ObtenerDuda(ctx context.Context, dudaID int64) (*domain.Duda, error)
	CrearRespuesta(ctx context.Context, r domain.Respuesta) (int64, error)
	ObtenerRespuesta(ctx context.Context, respuestaID int64) (*domain.Respuesta, error)
	MarcarRespuestaVerificada(ctx context.Context, respuestaID, verificadaPorUsuarioID int64, verificada bool) error
	// RecalcularResuelta deja duda.resuelta en 1 si la duda tiene al
	// menos una respuesta verificada, y en 0 si no.
	RecalcularResuelta(ctx context.Context, dudaID int64) error
	EliminarDuda(ctx context.Context, dudaID int64) error
}

type mysqlForoRepository struct {
	db *sql.DB
}

func NewMySQLForoRepository(db *sql.DB) ForoRepository {
	return &mysqlForoRepository{db: db}
}

func (r *mysqlForoRepository) CrearDuda(ctx context.Context, d domain.Duda) (int64, error) {
	result, err := r.db.ExecContext(ctx,
		`INSERT INTO duda (clase_id_ref, autor_usuario_id_ref, segundo_video, cuerpo)
		 VALUES (?, ?, ?, ?)`,
		d.ClaseID, d.AutorUsuarioID, d.SegundoVideo, d.Cuerpo,
	)
	if err != nil {
		return 0, err
	}
	return result.LastInsertId()
}

func (r *mysqlForoRepository) ListarDudasPorClase(ctx context.Context, claseID int64) ([]domain.Duda, error) {
	rows, err := r.db.QueryContext(ctx,
		`SELECT duda_id, clase_id_ref, autor_usuario_id_ref, segundo_video, cuerpo,
				resuelta, fecha_creacion, fecha_actualizacion
		 FROM duda
		 WHERE clase_id_ref = ?
		 ORDER BY segundo_video ASC, duda_id ASC`,
		claseID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	dudas := make([]domain.Duda, 0)
	indicePorID := make(map[int64]int)
	for rows.Next() {
		var d domain.Duda
		if err := rows.Scan(
			&d.DudaID, &d.ClaseID, &d.AutorUsuarioID, &d.SegundoVideo, &d.Cuerpo,
			&d.Resuelta, &d.FechaCreacion, &d.FechaActualizacion,
		); err != nil {
			return nil, err
		}
		d.Respuestas = make([]domain.Respuesta, 0)
		indicePorID[d.DudaID] = len(dudas)
		dudas = append(dudas, d)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if len(dudas) == 0 {
		return dudas, nil
	}

	// Segunda consulta: todas las respuestas de esas dudas de una vez.
	ids := make([]any, 0, len(dudas))
	marcadores := make([]string, 0, len(dudas))
	for _, d := range dudas {
		ids = append(ids, d.DudaID)
		marcadores = append(marcadores, "?")
	}

	respRows, err := r.db.QueryContext(ctx,
		`SELECT respuesta_id, duda_id_ref, autor_usuario_id_ref, cuerpo,
				es_respuesta_verificada, verificada_por_usuario_id_ref,
				fecha_creacion, fecha_actualizacion
		 FROM duda_respuesta
		 WHERE duda_id_ref IN (`+strings.Join(marcadores, ",")+`)
		 ORDER BY fecha_creacion ASC, respuesta_id ASC`,
		ids...,
	)
	if err != nil {
		return nil, err
	}
	defer respRows.Close()

	for respRows.Next() {
		var resp domain.Respuesta
		var verificadaPor sql.NullInt64
		if err := respRows.Scan(
			&resp.RespuestaID, &resp.DudaID, &resp.AutorUsuarioID, &resp.Cuerpo,
			&resp.EsRespuestaVerificada, &verificadaPor,
			&resp.FechaCreacion, &resp.FechaActualizacion,
		); err != nil {
			return nil, err
		}
		if verificadaPor.Valid {
			v := verificadaPor.Int64
			resp.VerificadaPorUsuarioID = &v
		}
		if i, ok := indicePorID[resp.DudaID]; ok {
			dudas[i].Respuestas = append(dudas[i].Respuestas, resp)
		}
	}

	return dudas, respRows.Err()
}

func (r *mysqlForoRepository) ObtenerDuda(ctx context.Context, dudaID int64) (*domain.Duda, error) {
	var d domain.Duda
	err := r.db.QueryRowContext(ctx,
		`SELECT duda_id, clase_id_ref, autor_usuario_id_ref, segundo_video, cuerpo,
				resuelta, fecha_creacion, fecha_actualizacion
		 FROM duda
		 WHERE duda_id = ?`,
		dudaID,
	).Scan(
		&d.DudaID, &d.ClaseID, &d.AutorUsuarioID, &d.SegundoVideo, &d.Cuerpo,
		&d.Resuelta, &d.FechaCreacion, &d.FechaActualizacion,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrDudaNotFound
	}
	if err != nil {
		return nil, err
	}
	return &d, nil
}

func (r *mysqlForoRepository) CrearRespuesta(ctx context.Context, resp domain.Respuesta) (int64, error) {
	result, err := r.db.ExecContext(ctx,
		`INSERT INTO duda_respuesta (duda_id_ref, autor_usuario_id_ref, cuerpo)
		 VALUES (?, ?, ?)`,
		resp.DudaID, resp.AutorUsuarioID, resp.Cuerpo,
	)
	if err != nil {
		return 0, err
	}
	return result.LastInsertId()
}

func (r *mysqlForoRepository) ObtenerRespuesta(ctx context.Context, respuestaID int64) (*domain.Respuesta, error) {
	var resp domain.Respuesta
	var verificadaPor sql.NullInt64
	err := r.db.QueryRowContext(ctx,
		`SELECT respuesta_id, duda_id_ref, autor_usuario_id_ref, cuerpo,
				es_respuesta_verificada, verificada_por_usuario_id_ref,
				fecha_creacion, fecha_actualizacion
		 FROM duda_respuesta
		 WHERE respuesta_id = ?`,
		respuestaID,
	).Scan(
		&resp.RespuestaID, &resp.DudaID, &resp.AutorUsuarioID, &resp.Cuerpo,
		&resp.EsRespuestaVerificada, &verificadaPor,
		&resp.FechaCreacion, &resp.FechaActualizacion,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrRespuestaNotFound
	}
	if err != nil {
		return nil, err
	}
	if verificadaPor.Valid {
		v := verificadaPor.Int64
		resp.VerificadaPorUsuarioID = &v
	}
	return &resp, nil
}

func (r *mysqlForoRepository) MarcarRespuestaVerificada(ctx context.Context, respuestaID, verificadaPorUsuarioID int64, verificada bool) error {
	var (
		verificadaPor any = verificadaPorUsuarioID
		fechaExpr         = "CURRENT_TIMESTAMP"
	)
	if !verificada {
		verificadaPor = nil
		fechaExpr = "NULL"
	}

	result, err := r.db.ExecContext(ctx,
		`UPDATE duda_respuesta
		 SET es_respuesta_verificada = ?,
			 verificada_por_usuario_id_ref = ?,
			 fecha_verificacion = `+fechaExpr+`
		 WHERE respuesta_id = ?`,
		verificada, verificadaPor, respuestaID,
	)
	if err != nil {
		return err
	}
	filas, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if filas == 0 {
		return ErrRespuestaNotFound
	}
	return nil
}

func (r *mysqlForoRepository) RecalcularResuelta(ctx context.Context, dudaID int64) error {
	_, err := r.db.ExecContext(ctx,
		`UPDATE duda
		 SET resuelta = EXISTS (
			 SELECT 1 FROM duda_respuesta
			 WHERE duda_id_ref = duda.duda_id AND es_respuesta_verificada = 1
		 )
		 WHERE duda_id = ?`,
		dudaID,
	)
	return err
}

func (r *mysqlForoRepository) EliminarDuda(ctx context.Context, dudaID int64) error {
	result, err := r.db.ExecContext(ctx,
		`DELETE FROM duda WHERE duda_id = ?`,
		dudaID,
	)
	if err != nil {
		return err
	}
	filas, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if filas == 0 {
		return ErrDudaNotFound
	}
	return nil
}
