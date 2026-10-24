// Package domain define las entidades y errores que comparten el servicio,
// los clientes y los handlers. No conoce JSON de Academix ni el .proto: cada
// adaptador traduce hacia y desde estos tipos.
package domain

import (
	"errors"
	"io"
	"time"
)

// Taller es un evento de Academix asociado a un curso de YoUSAC.
type Taller struct {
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
	Etiquetas        []string `json:"etiquetas"`
}

// SolicitudReserva es la respuesta inmediata (202) de Academix.
type SolicitudReserva struct {
	TrackingID string
	Estado     string
}

// Reserva es el estado de una solicitud. Mientras el worker no la procesa
// solo trae TrackingID y Estado = "pendiente".
type Reserva struct {
	TrackingID       string
	EventoID         string
	Estado           string
	TicketID         string
	CodigoValidacion string
	MotivoRechazo    string
	FechaCreacion    string
	FechaProcesado   string
}

// Certificado de asistencia emitido por el servicio certificates.
type Certificado struct {
	CertificadoID      string
	DiplomaID          string
	EventoTitulo       string
	Curso              string
	FechaEmision       string
	FechaExpiracion    string
	Creditos           int32
	Estado             string
	CodigoAutenticidad string
	URLVerificacion    string
}

// Archivo es un binario que se transmite por streaming. Quien lo recibe
// debe cerrar Contenido.
type Archivo struct {
	ContentType string
	Contenido   io.ReadCloser
}

// Perfil es lo que academix-service necesita de identity-service.
type Perfil struct {
	UsuarioID      int64  `json:"usuarioId"`
	Carnet         string `json:"carnet"`
	Correo         string `json:"correo"`
	NombreCompleto string `json:"nombreCompleto"`
}

// Identidad es el sujeto con el que se firma el JWT hacia Academix (D2).
type Identidad struct {
	Carnet string
	Correo string
	Nombre string
}

// Errores de negocio. Los handlers gRPC los traducen a codigos de estado.
var (
	ErrInvalidInput    = errors.New("solicitud invalida")
	ErrCarnetRequerido = errors.New("el estudiante no tiene carne registrado")
	ErrNotFound        = errors.New("recurso no encontrado")
	ErrAlreadyExists   = errors.New("ya existe una reserva activa para este evento")
	ErrUpstreamAuth    = errors.New("Academix rechazo la autenticacion de la integracion")
	ErrUnavailable     = errors.New("Academix no esta disponible")
)

// UnavailableError lleva el Retry-After que sugiere Academix (si lo envio).
// errors.Is(err, ErrUnavailable) es verdadero para cualquier instancia.
type UnavailableError struct {
	RetryAfter time.Duration
	Motivo     string
}

func (e *UnavailableError) Error() string {
	if e.Motivo == "" {
		return ErrUnavailable.Error()
	}
	return ErrUnavailable.Error() + ": " + e.Motivo
}

func (e *UnavailableError) Is(target error) bool { return target == ErrUnavailable }
