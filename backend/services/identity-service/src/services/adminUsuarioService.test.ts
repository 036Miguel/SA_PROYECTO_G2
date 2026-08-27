import { describe, it, expect, beforeEach } from 'vitest';
import { AdminUsuarioService } from './adminUsuarioService';
import { IAdminUsuarioRepository, UsuarioAdminRow } from '../repositories/adminUsuarioRepository';

class FakeAdminUsuarioRepository implements IAdminUsuarioRepository {
  rolesReemplazados: { usuarioId: number; roles: string[] } | null = null;
  estadoActualizado: { usuarioId: number; estado: string } | null = null;

  async listUsuarios(): Promise<UsuarioAdminRow[]> {
    return [];
  }
  async replaceRoles(usuarioId: number, roles: string[]): Promise<void> {
    this.rolesReemplazados = { usuarioId, roles };
  }
  async updateEstadoCuenta(usuarioId: number, estado: string): Promise<void> {
    this.estadoActualizado = { usuarioId, estado };
  }
}

describe('AdminUsuarioService (RBAC: gestión de roles y estado de cuenta)', () => {
  let repository: FakeAdminUsuarioRepository;
  let service: AdminUsuarioService;

  beforeEach(() => {
    repository = new FakeAdminUsuarioRepository();
    service = new AdminUsuarioService(repository);
  });

  describe('updateRoles', () => {
    it('acepta uno o mas roles validos y reemplaza el conjunto completo', async () => {
      const result = await service.updateRoles(1, ['Catedratico', 'Auxiliar']);
      expect(result.success).toBe(true);
      expect(repository.rolesReemplazados).toEqual({ usuarioId: 1, roles: ['Catedratico', 'Auxiliar'] });
    });

    it('acepta los 4 roles validos del sistema individualmente', async () => {
      for (const rol of ['Estudiante', 'Catedratico', 'Auxiliar', 'Admin']) {
        const result = await service.updateRoles(1, [rol]);
        expect(result.success).toBe(true);
      }
    });

    it('rechaza un rol inexistente sin tocar el repositorio', async () => {
      const result = await service.updateRoles(1, ['SuperAdmin']);
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/SuperAdmin/);
      expect(repository.rolesReemplazados).toBeNull();
    });

    it('rechaza si al menos uno de varios roles es invalido', async () => {
      const result = await service.updateRoles(1, ['Estudiante', 'Hacker']);
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/Hacker/);
      expect(repository.rolesReemplazados).toBeNull();
    });

    it('rechaza una lista vacia (todo usuario debe tener al menos un rol)', async () => {
      const result = await service.updateRoles(1, []);
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/al menos un rol/);
      expect(repository.rolesReemplazados).toBeNull();
    });
  });

  describe('updateEstadoCuenta', () => {
    it('acepta ACTIVO', async () => {
      const result = await service.updateEstadoCuenta(1, 'ACTIVO');
      expect(result.success).toBe(true);
      expect(repository.estadoActualizado).toEqual({ usuarioId: 1, estado: 'ACTIVO' });
    });

    it('acepta SUSPENDIDO', async () => {
      const result = await service.updateEstadoCuenta(1, 'SUSPENDIDO');
      expect(result.success).toBe(true);
    });

    it('rechaza un estado invalido sin tocar el repositorio', async () => {
      const result = await service.updateEstadoCuenta(1, 'ELIMINADO');
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/ELIMINADO/);
      expect(repository.estadoActualizado).toBeNull();
    });
  });
});
