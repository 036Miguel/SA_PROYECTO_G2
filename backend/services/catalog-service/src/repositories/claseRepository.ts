import { RowDataPacket } from 'mysql2';
import { getPool } from '../db/mysqlConnection';
import { extractYoutubeVideoId } from '../utils/youtube';
import {
  ClaseDetalle,
  ClaseResumen,
  ListClasesFiltro,
  ListClasesResultado,
  ListCursosCatalogoFiltro,
  ListCursosCatalogoResultado,
  ClasesPorCurso,
} from '../domain/models';

export const CLASES_POR_PAGINA_MAX = 10;
export const CURSOS_POR_PAGINA = 9;

interface FichaClaseRow extends RowDataPacket {
  clase_id: number;
  titulo: string;
  unidad: string;
  tema: string;
  fecha_impartida: string;
  url_video: string;
  silabo_url: string | null;
  duracion_segundos: number;
  curso_id: number;
  codigo_curso: string;
  nombre_curso: string;
  creditos: number;
  escuela_id: number;
  semestre_id: number;
  anio: number;
  ciclo: string;
  escuela: string;
  seccion_id: number;
  seccion: string;
  horario: string | null;
  catedratico_id_ref: number;
  tags_concat: string | null;
}

export interface IClaseRepository {
  listClases(filtro: ListClasesFiltro): Promise<ListClasesResultado>;
  getClaseDetalle(claseId: number): Promise<ClaseDetalle | null>;
  getClasesBasico(claseIds: number[]): Promise<ClaseResumen[]>;
  listCursosCatalogo(filtro: ListCursosCatalogoFiltro): Promise<ListCursosCatalogoResultado>;
  getClasesPorCurso(cursoId: number): Promise<ClasesPorCurso | null>;
}

function mapRowToResumen(row: FichaClaseRow): ClaseResumen {
  return {
    claseId: row.clase_id,
    codigoCurso: row.codigo_curso,
    nombreCurso: row.nombre_curso,
    titulo: row.titulo,
    unidad: row.unidad,
    tema: row.tema,
    youtubeVideoId: extractYoutubeVideoId(row.url_video),
    duracionSegundos: row.duracion_segundos,
    tags: row.tags_concat ? row.tags_concat.split('||') : [],
    seccionId: row.seccion_id,
  };
}

/** Arma el WHERE + params compartidos entre la query de conteo y la de datos. */
function construirFiltro(filtro: ListClasesFiltro): { where: string; params: (string | number)[] } {
  const condiciones: string[] = [];
  const params: (string | number)[] = [];

  if (filtro.busqueda) {
    condiciones.push('(v.titulo LIKE ? OR v.nombre_curso LIKE ?)');
    params.push(`%${filtro.busqueda}%`, `%${filtro.busqueda}%`);
  }
  if (filtro.semestreId) {
    condiciones.push('v.semestre_id = ?');
    params.push(filtro.semestreId);
  }
  if (filtro.escuelaId) {
    condiciones.push('v.escuela_id = ?');
    params.push(filtro.escuelaId);
  }
  if (filtro.cursoId) {
    condiciones.push('v.curso_id = ?');
    params.push(filtro.cursoId);
  }
  if (filtro.catedraticoId) {
    condiciones.push('v.catedratico_id_ref = ?');
    params.push(filtro.catedraticoId);
  }
  if (filtro.seccionId) {
    condiciones.push('v.seccion_id = ?');
    params.push(filtro.seccionId);
  }

  return {
    where: condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '',
    params,
  };
}

export class MysqlClaseRepository implements IClaseRepository {
  async listClases(filtro: ListClasesFiltro): Promise<ListClasesResultado> {
    const pool = getPool();
    const { where, params } = construirFiltro(filtro);

    // Tope duro de 10 por pagina, sin importar lo que pida el cliente
    // (requisito explicito: "maximo de 10 clases por pagina").
    const limite = Math.min(filtro.limite || CLASES_POR_PAGINA_MAX, CLASES_POR_PAGINA_MAX);
    const pagina = Math.max(filtro.pagina || 1, 1);
    const offset = (pagina - 1) * limite;

    // Conteo total (para calcular total_paginas) — consulta separada de
    // la de datos porque con GROUP BY (por los tags) un SQL_CALC_FOUND_ROWS
    // no cuenta bien las filas agrupadas.
    const [countRows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM (SELECT v.clase_id FROM vw_ficha_clase v ${where} GROUP BY v.clase_id) t`,
      params
    );
    const total = countRows[0]?.total ?? 0;

    const [rows] = await pool.query<FichaClaseRow[]>(
      `SELECT v.*, GROUP_CONCAT(et.nombre SEPARATOR '||') AS tags_concat
       FROM vw_ficha_clase v
       LEFT JOIN clase_etiqueta ce ON ce.clase_id = v.clase_id
       LEFT JOIN etiqueta et ON et.etiqueta_id = ce.etiqueta_id
       ${where}
       GROUP BY v.clase_id
       ORDER BY v.clase_id DESC
       LIMIT ? OFFSET ?`,
      [...params, limite, offset]
    );

    return {
      items: rows.map(mapRowToResumen),
      total,
      pagina,
      totalPaginas: Math.max(Math.ceil(total / limite), 1),
    };
  }

  async getClaseDetalle(claseId: number): Promise<ClaseDetalle | null> {
    const pool = getPool();
    const [rows] = await pool.query<FichaClaseRow[]>(
      `SELECT v.*, GROUP_CONCAT(et.nombre SEPARATOR '||') AS tags_concat
       FROM vw_ficha_clase v
       LEFT JOIN clase_etiqueta ce ON ce.clase_id = v.clase_id
       LEFT JOIN etiqueta et ON et.etiqueta_id = ce.etiqueta_id
       WHERE v.clase_id = ?
       GROUP BY v.clase_id`,
      [claseId]
    );

    if (rows.length === 0) return null;
    const row = rows[0];

    return {
      resumen: mapRowToResumen(row),
      fechaImpartida: row.fecha_impartida,
      silaboUrl: row.silabo_url ?? '',
      semestre: `${row.ciclo}do Semestre ${row.anio}`,
      escuela: row.escuela,
      catedraticoIdRef: row.catedratico_id_ref,
    };
  }

  /** Sin paginacion a proposito: el llamador ya sabe exactamente que IDs necesita. */
  async getClasesBasico(claseIds: number[]): Promise<ClaseResumen[]> {
    if (claseIds.length === 0) return [];
    const pool = getPool();
    const [rows] = await pool.query<FichaClaseRow[]>(
      `SELECT v.*, GROUP_CONCAT(et.nombre SEPARATOR '||') AS tags_concat
       FROM vw_ficha_clase v
       LEFT JOIN clase_etiqueta ce ON ce.clase_id = v.clase_id
       LEFT JOIN etiqueta et ON et.etiqueta_id = ce.etiqueta_id
       WHERE v.clase_id IN (${claseIds.map(() => '?').join(',')})
       GROUP BY v.clase_id`,
      claseIds
    );
    return rows.map(mapRowToResumen);
  }

  /**
   * Catalogo principal (todos los roles): lista CURSOS, no clases
   * sueltas — 9 por pagina. Cada curso trae el conteo total de sus
   * clases grabadas, para que la tarjeta del curso lo muestre sin una
   * consulta aparte.
   */
  async listCursosCatalogo(filtro: ListCursosCatalogoFiltro): Promise<ListCursosCatalogoResultado> {
    const pool = getPool();
    const condiciones: string[] = [];
    const params: (string | number)[] = [];

    if (filtro.busqueda) {
      condiciones.push('(c.nombre LIKE ? OR c.codigo LIKE ?)');
      params.push(`%${filtro.busqueda}%`, `%${filtro.busqueda}%`);
    }
    const where = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const pagina = Math.max(filtro.pagina || 1, 1);
    const offset = (pagina - 1) * CURSOS_POR_PAGINA;

    const [countRows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM curso c ${where}`,
      params
    );
    const total = countRows[0]?.total ?? 0;

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT c.curso_id, c.codigo, c.nombre, c.creditos, e.nombre AS escuela,
              COUNT(cg.clase_id) AS total_clases
       FROM curso c
       JOIN escuela e ON e.escuela_id = c.escuela_id
       LEFT JOIN seccion_curso sc ON sc.curso_id = c.curso_id
       LEFT JOIN clase_grabada cg ON cg.seccion_id = sc.seccion_id
       ${where}
       GROUP BY c.curso_id
       ORDER BY c.codigo
       LIMIT ? OFFSET ?`,
      [...params, CURSOS_POR_PAGINA, offset]
    );

    return {
      items: rows.map((r) => ({
        cursoId: r.curso_id,
        codigo: r.codigo,
        nombre: r.nombre,
        escuela: r.escuela,
        creditos: r.creditos,
        totalClases: r.total_clases,
      })),
      total,
      pagina,
      totalPaginas: Math.max(Math.ceil(total / CURSOS_POR_PAGINA), 1),
    };
  }

  /**
   * Todas las clases de un curso (sin paginar — se agrupan por Unidad
   * en el frontend). A diferencia del catalogo principal, aqui SI se
   * quiere la lista completa: el usuario ya eligio el curso, no tiene
   * sentido volver a paginar dentro de el.
   */
  async getClasesPorCurso(cursoId: number): Promise<ClasesPorCurso | null> {
    const pool = getPool();
    const [cursoRows] = await pool.query<RowDataPacket[]>(
      `SELECT c.curso_id, c.codigo, c.nombre, c.creditos, e.nombre AS escuela
       FROM curso c
       JOIN escuela e ON e.escuela_id = c.escuela_id
       WHERE c.curso_id = ?`,
      [cursoId]
    );
    if (cursoRows.length === 0) return null;
    const curso = cursoRows[0];

    const [rows] = await pool.query<FichaClaseRow[]>(
      `SELECT v.*, GROUP_CONCAT(et.nombre SEPARATOR '||') AS tags_concat
       FROM vw_ficha_clase v
       LEFT JOIN clase_etiqueta ce ON ce.clase_id = v.clase_id
       LEFT JOIN etiqueta et ON et.etiqueta_id = ce.etiqueta_id
       WHERE v.curso_id = ?
       GROUP BY v.clase_id
       ORDER BY v.unidad, v.fecha_impartida, v.clase_id`,
      [cursoId]
    );

    return {
      cursoId: curso.curso_id,
      codigoCurso: curso.codigo,
      nombreCurso: curso.nombre,
      escuela: curso.escuela,
      creditos: curso.creditos,
      items: rows.map(mapRowToResumen),
    };
  }
}
