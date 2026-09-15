package repository

import (
	"context"
	"database/sql"
	"errors"
	"strings"

	"github.com/go-sql-driver/mysql"

	"github.com/academica-vod/playback-service/internal/domain"
)

var (
	ErrPlaylistNotFound  = errors.New("playlist no encontrada")
	ErrClaseYaEnPlaylist = errors.New("la clase ya esta en la playlist")
	ErrClaseNoEnPlaylist = errors.New("la clase no esta en la playlist")
	ErrSlugDuplicado     = errors.New("el enlace publico generado ya existe")
)

const mysqlErrDuplicado = 1062

type PlaylistRepository interface {
	CrearPlaylist(ctx context.Context, p domain.Playlist) (int64, error)
	ObtenerPlaylist(ctx context.Context, playlistID int64) (*domain.Playlist, error)
	ObtenerPlaylistPorSlug(ctx context.Context, slug string) (*domain.Playlist, error)
	ListarPorUsuario(ctx context.Context, usuarioID, claseID int64) ([]domain.Playlist, error)
	ActualizarPlaylist(ctx context.Context, p domain.Playlist) error
	EliminarPlaylist(ctx context.Context, playlistID int64) error
	AgregarItem(ctx context.Context, playlistID, claseID int64, orden int32) error
	ReemplazarOrden(ctx context.Context, playlistID int64, claseIDs []int64) error
}

type mysqlPlaylistRepository struct {
	db *sql.DB
}

func NewMySQLPlaylistRepository(db *sql.DB) PlaylistRepository {
	return &mysqlPlaylistRepository{db: db}
}

func esDuplicado(err error) bool {
	var myErr *mysql.MySQLError
	return errors.As(err, &myErr) && myErr.Number == mysqlErrDuplicado
}

func slugONulo(slug string) any {
	if slug == "" {
		return nil
	}
	return slug
}

func (r *mysqlPlaylistRepository) CrearPlaylist(ctx context.Context, p domain.Playlist) (int64, error) {
	result, err := r.db.ExecContext(ctx,
		`INSERT INTO playlist (usuario_id_ref, nombre, descripcion, es_publica, slug_publico)
		 VALUES (?, ?, ?, ?, ?)`,
		p.UsuarioID, p.Nombre, p.Descripcion, p.EsPublica, slugONulo(p.SlugPublico),
	)
	if esDuplicado(err) {
		return 0, ErrSlugDuplicado
	}
	if err != nil {
		return 0, err
	}
	return result.LastInsertId()
}

const columnasPlaylist = `playlist_id, usuario_id_ref, nombre, descripcion, es_publica,
	slug_publico, fecha_creacion, fecha_actualizacion`

func escanearPlaylist(scan func(dest ...any) error, p *domain.Playlist) error {
	var slug sql.NullString
	if err := scan(
		&p.PlaylistID, &p.UsuarioID, &p.Nombre, &p.Descripcion, &p.EsPublica,
		&slug, &p.FechaCreacion, &p.FechaActualizacion,
	); err != nil {
		return err
	}
	p.SlugPublico = slug.String
	return nil
}

func (r *mysqlPlaylistRepository) cargarItems(ctx context.Context, p *domain.Playlist) error {
	rows, err := r.db.QueryContext(ctx,
		`SELECT clase_id_ref, orden, fecha_agregado
		 FROM playlist_item
		 WHERE playlist_id = ?
		 ORDER BY orden ASC, item_id ASC`,
		p.PlaylistID,
	)
	if err != nil {
		return err
	}
	defer rows.Close()

	p.Items = make([]domain.PlaylistItem, 0)
	for rows.Next() {
		var it domain.PlaylistItem
		if err := rows.Scan(&it.ClaseID, &it.Orden, &it.FechaAgregado); err != nil {
			return err
		}
		p.Items = append(p.Items, it)
	}
	p.TotalClases = int32(len(p.Items))
	return rows.Err()
}

func (r *mysqlPlaylistRepository) obtenerPor(ctx context.Context, where string, arg any) (*domain.Playlist, error) {
	var p domain.Playlist
	row := r.db.QueryRowContext(ctx, `SELECT `+columnasPlaylist+` FROM playlist WHERE `+where, arg)
	err := escanearPlaylist(row.Scan, &p)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrPlaylistNotFound
	}
	if err != nil {
		return nil, err
	}
	if err := r.cargarItems(ctx, &p); err != nil {
		return nil, err
	}
	return &p, nil
}

func (r *mysqlPlaylistRepository) ObtenerPlaylist(ctx context.Context, playlistID int64) (*domain.Playlist, error) {
	return r.obtenerPor(ctx, "playlist_id = ?", playlistID)
}

func (r *mysqlPlaylistRepository) ObtenerPlaylistPorSlug(ctx context.Context, slug string) (*domain.Playlist, error) {
	return r.obtenerPor(ctx, "slug_publico = ?", slug)
}

func (r *mysqlPlaylistRepository) ListarPorUsuario(ctx context.Context, usuarioID, claseID int64) ([]domain.Playlist, error) {
	rows, err := r.db.QueryContext(ctx,
		`SELECT `+columnasPlaylist+`,
				(SELECT COUNT(*) FROM playlist_item i WHERE i.playlist_id = p.playlist_id),
				EXISTS (SELECT 1 FROM playlist_item i
						WHERE i.playlist_id = p.playlist_id AND i.clase_id_ref = ?)
		 FROM playlist p
		 WHERE p.usuario_id_ref = ?
		 ORDER BY p.fecha_actualizacion DESC, p.playlist_id DESC`,
		claseID, usuarioID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]domain.Playlist, 0)
	for rows.Next() {
		var p domain.Playlist
		var slug sql.NullString
		if err := rows.Scan(
			&p.PlaylistID, &p.UsuarioID, &p.Nombre, &p.Descripcion, &p.EsPublica,
			&slug, &p.FechaCreacion, &p.FechaActualizacion,
			&p.TotalClases, &p.ContieneClase,
		); err != nil {
			return nil, err
		}
		p.SlugPublico = slug.String
		items = append(items, p)
	}
	return items, rows.Err()
}

func (r *mysqlPlaylistRepository) ActualizarPlaylist(ctx context.Context, p domain.Playlist) error {
	result, err := r.db.ExecContext(ctx,
		`UPDATE playlist
		 SET nombre = ?, descripcion = ?, es_publica = ?, slug_publico = ?
		 WHERE playlist_id = ?`,
		p.Nombre, p.Descripcion, p.EsPublica, slugONulo(p.SlugPublico), p.PlaylistID,
	)
	if esDuplicado(err) {
		return ErrSlugDuplicado
	}
	if err != nil {
		return err
	}
	_, err = result.RowsAffected()
	return err
}

func (r *mysqlPlaylistRepository) EliminarPlaylist(ctx context.Context, playlistID int64) error {
	result, err := r.db.ExecContext(ctx, `DELETE FROM playlist WHERE playlist_id = ?`, playlistID)
	if err != nil {
		return err
	}
	filas, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if filas == 0 {
		return ErrPlaylistNotFound
	}
	return nil
}

func (r *mysqlPlaylistRepository) AgregarItem(ctx context.Context, playlistID, claseID int64, orden int32) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.ExecContext(ctx,
		`INSERT INTO playlist_item (playlist_id, clase_id_ref, orden) VALUES (?, ?, ?)`,
		playlistID, claseID, orden,
	); err != nil {
		if esDuplicado(err) {
			return ErrClaseYaEnPlaylist
		}
		return err
	}
	if err := tocarPlaylist(ctx, tx, playlistID); err != nil {
		return err
	}
	return tx.Commit()
}

func (r *mysqlPlaylistRepository) ReemplazarOrden(ctx context.Context, playlistID int64, claseIDs []int64) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if len(claseIDs) == 0 {
		if _, err := tx.ExecContext(ctx, `DELETE FROM playlist_item WHERE playlist_id = ?`, playlistID); err != nil {
			return err
		}
	} else {
		args := make([]any, 0, len(claseIDs)+1)
		args = append(args, playlistID)
		marcadores := make([]string, 0, len(claseIDs))
		for _, id := range claseIDs {
			args = append(args, id)
			marcadores = append(marcadores, "?")
		}
		if _, err := tx.ExecContext(ctx,
			`DELETE FROM playlist_item
			 WHERE playlist_id = ? AND clase_id_ref NOT IN (`+strings.Join(marcadores, ",")+`)`,
			args...,
		); err != nil {
			return err
		}

		for i, id := range claseIDs {
			if _, err := tx.ExecContext(ctx,
				`UPDATE playlist_item SET orden = ? WHERE playlist_id = ? AND clase_id_ref = ?`,
				i+1, playlistID, id,
			); err != nil {
				return err
			}
		}
	}

	if err := tocarPlaylist(ctx, tx, playlistID); err != nil {
		return err
	}
	return tx.Commit()
}

func tocarPlaylist(ctx context.Context, tx *sql.Tx, playlistID int64) error {
	_, err := tx.ExecContext(ctx,
		`UPDATE playlist SET fecha_actualizacion = CURRENT_TIMESTAMP WHERE playlist_id = ?`,
		playlistID,
	)
	return err
}
