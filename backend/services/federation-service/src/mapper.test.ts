import { describe, it, expect } from 'vitest';
import { extensionDe, mapDetalle, mapResumen } from './mapper';

const base = {
  id: 7,
  titulo: 'Recursividad',
  curso: { codigo: '1101', nombre: 'Estructuras de Datos' },
  unidad: 'Unidad 1',
  tema: 'Casos base',
  video: { proveedor: 'youtube', id: 'abc123' },
  duracionSegundos: 723,
  tags: ['Teoría', 'Recursividad'],
};

describe('mapResumen', () => {
  it('traduce el contrato del aliado al formato interno', () => {
    expect(mapResumen(base)).toEqual({
      claseIdExterno: '7',
      titulo: 'Recursividad',
      codigoCurso: '1101',
      nombreCurso: 'Estructuras de Datos',
      unidad: 'Unidad 1',
      tema: 'Casos base',
      youtubeVideoId: 'abc123',
      duracionSegundos: 723,
      tags: ['Teoría', 'Recursividad'],
    });
  });

  it('descarta clases cuyo video no es de YouTube', () => {
    expect(mapResumen({ ...base, video: { proveedor: 'vimeo', id: '1' } })).toBeNull();
  });

  it('descarta clases sin id de video o sin id propio', () => {
    expect(mapResumen({ ...base, video: { proveedor: 'youtube', id: '' } })).toBeNull();
    expect(mapResumen({ ...base, id: undefined })).toBeNull();
    expect(mapResumen(null)).toBeNull();
  });

  it('tolera campos opcionales ausentes', () => {
    const r = mapResumen({ id: '1', video: { proveedor: 'YouTube', id: 'x' } });
    expect(r).toMatchObject({ titulo: '', tags: [], duracionSegundos: 0, codigoCurso: '' });
  });
});

describe('mapDetalle', () => {
  it('ordena marcadores por tiempo y deja el orden recibido', () => {
    const d = mapDetalle({
      ...base,
      marcadores: [
        { titulo: 'Operaciones', segundo: 180, orden: 2 },
        { titulo: 'Introducción', segundo: 0, orden: 1 },
      ],
    });
    expect(d?.marcadores.map((m) => m.titulo)).toEqual(['Introducción', 'Operaciones']);
    expect(d?.marcadores[1]).toEqual({ titulo: 'Operaciones', tiempoInicioSegundos: 180, orden: 2 });
  });

  it('acepta materiales sin mimeType/tamanoBytes y deriva la extension', () => {
    const d = mapDetalle({
      ...base,
      materiales: [{ nombre: 'diapositivas.PDF', url: 'https://storage.googleapis.com/x/y.pdf' }],
    });
    expect(d?.materiales).toEqual([
      {
        nombreOriginal: 'diapositivas.PDF',
        extension: '.pdf',
        mimeType: '',
        tamanoBytes: 0,
        url: 'https://storage.googleapis.com/x/y.pdf',
      },
    ]);
  });

  it('descarta materiales con URL que no sea http(s)', () => {
    const d = mapDetalle({
      ...base,
      materiales: [
        { nombre: 'a.pdf', url: 'javascript:alert(1)' },
        { nombre: 'b.pdf', url: 'https://ok.example/b.pdf' },
      ],
    });
    expect(d?.materiales.map((m) => m.nombreOriginal)).toEqual(['b.pdf']);
  });
});

describe('extensionDe', () => {
  it('devuelve la extension en minusculas o vacio', () => {
    expect(extensionDe('Archivo.Docx')).toBe('.docx');
    expect(extensionDe('sin_extension')).toBe('');
    expect(extensionDe('.oculto')).toBe('');
  });
});
