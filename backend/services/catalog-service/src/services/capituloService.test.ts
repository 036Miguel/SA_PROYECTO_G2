import { describe, it, expect, beforeEach } from 'vitest';
import { CapituloService } from './capituloService';
import { ICapituloRepository, NuevoCapitulo } from '../repositories/capituloRepository';
import { IDocenteRepository, NuevaClase, SeccionDocenteRow } from '../repositories/docenteRepository';
import { Capitulo } from '../domain/models';

const SECCION_ID = 10;
const CLASE_ID = 100;
const CATEDRATICO_ID = 1;
const AUXILIAR_ID = 2;
const AJENO_ID = 999;

class FakeCapituloRepository implements ICapituloRepository {
  private capitulos: Capitulo[] = [];
  private nextId = 1;
  duracionClase = 3600;

  async listarPorClase(claseId: number): Promise<Capitulo[]> {
    return this.capitulos.filter((c) => c.claseId === claseId);
  }

  async crear(data: NuevoCapitulo): Promise<number> {
    const capituloId = this.nextId++;
    this.capitulos.push({ capituloId, ...data });
    return capituloId;
  }

  async actualizar(capituloId: number, data: Omit<NuevoCapitulo, 'claseId'>): Promise<void> {
    const c = this.capitulos.find((x) => x.capituloId === capituloId);
    if (c) Object.assign(c, data);
  }

  async eliminar(capituloId: number): Promise<void> {
    this.capitulos = this.capitulos.filter((c) => c.capituloId !== capituloId);
  }

  async obtenerClaseIdDeCapitulo(capituloId: number): Promise<number | null> {
    return this.capitulos.find((c) => c.capituloId === capituloId)?.claseId ?? null;
  }

  async obtenerDuracionClase(): Promise<number> {
    return this.duracionClase;
  }
}

class FakeDocenteRepository implements IDocenteRepository {
  async esCatedraticoDeSeccion(usuarioId: number, seccionId: number): Promise<boolean> {
    return usuarioId === CATEDRATICO_ID && seccionId === SECCION_ID;
  }
  async esAuxiliarDeSeccion(usuarioId: number, seccionId: number): Promise<boolean> {
    return usuarioId === AUXILIAR_ID && seccionId === SECCION_ID;
  }
  async listMisSecciones(): Promise<SeccionDocenteRow[]> {
    return [];
  }
  async createClase(): Promise<number> {
    return 0;
  }
  async updateClase(): Promise<void> {}
  async syncEtiquetas(): Promise<void> {}
  async obtenerSeccionIdDeClase(claseId: number): Promise<number | null> {
    return claseId === CLASE_ID ? SECCION_ID : null;
  }
  async listEstudiantesSeccion() {
    return [];
  }
  async obtenerInfoParaNotificacion() {
    return null;
  }
}

describe('CapituloService', () => {
  let capituloRepository: FakeCapituloRepository;
  let docenteRepository: FakeDocenteRepository;
  let service: CapituloService;

  beforeEach(() => {
    capituloRepository = new FakeCapituloRepository();
    docenteRepository = new FakeDocenteRepository();
    service = new CapituloService(capituloRepository, docenteRepository);
  });

  it('permite al catedratico titular crear un capitulo valido', async () => {
    const result = await service.crearCapitulo(CATEDRATICO_ID, {
      claseId: CLASE_ID,
      titulo: 'Introducción',
      tiempoInicioSegundos: 0,
      orden: 0,
    });
    expect(result.success).toBe(true);
    expect(result.capituloId).toBeDefined();
  });

  it('permite al auxiliar de la seccion crear un capitulo', async () => {
    const result = await service.crearCapitulo(AUXILIAR_ID, {
      claseId: CLASE_ID,
      titulo: 'Fundamentos Teóricos',
      tiempoInicioSegundos: 750,
      orden: 1,
    });
    expect(result.success).toBe(true);
  });

  it('rechaza a un usuario sin relacion con la seccion', async () => {
    const result = await service.crearCapitulo(AJENO_ID, {
      claseId: CLASE_ID,
      titulo: 'Intento no autorizado',
      tiempoInicioSegundos: 0,
      orden: 0,
    });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/permiso/);
  });

  it('rechaza clase inexistente', async () => {
    const result = await service.crearCapitulo(CATEDRATICO_ID, {
      claseId: 9999,
      titulo: 'Fantasma',
      tiempoInicioSegundos: 0,
      orden: 0,
    });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/no encontrada/);
  });

  it('rechaza un capitulo con rango de tiempo invalido (fuera de la duracion)', async () => {
    const result = await service.crearCapitulo(CATEDRATICO_ID, {
      claseId: CLASE_ID,
      titulo: 'Fuera de rango',
      tiempoInicioSegundos: 99999,
      orden: 0,
    });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/duración total/);
  });

  it('rechaza titulo vacio', async () => {
    const result = await service.crearCapitulo(CATEDRATICO_ID, {
      claseId: CLASE_ID,
      titulo: '   ',
      tiempoInicioSegundos: 0,
      orden: 0,
    });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/título/);
  });

  it('actualizarCapitulo rechaza a un usuario no autorizado', async () => {
    const creado = await service.crearCapitulo(CATEDRATICO_ID, {
      claseId: CLASE_ID,
      titulo: 'Original',
      tiempoInicioSegundos: 0,
      orden: 0,
    });
    const result = await service.actualizarCapitulo(AJENO_ID, creado.capituloId!, {
      titulo: 'Hackeado',
      tiempoInicioSegundos: 0,
      orden: 0,
    });
    expect(result.success).toBe(false);
  });

  it('eliminarCapitulo funciona para el catedratico titular', async () => {
    const creado = await service.crearCapitulo(CATEDRATICO_ID, {
      claseId: CLASE_ID,
      titulo: 'A borrar',
      tiempoInicioSegundos: 0,
      orden: 0,
    });
    const result = await service.eliminarCapitulo(CATEDRATICO_ID, creado.capituloId!);
    expect(result.success).toBe(true);
    expect(await capituloRepository.listarPorClase(CLASE_ID)).toHaveLength(0);
  });
});



/*
¿El catedrático puede crear capítulos?
¿El auxiliar puede crear capítulos?
¿Un usuario ajeno es rechazado?
¿Se rechaza una clase inexistente?
¿Se rechaza un tiempo inválido?
¿Se rechaza título vacío?
¿Se puede actualizar?
¿Se puede eliminar?
*/