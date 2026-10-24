import { ISessionRepository } from '../repositories/sessionRepository';

/**
 * Responsable del mantenimiento periodico de la tabla sesion (SRP, separado
 * de SessionService que maneja el ciclo de vida de una sesion individual).
 * Lo invoca el Cronjob de Purga y Seguridad, no el flujo normal de auth.
 */
export class SessionMaintenanceService {
  constructor(private readonly sessionRepository: ISessionRepository) {}

  async purgarSesionesVencidas(): Promise<number> {
    const eliminadas = await this.sessionRepository.purgarVencidas();
    console.log(`[identity-service] Purga de sesiones: ${eliminadas} sesion(es) eliminada(s).`);
    return eliminadas;
  }
}
