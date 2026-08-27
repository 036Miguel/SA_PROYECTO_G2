import { describe, it, expect, beforeEach } from 'vitest';
import { DocenteService } from './docenteService';
import { IDocenteRepository, NuevaClase, SeccionDocenteRow } from '../repositories/docenteRepository';
import { IInscripcionRepository } from '../repositories/inscripcionRepository';
import { INotificacionClient, NotificarNuevaClaseInput } from '../clients/notificacionClient';
import { SeccionInscrita } from '../domain/models';

const SECCION_ID = 10;
const CLASE_ID = 100;
const CATEDRATICO_ID = 1;
const AUXILIAR_ID = 2;
const ESTUDIANTE_ID = 3;
const AJENO_ID = 999;

const CLASE_VALIDA: NuevaClase = {
  seccionId: SECCION_ID,
  titulo: 'Teoría de Grafos',
  unidad: 'Unidad 4',
  tema: 'Grafos',
  fechaImpartida: '2024-01-01',
  urlVideo: 'https://www.youtube.com/watch?v=abc',
  silaboUrl: '',
  duracionSegundos: 3600,
};

class FakeDocenteRepository implements IDocenteRepository {
  claseCreada: { data: NuevaClase } | null = null;
  etiquetasSincronizadas: { claseId: number; nombres: string[] } | null = null;
  private seccionDeClase = new Map<number, number>([[CLASE_ID, SECCION_ID]]);

  async esCatedraticoDeSeccion(usuarioId: number, seccionId: number): Promise<boolean> {
    return usuarioId === CATEDRATICO_ID && seccionId === SECCION_ID;
  }
  async esAuxiliarDeSeccion(usuarioId: number, seccionId: number): Promise<boolean> {
    return usuarioId === AUXILIAR_ID && seccionId === SECCION_ID;
  }
  async listMisSecciones(): Promise<SeccionDocenteRow[]> {
    return [];
  }
  async createClase(data: NuevaClase): Promise<number> {
    this.claseCreada = { data };
    return CLASE_ID;
  }
  async updateClase(): Promise<void> {}
  async syncEtiquetas(claseId: number, nombres: string[]): Promise<void> {
    this.etiquetasSincronizadas = { claseId, nombres };
  }
  async obtenerSeccionIdDeClase(claseId: number): Promise<number | null> {
    return this.seccionDeClase.get(claseId) ?? null;
  }
  async listEstudiantesSeccion(): Promise<{ usuarioIdRef: number; estadoMatricula: string; fechaInscripcion: string }[]> {
    return [{ usuarioIdRef: ESTUDIANTE_ID, estadoMatricula: 'INSCRITO', fechaInscripcion: '2024-01-01' }];
  }
  async obtenerInfoParaNotificacion(): Promise<{ cursoId: number; codigoCurso: string; nombreCurso: string } | null> {
    return { cursoId: 1, codigoCurso: 'AED', nombreCurso: 'Algoritmos' };
  }
}

class FakeInscripcionRepository implements IInscripcionRepository {
  inscripciones: { usuarioId: number; seccionId: number }[] = [];

  async listCursosInscritos(): Promise<SeccionInscrita[]> {
    return [];
  }
  async inscribirCurso(usuarioId: number, seccionId: number): Promise<void> {
    if (this.inscripciones.some((i) => i.usuarioId === usuarioId && i.seccionId === seccionId)) {
      throw new Error('El estudiante ya está inscrito en esta sección.');
    }
    this.inscripciones.push({ usuarioId, seccionId });
  }
}

class FakeNotificacionClient implements INotificacionClient {
  notificaciones: NotificarNuevaClaseInput[] = [];

  async notificarNuevaClase(input: NotificarNuevaClaseInput): Promise<void> {
    this.notificaciones.push(input);
  }
}

describe('DocenteService', () => {
  let docenteRepository: FakeDocenteRepository;
  let inscripcionRepository: FakeInscripcionRepository;
  let notificacionClient: FakeNotificacionClient;
  let service: DocenteService;

  beforeEach(() => {
    docenteRepository = new FakeDocenteRepository();
    inscripcionRepository = new FakeInscripcionRepository();
    notificacionClient = new FakeNotificacionClient();
    service = new DocenteService(docenteRepository, inscripcionRepository, notificacionClient);
  });

  describe('createClase', () => {
    it('permite al catedratico titular crear una clase', async () => {
      const result = await service.createClase(CATEDRATICO_ID, CLASE_VALIDA);
      expect(result.success).toBe(true);
      expect(result.claseId).toBe(CLASE_ID);
      expect(docenteRepository.claseCreada?.data.titulo).toBe(CLASE_VALIDA.titulo);
    });

    it('rechaza al auxiliar de la seccion (solo el catedratico titular puede crear contenido)', async () => {
      const result = await service.createClase(AUXILIAR_ID, CLASE_VALIDA);
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/catedrático titular/);
      expect(docenteRepository.claseCreada).toBeNull();
    });

    it('rechaza a un usuario sin relacion con la seccion', async () => {
      const result = await service.createClase(AJENO_ID, CLASE_VALIDA);
      expect(result.success).toBe(false);
    });

    it('rechaza cuando falta titulo o urlVideo', async () => {
      const result = await service.createClase(CATEDRATICO_ID, { ...CLASE_VALIDA, titulo: '' });
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/obligatorios/);
    });

    it('sincroniza las etiquetas recibidas contra la clase recien creada', async () => {
      await service.createClase(CATEDRATICO_ID, CLASE_VALIDA, ['Grafos', 'Algoritmos']);
      expect(docenteRepository.etiquetasSincronizadas).toEqual({
        claseId: CLASE_ID,
        nombres: ['Grafos', 'Algoritmos'],
      });
    });

    it('notifica a los estudiantes inscritos tras crear la clase (fire-and-forget)', async () => {
      await service.createClase(CATEDRATICO_ID, CLASE_VALIDA);
      // notificarNuevaClase corre en segundo plano (void ...) — esperamos
      // un microtask para dejar que la promesa interna resuelva.
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(notificacionClient.notificaciones).toHaveLength(1);
      expect(notificacionClient.notificaciones[0].usuarioIds).toEqual([ESTUDIANTE_ID]);
    });
  });

  describe('updateClase', () => {
    it('permite al catedratico titular editar su clase', async () => {
      const result = await service.updateClase(CATEDRATICO_ID, CLASE_ID, CLASE_VALIDA);
      expect(result.success).toBe(true);
    });

    it('rechaza a un usuario que no es el catedratico titular', async () => {
      const result = await service.updateClase(AUXILIAR_ID, CLASE_ID, CLASE_VALIDA);
      expect(result.success).toBe(false);
    });

    it('rechaza edicion de una clase inexistente', async () => {
      const result = await service.updateClase(CATEDRATICO_ID, 9999, CLASE_VALIDA);
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/no encontrada/);
    });
  });

  describe('matricularEstudiante (gestion: catedratico O auxiliar)', () => {
    it('permite al catedratico matricular', async () => {
      const result = await service.matricularEstudiante(CATEDRATICO_ID, SECCION_ID, ESTUDIANTE_ID);
      expect(result.success).toBe(true);
      expect(inscripcionRepository.inscripciones).toContainEqual({ usuarioId: ESTUDIANTE_ID, seccionId: SECCION_ID });
    });

    it('permite tambien al auxiliar matricular (a diferencia de crear/editar clases)', async () => {
      const result = await service.matricularEstudiante(AUXILIAR_ID, SECCION_ID, ESTUDIANTE_ID);
      expect(result.success).toBe(true);
    });

    it('rechaza a un usuario sin permiso de gestion sobre la seccion', async () => {
      const result = await service.matricularEstudiante(AJENO_ID, SECCION_ID, ESTUDIANTE_ID);
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/permiso de gestión/);
    });

    it('propaga el error de matricula duplicada del repositorio', async () => {
      await service.matricularEstudiante(CATEDRATICO_ID, SECCION_ID, ESTUDIANTE_ID);
      const result = await service.matricularEstudiante(CATEDRATICO_ID, SECCION_ID, ESTUDIANTE_ID);
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/ya está inscrito/);
    });
  });

  describe('listEstudiantesSeccion', () => {
    it('autoriza a catedratico y auxiliar, no a terceros', async () => {
      const comoCatedratico = await service.listEstudiantesSeccion(CATEDRATICO_ID, SECCION_ID);
      expect(comoCatedratico.authorized).toBe(true);
      expect(comoCatedratico.items).toHaveLength(1);

      const comoAjeno = await service.listEstudiantesSeccion(AJENO_ID, SECCION_ID);
      expect(comoAjeno.authorized).toBe(false);
      expect(comoAjeno.items).toHaveLength(0);
    });
  });
});
