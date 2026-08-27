import { describe, it, expect } from 'vitest';
import { parseClasesCsv } from './csvParser';

describe('parseClasesCsv (carga masiva de clases)', () => {
  it('parsea filas validas con todas las columnas', () => {
    const csv =
      'seccion_id,titulo,unidad,tema,fecha_impartida,url_video,silabo_url,duracion_segundos\n' +
      '1,Teoría de Grafos,Unidad 4,Grafos,2023-02-15,https://www.youtube.com/watch?v=abc,https://x.com/silabo.pdf,3200';

    const { filas, erroresParseo } = parseClasesCsv(csv);

    expect(erroresParseo).toHaveLength(0);
    expect(filas).toHaveLength(1);
    expect(filas[0].data).toEqual({
      seccionId: 1,
      titulo: 'Teoría de Grafos',
      unidad: 'Unidad 4',
      tema: 'Grafos',
      fechaImpartida: '2023-02-15',
      urlVideo: 'https://www.youtube.com/watch?v=abc',
      silaboUrl: 'https://x.com/silabo.pdf',
      duracionSegundos: 3200,
    });
  });

  it('acepta solo las columnas obligatorias (seccion_id, titulo, url_video)', () => {
    const csv = 'seccion_id,titulo,url_video\n2,Clase mínima,https://www.youtube.com/watch?v=xyz';

    const { filas, erroresParseo } = parseClasesCsv(csv);

    expect(erroresParseo).toHaveLength(0);
    expect(filas[0].data.duracionSegundos).toBe(0);
    expect(filas[0].data.unidad).toBe('');
  });

  it('rechaza el archivo completo si faltan columnas obligatorias en el encabezado', () => {
    const csv = 'titulo,url_video\nSin seccion,https://www.youtube.com/watch?v=xyz';

    const { filas, erroresParseo } = parseClasesCsv(csv);

    expect(filas).toHaveLength(0);
    expect(erroresParseo).toHaveLength(1);
    expect(erroresParseo[0].motivo).toMatch(/seccion_id/);
  });

  it('rechaza fila con seccion_id invalido, sin detener el resto del archivo', () => {
    const csv =
      'seccion_id,titulo,url_video\n' +
      'abc,Clase con seccion invalida,https://www.youtube.com/watch?v=xyz\n' +
      '3,Clase válida,https://www.youtube.com/watch?v=valid';

    const { filas, erroresParseo } = parseClasesCsv(csv);

    expect(erroresParseo).toHaveLength(1);
    expect(erroresParseo[0].fila).toBe(2);
    expect(erroresParseo[0].motivo).toMatch(/seccion_id inválido/);
    expect(filas).toHaveLength(1);
    expect(filas[0].data.titulo).toBe('Clase válida');
  });

  it('rechaza fila sin titulo o sin url_video', () => {
    const csv = 'seccion_id,titulo,url_video\n1,,https://www.youtube.com/watch?v=xyz\n1,Sin video,';

    const { erroresParseo } = parseClasesCsv(csv);

    expect(erroresParseo).toHaveLength(2);
    expect(erroresParseo[0].motivo).toMatch(/titulo vacío/);
    expect(erroresParseo[1].motivo).toMatch(/url_video vacío/);
  });

  it('soporta campos entre comillas con comas internas', () => {
    const csv =
      'seccion_id,titulo,url_video\n' +
      '1,"Combinatoria: Permutaciones, Combinaciones",https://www.youtube.com/watch?v=abc';

    const { filas, erroresParseo } = parseClasesCsv(csv);

    expect(erroresParseo).toHaveLength(0);
    expect(filas[0].data.titulo).toBe('Combinatoria: Permutaciones, Combinaciones');
  });

  it('trata duracion_segundos no numerica como 0 en vez de fallar', () => {
    const csv = 'seccion_id,titulo,url_video,duracion_segundos\n1,Clase,https://www.youtube.com/watch?v=abc,no-es-numero';

    const { filas, erroresParseo } = parseClasesCsv(csv);

    expect(erroresParseo).toHaveLength(0);
    expect(filas[0].data.duracionSegundos).toBe(0);
  });

  it('reporta archivo vacío', () => {
    const { filas, erroresParseo } = parseClasesCsv('');
    expect(filas).toHaveLength(0);
    expect(erroresParseo[0].motivo).toMatch(/vacío/);
  });

  it('ignora lineas en blanco entre filas de datos', () => {
    const csv = 'seccion_id,titulo,url_video\n1,Clase A,https://www.youtube.com/watch?v=a\n\n2,Clase B,https://www.youtube.com/watch?v=b';

    const { filas, erroresParseo } = parseClasesCsv(csv);

    expect(erroresParseo).toHaveLength(0);
    expect(filas).toHaveLength(2);
  });
});
