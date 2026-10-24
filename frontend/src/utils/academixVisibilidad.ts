/**
 * Reglas de visibilidad del bloque de talleres de Academix (Fase 3).
 * Funciones puras para poder probarlas sin montar componentes.
 */

/**
 * Las clases federadas (origen EXTERNA) no pertenecen a un curso de YoUSAC,
 * asi que no se les asocian talleres; se ocultan igual que "Inscribirme".
 */
export function mostrarTalleresAcademix(origen: { tipo?: string } | null | undefined): boolean {
  return origen?.tipo !== 'EXTERNA';
}

/** Solo el rol Estudiante puede reservar (RF-065); el resto ve la lista. */
export function puedeReservarAcademix(roles: string[] | null | undefined): boolean {
  return roles?.includes('Estudiante') ?? false;
}
