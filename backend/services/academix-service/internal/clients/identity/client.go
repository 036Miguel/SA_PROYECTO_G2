// Package identity es el cliente gRPC de identity-service. Solo usa
// GetPerfil para obtener carne, correo y nombre (D2).
package identity

import (
	"context"
	"fmt"
	"strings"
	"time"

	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/credentials/insecure"
	"google.golang.org/grpc/metadata"
	"google.golang.org/grpc/status"

	"github.com/academica-vod/academix-service/internal/correlation"
	"github.com/academica-vod/academix-service/internal/domain"
	"github.com/academica-vod/academix-service/internal/pb/identitypb"
)

// DefaultTimeout igual que playback_client.py (design.md 7.2).
const DefaultTimeout = 3 * time.Second

type Client struct {
	rpc     identitypb.IdentityServiceClient
	timeout time.Duration
}

// New abre una conexion perezosa: no falla si identity aun no arranco.
func New(addr string) (*Client, *grpc.ClientConn, error) {
	conn, err := grpc.NewClient(addr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		return nil, nil, err
	}
	return NewWithConn(conn, DefaultTimeout), conn, nil
}

func NewWithConn(conn grpc.ClientConnInterface, timeout time.Duration) *Client {
	return &Client{rpc: identitypb.NewIdentityServiceClient(conn), timeout: timeout}
}

func (c *Client) ObtenerPerfil(ctx context.Context, usuarioID int64) (domain.Perfil, error) {
	ctx, cancel := context.WithTimeout(ctx, c.timeout)
	defer cancel()
	if id := correlation.From(ctx); id != "" {
		ctx = metadata.AppendToOutgoingContext(ctx, correlation.MetadataKey, id)
	}

	resp, err := c.rpc.GetPerfil(ctx, &identitypb.GetPerfilRequest{UsuarioId: usuarioID})
	if err != nil {
		switch status.Code(err) {
		case codes.NotFound:
			return domain.Perfil{}, domain.ErrNotFound
		case codes.Unavailable, codes.DeadlineExceeded, codes.Canceled:
			return domain.Perfil{}, &domain.UnavailableError{Motivo: "identity-service no responde"}
		}
		return domain.Perfil{}, fmt.Errorf("identity GetPerfil: %w", err)
	}
	if !resp.GetFound() {
		return domain.Perfil{}, domain.ErrNotFound
	}
	return domain.Perfil{
		UsuarioID:      resp.GetUsuarioId(),
		Carnet:         strings.TrimSpace(resp.GetCarnet()),
		Correo:         resp.GetCorreoInstitucional(),
		NombreCompleto: strings.TrimSpace(resp.GetNombre() + " " + resp.GetApellido()),
	}, nil
}
