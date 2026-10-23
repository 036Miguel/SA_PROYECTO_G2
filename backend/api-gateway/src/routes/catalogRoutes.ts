import { Router, Response } from 'express';
import { catalogClient } from '../grpc/catalogClient';
import { identityClient, callGrpc } from '../grpc/identityClient';
import { requireAuth, AuthenticatedRequest } from '../middleware/authMiddleware';
import {
esClaseExterna,
idEnAliado,
idSintetico,
federationGet,
origenLocal,
origenExterno,
detalleExternoComoLocal,
capitulosExternosComoLocal,
materialesExternosComoLocal,
} from '../federation/externalCatalog';

export const catalogRouter = Router();

catalogRouter.use(requireAuth);

catalogRouter.get('/clases', async (req: AuthenticatedRequest, res: Response) => {
const { busqueda, semestreId, escuelaId, limite, seccionId, cursoId, catedraticoId, pagina } = req.query;
try {
    const response = await callGrpc<any, any>(catalogClient.listClases.bind(catalogClient), {
    busqueda: busqueda ?? '',
    semestreId: semestreId ? Number(semestreId) : 0,
    escuelaId: escuelaId ? Number(escuelaId) : 0,
    seccionId: seccionId ? Number(seccionId) : 0,
    cursoId: cursoId ? Number(cursoId) : 0,
    catedraticoId: catedraticoId ? Number(catedraticoId) : 0,
    pagina: pagina ? Number(pagina) : 1,
    // El tope real (10) lo aplica catalog-service sin importar lo que
    // se pida aqui — "limite" solo viaja por si algun consumidor
    // interno quisiera menos de 10.
    limite: limite ? Number(limite) : 10,
    });
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /catalog/clases:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

/**
 * Filtros del catalogo (Semestre/Escuela/Curso/Docente), disponibles
 * para CUALQUIER usuario autenticado — a diferencia de
 * /api/catalog-admin/* (solo Admin), estas son lecturas de apoyo para
 * poblar los selects de filtro en /catalogo, no gestion administrativa.
 */
catalogRouter.get('/escuelas', async (_req: AuthenticatedRequest, res: Response) => {
const response = await callGrpc<any, any>(catalogClient.listEscuelas.bind(catalogClient), {});
return res.status(200).json(response);
});

catalogRouter.get('/cursos', async (_req: AuthenticatedRequest, res: Response) => {
const response = await callGrpc<any, any>(catalogClient.listCursosAdmin.bind(catalogClient), {});
return res.status(200).json(response);
});

catalogRouter.get('/semestres', async (_req: AuthenticatedRequest, res: Response) => {
const response = await callGrpc<any, any>(catalogClient.listSemestres.bind(catalogClient), {});
return res.status(200).json(response);
});

/** Docentes con al menos una sección activa, con nombre resuelto desde identity-service. */
catalogRouter.get('/docentes', async (_req: AuthenticatedRequest, res: Response) => {
try {
    const idsResponse = await callGrpc<any, { catedraticoIds: string[] }>(
    catalogClient.listDocentesActivos.bind(catalogClient),
    {}
    );
    const ids = idsResponse.catedraticoIds ?? [];
    if (ids.length === 0) {
    return res.status(200).json({ items: [] });
    }

    const nombresResponse = await callGrpc<any, any>(identityClient.getUsuariosBasico.bind(identityClient), {
    usuarioIds: ids,
    });
    return res.status(200).json(nombresResponse);
} catch (err) {
    console.error('[api-gateway] Error en /catalog/docentes:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

/**
 * Buscador UNIFICADO (federacion): clases locales + clases del grupo aliado,
 * cada una con su origen para etiquetarla en la UI. La pagina N pide la
 * pagina N de cada fuente. Si una fuente falla, la otra se muestra igual.
 */
catalogRouter.get('/buscar', async (req: AuthenticatedRequest, res: Response) => {
const busqueda = typeof req.query.busqueda === 'string' ? req.query.busqueda : '';
const pagina = Math.max(1, Math.floor(Number(req.query.pagina) || 1));
// fuente=externa: solo grabaciones de grupos aliados (seccion del catalogo sin busqueda).
const soloExternas = req.query.fuente === 'externa';

const [locales, externas] = await Promise.allSettled([
    soloExternas
    ? Promise.resolve(null)
    : callGrpc<any, any>(catalogClient.listClases.bind(catalogClient), { busqueda, pagina, limite: 10 }),
    federationGet(`/clases?busqueda=${encodeURIComponent(busqueda)}&pagina=${pagina}`),
]);

const local = locales.status === 'fulfilled' ? locales.value : null;
const ext = externas.status === 'fulfilled' && externas.value.status === 200 ? externas.value.body : null;
if (!soloExternas && locales.status === 'rejected') console.error('[api-gateway] /catalog/buscar: fallo el catalogo local:', locales.reason);
if (externas.status === 'rejected') console.error('[api-gateway] /catalog/buscar: federation-service no responde:', externas.reason);

const itemsLocales = (local?.items ?? []).map((c: any) => ({
    origen: origenLocal(),
    claseId: c.claseId,
    titulo: c.titulo,
    codigoCurso: c.codigoCurso,
    nombreCurso: c.nombreCurso,
    unidad: c.unidad,
    tema: c.tema,
    duracionSegundos: c.duracionSegundos,
    tags: c.tags ?? [],
}));
const itemsExternos = (ext?.items ?? []).map((c: any) => ({
    origen: origenExterno(ext.origen),
    claseId: idSintetico(c.claseIdExterno),
    titulo: c.titulo,
    codigoCurso: c.codigoCurso,
    nombreCurso: c.nombreCurso,
    unidad: c.unidad,
    tema: c.tema,
    duracionSegundos: c.duracionSegundos,
    tags: c.tags ?? [],
}));

return res.status(200).json({
    items: [...itemsLocales, ...itemsExternos],
    pagina,
    total: (local?.total ?? 0) + (ext?.total ?? 0),
    totalPaginas: Math.max(local?.totalPaginas ?? 0, ext?.totalPaginas ?? 0),
    fuentes: {
    local: { disponible: Boolean(local), total: local?.total ?? 0 },
    externa: {
        disponible: Boolean(ext?.disponible),
        total: ext?.total ?? 0,
        nombre: ext?.origen?.nombre ?? 'Grupo aliado',
        etiqueta: ext?.origen?.etiqueta ?? 'Grabación Externa',
    },
    },
});
});

catalogRouter.get('/clases/:claseId', async (req: AuthenticatedRequest, res: Response) => {
try {
    // Clase del grupo aliado (federacion): mismo contrato de respuesta que una local.
    if (esClaseExterna(req.params.claseId)) {
    const ext = await federationGet(`/clases/${idEnAliado(req.params.claseId)}`);
    if (ext.status === 404) return res.status(404).json({ success: false, message: 'Clase no encontrada.' });
    if (ext.status !== 200) {
        return res.status(502).json({ success: false, message: 'El catálogo del grupo aliado no está disponible.' });
    }
    return res.status(200).json(detalleExternoComoLocal(ext.body));
    }

    const response = await callGrpc<any, any>(catalogClient.getClaseDetalle.bind(catalogClient), {
    claseId: req.params.claseId,
    });
    if (!response.found) {
    return res.status(404).json({ success: false, message: 'Clase no encontrada.' });
    }
    return res.status(200).json({ ...response, origen: origenLocal() });
} catch (err) {
    console.error('[api-gateway] Error en GET /catalog/clases/:claseId:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

catalogRouter.get('/asignaciones', async (req: AuthenticatedRequest, res: Response) => {
try {
    const response = await callGrpc<any, any>(catalogClient.listCursosInscritos.bind(catalogClient), {
    usuarioId: req.usuarioId,
    });
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /catalog/asignaciones:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

catalogRouter.post('/asignaciones', async (req: AuthenticatedRequest, res: Response) => {
const { seccionId } = req.body ?? {};
if (!seccionId) {
    return res.status(400).json({ success: false, message: 'seccionId es obligatorio.' });
}

try {
    const response = await callGrpc<any, { success: boolean; message: string }>(
    catalogClient.inscribirCurso.bind(catalogClient),
    { usuarioId: req.usuarioId, seccionId }
    );
    return res.status(response.success ? 201 : 409).json(response);
} catch (err) {
    console.error('[api-gateway] Error en POST /catalog/asignaciones:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

/**
 * Catalogo principal (todos los roles): CURSOS, no clases sueltas —
 * 9 por pagina. Ruta distinta de /cursos (que devuelve el listado
 * completo sin paginar, usado solo para poblar selects de filtro).
 */
catalogRouter.get('/cursos-catalogo', async (req: AuthenticatedRequest, res: Response) => {
const { busqueda, pagina } = req.query;
try {
    const response = await callGrpc<any, any>(catalogClient.listCursosCatalogo.bind(catalogClient), {
    busqueda: busqueda ?? '',
    pagina: pagina ? Number(pagina) : 1,
    });
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /catalog/cursos-catalogo:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

/** Todas las clases de un curso, agrupables por Unidad en el frontend. */
catalogRouter.get('/cursos-catalogo/:cursoId/clases', async (req: AuthenticatedRequest, res: Response) => {
try {
    const response = await callGrpc<any, any>(catalogClient.listClasesPorCurso.bind(catalogClient), {
    cursoId: req.params.cursoId,
    });
    if (!response.found) {
    return res.status(404).json({ success: false, message: 'Curso no encontrado.' });
    }
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /catalog/cursos-catalogo/:id/clases:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

// ---------- Fase 2: Capitulos (lectura, cualquier autenticado) ----------

catalogRouter.get('/clases/:claseId/capitulos', async (req: AuthenticatedRequest, res: Response) => {
try {
    if (esClaseExterna(req.params.claseId)) {
    const ext = await federationGet(`/clases/${idEnAliado(req.params.claseId)}`);
    if (ext.status !== 200) return res.status(200).json({ items: [] });
    return res.status(200).json({ items: capitulosExternosComoLocal(req.params.claseId, ext.body) });
    }
    const response = await callGrpc<any, { items: any[] }>(catalogClient.listarCapitulos.bind(catalogClient), {
    claseId: req.params.claseId,
    });
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /catalog/clases/:claseId/capitulos:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

// ---------- Fase 2: Material Adjunto (lectura y descarga, cualquier autenticado) ----------

catalogRouter.get('/clases/:claseId/materiales', async (req: AuthenticatedRequest, res: Response) => {
try {
    if (esClaseExterna(req.params.claseId)) {
    const ext = await federationGet(`/clases/${idEnAliado(req.params.claseId)}`);
    if (ext.status !== 200) return res.status(200).json({ items: [] });
    return res.status(200).json({ items: materialesExternosComoLocal(req.params.claseId, ext.body) });
    }
    const response = await callGrpc<any, { items: any[] }>(
    catalogClient.listarMaterialesAdjuntos.bind(catalogClient),
    { claseId: req.params.claseId }
    );
    // rutaAlmacenamiento es un detalle interno del gateway — no exponerlo al cliente.
    const items = (response.items ?? []).map(({ rutaAlmacenamiento, ...resto }) => resto);
    return res.status(200).json({ items });
} catch (err) {
    console.error('[api-gateway] Error en /catalog/clases/:claseId/materiales:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

catalogRouter.get('/materiales/:adjuntoId/descargar', async (req: AuthenticatedRequest, res: Response) => {
try {
    const response = await callGrpc<any, { found: boolean; rutaAlmacenamiento: string; nombreOriginal: string }>(
    catalogClient.registrarDescargaMaterialAdjunto.bind(catalogClient),
    { adjuntoId: req.params.adjuntoId }
    );
    if (!response.found) {
    return res.status(404).json({ success: false, message: 'Material adjunto no encontrado.' });
    }

    // El binario vive en Google Cloud Storage (bucket publico); el gateway
    // ya no lo streamea desde disco, solo redirige a la URL publica. El
    // nombre "bonito" para la descarga lo fija el Content-Disposition que
    // se guardo como metadata del objeto al subirlo (ver storage/gcsClient.ts).
    return res.redirect(302, response.rutaAlmacenamiento);
} catch (err) {
    console.error('[api-gateway] Error en GET /catalog/materiales/:adjuntoId/descargar:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});
