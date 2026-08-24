/**
 * Validacion pura (sin acceso a BD) de un capitulo nuevo/editado dentro
 * de una clase grabada. Vive separada de capituloService para poder
 * testearla sin mocks y para que la regla de negocio quede documentada
 * en un solo lugar (misma logica replicada en playback-service, Go,
 * como validador independiente — ver internal/validation/timerange.go).
 */

export interface CapituloExistente {
  capituloId: number;
  tiempoInicioSegundos: number;
  orden: number;
}

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateChapterTimeRange(
  tiempoInicioSegundos: number,
  ordenNuevo: number,
  duracionClaseSegundos: number,
  capitulosExistentes: CapituloExistente[],
  capituloIdExcluido?: number
): ValidationResult {
  if (!Number.isInteger(tiempoInicioSegundos) || tiempoInicioSegundos < 0) {
    return { valid: false, reason: 'El tiempo de inicio debe ser un entero mayor o igual a 0.' };
  }

  if (duracionClaseSegundos > 0 && tiempoInicioSegundos >= duracionClaseSegundos) {
    return {
      valid: false,
      reason: 'El tiempo de inicio debe ser menor a la duración total de la clase.',
    };
  }

  if (!Number.isInteger(ordenNuevo) || ordenNuevo < 0) {
    return { valid: false, reason: 'El orden debe ser un entero mayor o igual a 0.' };
  }

  const otros = capitulosExistentes.filter((c) => c.capituloId !== capituloIdExcluido);

  if (otros.some((c) => c.orden === ordenNuevo)) {
    return { valid: false, reason: 'Ya existe un capítulo con ese orden en esta clase.' };
  }

  if (otros.some((c) => c.tiempoInicioSegundos === tiempoInicioSegundos)) {
    return { valid: false, reason: 'Ya existe un capítulo que inicia en esa misma marca de tiempo.' };
  }

  return { valid: true };
}
