package academix

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/url"

	"github.com/academica-vod/academix-service/internal/domain"
)

// Formas JSON de Academix (camelCase). Las de certificados y la lista de
// reservas son provisionales (T04/T05): si cambian, solo se toca este archivo.
type eventoDTO struct {
	EventoID         string   `json:"eventoId"`
	Titulo           string   `json:"titulo"`
	Categoria        string   `json:"categoria"`
	Curso            string   `json:"curso"`
	PonenteNombre    string   `json:"ponenteNombre"`
	PonenteTitulo    string   `json:"ponenteTitulo"`
	Fecha            string   `json:"fecha"`
	Hora             string   `json:"hora"`
	Duracion         string   `json:"duracion"`
	CuposTotales     int32    `json:"cuposTotales"`
	CuposDisponibles int32    `json:"cuposDisponibles"`
	Ubicacion        string   `json:"ubicacion"`
	Creditos         int32    `json:"creditos"`
	Tags             []string `json:"tags"`
}

// reservaDTO cubre la reserva procesada y la forma {trackingId, estado:
// "pendiente", mensaje}; los campos null de Academix quedan en "".
type reservaDTO struct {
	TrackingID       string `json:"trackingId"`
	EventoID         string `json:"eventoId"`
	Estado           string `json:"estado"`
	TicketID         string `json:"ticketId"`
	CodigoValidacion string `json:"codigoValidacion"`
	MotivoRechazo    string `json:"motivoRechazo"`
	FechaCreacion    string `json:"fechaCreacion"`
	FechaProcesado   string `json:"fechaProcesado"`
}

type certificadoDTO struct {
	CertificadoID      string `json:"certificadoId"`
	DiplomaID          string `json:"diplomaId"`
	EventoTitulo       string `json:"eventoTitulo"`
	Curso              string `json:"curso"`
	FechaEmision       string `json:"fechaEmision"`
	FechaExpiracion    string `json:"fechaExpiracion"`
	Creditos           int32  `json:"creditos"`
	Estado             string `json:"estado"`
	CodigoAutenticidad string `json:"codigoAutenticidad"`
	URLVerificacion    string `json:"urlVerificacion"`
}

type lista[T any] struct {
	Items []T `json:"items"`
}

func (e eventoDTO) aDominio() domain.Taller {
	return domain.Taller{
		EventoID: e.EventoID, Titulo: e.Titulo, Categoria: e.Categoria, Curso: e.Curso,
		PonenteNombre: e.PonenteNombre, PonenteTitulo: e.PonenteTitulo,
		Fecha: e.Fecha, Hora: e.Hora, Duracion: e.Duracion,
		CuposTotales: e.CuposTotales, CuposDisponibles: e.CuposDisponibles,
		Ubicacion: e.Ubicacion, Creditos: e.Creditos, Etiquetas: e.Tags,
	}
}

func (r reservaDTO) aDominio() domain.Reserva {
	return domain.Reserva{
		TrackingID: r.TrackingID, EventoID: r.EventoID, Estado: r.Estado, TicketID: r.TicketID,
		CodigoValidacion: r.CodigoValidacion, MotivoRechazo: r.MotivoRechazo,
		FechaCreacion: r.FechaCreacion, FechaProcesado: r.FechaProcesado,
	}
}

func (c certificadoDTO) aDominio() domain.Certificado {
	return domain.Certificado{
		CertificadoID: c.CertificadoID, DiplomaID: c.DiplomaID, EventoTitulo: c.EventoTitulo,
		Curso: c.Curso, FechaEmision: c.FechaEmision, FechaExpiracion: c.FechaExpiracion,
		Creditos: c.Creditos, Estado: c.Estado, CodigoAutenticidad: c.CodigoAutenticidad,
		URLVerificacion: c.URLVerificacion,
	}
}

func mapear[D any, T any](items []D, f func(D) T) []T {
	out := make([]T, 0, len(items))
	for _, it := range items {
		out = append(out, f(it))
	}
	return out
}

// getJSON hace un GET con 2 reintentos y decodifica la respuesta en dst.
func (c *Client) getJSON(ctx context.Context, ruta string, q url.Values, id *domain.Identidad, dst any) error {
	resp, err := c.hacer(ctx, peticion{
		metodo: http.MethodGet, ruta: ruta, query: q, identidad: id,
		reintentos: len(c.opts.Backoff), timeout: c.opts.Timeout, aceptarTipo: "application/json",
	})
	if err != nil {
		return err
	}
	return decodificar(resp, dst)
}

func decodificar(resp *http.Response, dst any) error {
	defer resp.Body.Close()
	if err := json.NewDecoder(resp.Body).Decode(dst); err != nil {
		return &domain.UnavailableError{Motivo: "respuesta de Academix ilegible"}
	}
	return nil
}

// mensajeDeError extrae {"message"} de un 4xx, acotado en tamano.
func mensajeDeError(r io.Reader) string {
	var body struct {
		Message string `json:"message"`
	}
	_ = json.NewDecoder(io.LimitReader(r, maxCuerpoError)).Decode(&body)
	return body.Message
}

func (c *Client) ListarTalleres(ctx context.Context, cursoCodigo string) ([]domain.Taller, error) {
	var out lista[eventoDTO]
	if err := c.getJSON(ctx, "/catalog/eventos", url.Values{"curso": {cursoCodigo}}, nil, &out); err != nil {
		return nil, err
	}
	return mapear(out.Items, eventoDTO.aDominio), nil
}

func (c *Client) SolicitarReserva(ctx context.Context, id domain.Identidad, eventoID, llave string) (domain.SolicitudReserva, error) {
	cuerpo, _ := json.Marshal(map[string]string{"eventoId": eventoID})
	// POST: un solo reintento, seguro porque lleva siempre la misma Idempotency-Key.
	resp, err := c.hacer(ctx, peticion{
		metodo: http.MethodPost, ruta: "/reservations/", cuerpo: cuerpo, identidad: &id,
		llaveIdem: llave, reintentos: 1, timeout: c.opts.Timeout, aceptarTipo: "application/json",
	})
	if err != nil {
		return domain.SolicitudReserva{}, err
	}
	var out struct {
		TrackingID string `json:"trackingId"`
	}
	if err := decodificar(resp, &out); err != nil {
		return domain.SolicitudReserva{}, err
	}
	return domain.SolicitudReserva{TrackingID: out.TrackingID, Estado: "pendiente"}, nil
}

func (c *Client) ObtenerReserva(ctx context.Context, id domain.Identidad, trackingID string) (domain.Reserva, error) {
	var out reservaDTO
	if err := c.getJSON(ctx, "/reservations/"+url.PathEscape(trackingID), nil, &id, &out); err != nil {
		return domain.Reserva{}, err
	}
	return out.aDominio(), nil
}

func (c *Client) ListarReservas(ctx context.Context, id domain.Identidad) ([]domain.Reserva, error) {
	var out lista[reservaDTO]
	if err := c.getJSON(ctx, "/reservations", nil, &id, &out); err != nil {
		return nil, err
	}
	return mapear(out.Items, reservaDTO.aDominio), nil
}

func (c *Client) ListarCertificados(ctx context.Context, id domain.Identidad) ([]domain.Certificado, error) {
	var out lista[certificadoDTO]
	if err := c.getJSON(ctx, "/certificates", nil, &id, &out); err != nil {
		return nil, err
	}
	return mapear(out.Items, certificadoDTO.aDominio), nil
}

// DescargarCertificado devuelve el cuerpo sin leerlo: el servicio lo
// reenvia por streaming. El timeout de 10 s cubre tambien la lectura.
func (c *Client) DescargarCertificado(ctx context.Context, id domain.Identidad, certificadoID string) (*domain.Archivo, error) {
	resp, err := c.hacer(ctx, peticion{
		metodo: http.MethodGet, ruta: "/certificates/" + url.PathEscape(certificadoID) + "/pdf", identidad: &id,
		reintentos: len(c.opts.Backoff), timeout: c.opts.PDFTimeout, aceptarTipo: "application/pdf",
	})
	if err != nil {
		return nil, err
	}
	tipo := resp.Header.Get("Content-Type")
	if tipo == "" {
		tipo = "application/pdf"
	}
	return &domain.Archivo{ContentType: tipo, Contenido: resp.Body}, nil
}
