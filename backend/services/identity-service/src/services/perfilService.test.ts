import { describe, it, expect, vi } from 'vitest';
import { PerfilService } from './perfilService';
import { IPerfilRepository } from '../repositories/perfilRepository';

function crear(overrides: Partial<IPerfilRepository> = {}) {
  const repo: IPerfilRepository = {
    getPerfil: vi.fn(),
    findUsuarioIdPorCarnet: vi.fn().mockResolvedValue(null),
    updatePerfil: vi.fn().mockResolvedValue(undefined),
    updatePasswordHash: vi.fn(),
    ...overrides,
  };
  return { repo, service: new PerfilService(repo, {} as never, {} as never) };
}

const datos = { nombre: 'Juan', apellido: 'Perez', carnet: '202012345', carrera: 'Sistemas', semestreActual: 5 };

describe('PerfilService.updatePerfil', () => {
  it('guarda el perfil cuando el carné está libre', async () => {
    const { repo, service } = crear();
    const r = await service.updatePerfil(1, datos);
    expect(r.success).toBe(true);
    expect(repo.updatePerfil).toHaveBeenCalledWith(1, datos);
  });

  it('rechaza un carné que pertenece a otra cuenta y NO escribe', async () => {
    const { repo, service } = crear({ findUsuarioIdPorCarnet: vi.fn().mockResolvedValue(99) });
    const r = await service.updatePerfil(1, datos);
    expect(r.success).toBe(false);
    expect(r.message).toMatch(/otra cuenta/);
    expect(repo.updatePerfil).not.toHaveBeenCalled();
  });

  it('permite re-guardar el propio carné', async () => {
    const { service } = crear({ findUsuarioIdPorCarnet: vi.fn().mockResolvedValue(1) });
    expect((await service.updatePerfil(1, datos)).success).toBe(true);
  });

  it('rechaza un carné con letras o longitud inválida', async () => {
    const { repo, service } = crear();
    expect((await service.updatePerfil(1, { ...datos, carnet: 'abc123' })).success).toBe(false);
    expect((await service.updatePerfil(1, { ...datos, carnet: '123' })).success).toBe(false);
    expect(repo.updatePerfil).not.toHaveBeenCalled();
  });

  it('traduce ER_DUP_ENTRY (carrera crítica) a un mensaje claro', async () => {
    const { service } = crear({ updatePerfil: vi.fn().mockRejectedValue({ code: 'ER_DUP_ENTRY' }) });
    const r = await service.updatePerfil(1, datos);
    expect(r).toEqual({ success: false, message: 'Ese carné ya está registrado en otra cuenta.' });
  });

  it('sin carné solo actualiza nombre/carrera y no consulta duplicados', async () => {
    const { repo, service } = crear();
    const r = await service.updatePerfil(1, { ...datos, carnet: '' });
    expect(r.success).toBe(true);
    expect(repo.findUsuarioIdPorCarnet).not.toHaveBeenCalled();
  });

  it('exige nombre y apellido', async () => {
    const { service } = crear();
    expect((await service.updatePerfil(1, { ...datos, nombre: ' ' })).success).toBe(false);
  });
});
