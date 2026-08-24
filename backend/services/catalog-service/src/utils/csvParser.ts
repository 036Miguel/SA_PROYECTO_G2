export interface FilaClaseCsv {
  fila: number; // numero de linea real del archivo (1 = encabezado)
  data: {
    seccionId: number;
    titulo: string;
    unidad: string;
    tema: string;
    fechaImpartida: string;
    urlVideo: string;
    silaboUrl: string;
    duracionSegundos: number;
  };
}

export interface FilaCsvError {
  fila: number;
  motivo: string;
}

export interface ParseCsvResultado {
  filas: FilaClaseCsv[];
  erroresParseo: FilaCsvError[];
}

const COLUMNAS_OBLIGATORIAS = ['seccion_id', 'titulo', 'url_video'];
const COLUMNAS_OPCIONALES = ['unidad', 'tema', 'fecha_impartida', 'silabo_url', 'duracion_segundos'];

/**
 * Parsea el CSV de carga masiva de clases. Formato esperado (encabezado
 * obligatorio, orden de columnas libre):
 *
 *   seccion_id,titulo,unidad,tema,fecha_impartida,url_video,silabo_url,duracion_segundos
 *
 * Solo seccion_id, titulo y url_video son obligatorias. No usa ninguna
 * libreria externa — el requisito del proyecto prohibe herramientas
 * externas de persistencia (BaaS/ORM), y aqui aplicamos el mismo
 * espiritu minimalista tambien para el parseo.
 */
export function parseClasesCsv(contenido: string): ParseCsvResultado {
  const lineas = contenido.split(/\r?\n/).filter((l) => l.trim().length > 0);

  if (lineas.length === 0) {
    return { filas: [], erroresParseo: [{ fila: 0, motivo: 'El archivo está vacío.' }] };
  }

  const encabezado = parseLineaCsv(lineas[0]).map((h) => h.trim().toLowerCase());
  const indices: Record<string, number> = {};
  [...COLUMNAS_OBLIGATORIAS, ...COLUMNAS_OPCIONALES].forEach((col) => {
    indices[col] = encabezado.indexOf(col);
  });

  const faltantes = COLUMNAS_OBLIGATORIAS.filter((c) => indices[c] === -1);
  if (faltantes.length > 0) {
    return {
      filas: [],
      erroresParseo: [
        { fila: 1, motivo: `Faltan columnas obligatorias en el encabezado: ${faltantes.join(', ')}` },
      ],
    };
  }

  const filas: FilaClaseCsv[] = [];
  const erroresParseo: FilaCsvError[] = [];

  for (let i = 1; i < lineas.length; i++) {
    const numeroFila = i + 1; // la fila 1 es el encabezado
    const campos = parseLineaCsv(lineas[i]);

    const get = (col: string) => (indices[col] >= 0 ? (campos[indices[col]] ?? '').trim() : '');

    const seccionIdRaw = get('seccion_id');
    const seccionId = Number(seccionIdRaw);
    const titulo = get('titulo');
    const urlVideo = get('url_video');

    if (!seccionIdRaw || Number.isNaN(seccionId)) {
      erroresParseo.push({ fila: numeroFila, motivo: 'seccion_id inválido o vacío.' });
      continue;
    }
    if (!titulo) {
      erroresParseo.push({ fila: numeroFila, motivo: 'titulo vacío.' });
      continue;
    }
    if (!urlVideo) {
      erroresParseo.push({ fila: numeroFila, motivo: 'url_video vacío.' });
      continue;
    }

    const duracionRaw = get('duracion_segundos');

    filas.push({
      fila: numeroFila,
      data: {
        seccionId,
        titulo,
        unidad: get('unidad'),
        tema: get('tema'),
        fechaImpartida: get('fecha_impartida'),
        urlVideo,
        silaboUrl: get('silabo_url'),
        duracionSegundos: duracionRaw ? Number(duracionRaw) || 0 : 0,
      },
    });
  }

  return { filas, erroresParseo };
}

/** Soporta campos entre comillas dobles con comas/comillas internas (RFC 4180 basico). */
function parseLineaCsv(linea: string): string[] {
  const resultado: string[] = [];
  let actual = '';
  let dentroComillas = false;

  for (let i = 0; i < linea.length; i++) {
    const char = linea[i];

    if (char === '"') {
      if (dentroComillas && linea[i + 1] === '"') {
        actual += '"';
        i++;
      } else {
        dentroComillas = !dentroComillas;
      }
    } else if (char === ',' && !dentroComillas) {
      resultado.push(actual);
      actual = '';
    } else {
      actual += char;
    }
  }
  resultado.push(actual);
  return resultado;
}
