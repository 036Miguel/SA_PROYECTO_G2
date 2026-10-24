import { describe, it, expect } from 'vitest';
import { SessionMaintenanceService } from './sessionMaintenanceService';
import { ISessionRepository } from '../repositories/sessionRepository';

function crearSessionRepositoryFake(eliminadas: number): ISessionRepository {
  return {
    create: async () => {},
    findActiveByHash: async () => null,
    revokeByHash: async () => {},
    purgarVencidas: async () => eliminadas,
  };
}

describe('SessionMaintenanceService', () => {
  it('delega la purga al repositorio y devuelve la cantidad eliminada', async () => {
    const repo = crearSessionRepositoryFake(3);
    const service = new SessionMaintenanceService(repo);

    const eliminadas = await service.purgarSesionesVencidas();

    expect(eliminadas).toBe(3);
  });

  it('devuelve 0 sin lanzar error cuando no hay sesiones vencidas', async () => {
    const repo = crearSessionRepositoryFake(0);
    const service = new SessionMaintenanceService(repo);

    const eliminadas = await service.purgarSesionesVencidas();

    expect(eliminadas).toBe(0);
  });
});
