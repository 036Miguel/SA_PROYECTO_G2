import { useEffect, useRef, useState } from 'react';
import { academixApi } from '../api/academixApi';
import {
  ControladorReserva,
  crearControladorReserva,
  ESTADO_INICIAL_RESERVA,
  EstadoReservaUI,
} from '../utils/reservaAcademix';

/**
 * Estado de la reserva de UN taller. Monta el controlador puro de
 * utils/reservaAcademix y lo cancela al desmontar para no seguir
 * consultando Academix ni actualizar un componente que ya no existe.
 */
export function useReservaAcademix() {
  const [estado, setEstado] = useState<EstadoReservaUI>(ESTADO_INICIAL_RESERVA);
  const controladorRef = useRef<ControladorReserva | null>(null);

  useEffect(() => {
    const controlador = crearControladorReserva({
      solicitar: academixApi.solicitarReserva,
      obtener: academixApi.obtenerReserva,
      onCambio: setEstado,
    });
    controladorRef.current = controlador;
    return () => {
      controlador.cancelar();
      controladorRef.current = null;
    };
  }, []);

  return {
    estado,
    reservar: (eventoId: string) => controladorRef.current?.reservar(eventoId),
    reintentar: () => controladorRef.current?.reintentar() ?? false,
  };
}
