import { Router, Response } from 'express';
import { catalogClient } from '../grpc/catalogClient';
import { callGrpc } from '../grpc/identityClient';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware';

export const catalogAdminRouter = Router();

catalogAdminRouter.use(requireAuth, requireRole('Admin'));

catalogAdminRouter.get('/escuelas', async (_req: AuthenticatedRequest, res: Response) => {
const response = await callGrpc<any, any>(catalogClient.listEscuelas.bind(catalogClient), {});
return res.status(200).json(response);
});

catalogAdminRouter.post('/escuelas', async (req: AuthenticatedRequest, res: Response) => {
const response = await callGrpc<any, any>(catalogClient.createEscuela.bind(catalogClient), {
    nombre: req.body?.nombre,
});
return res.status(response.success ? 201 : 400).json(response);
});

catalogAdminRouter.get('/cursos', async (_req: AuthenticatedRequest, res: Response) => {
const response = await callGrpc<any, any>(catalogClient.listCursosAdmin.bind(catalogClient), {});
return res.status(200).json(response);
});

catalogAdminRouter.post('/cursos', async (req: AuthenticatedRequest, res: Response) => {
const { nombre, codigo, creditos, escuelaId } = req.body ?? {};
const response = await callGrpc<any, any>(catalogClient.createCurso.bind(catalogClient), {
    nombre,
    codigo,
    creditos,
    escuelaId,
});
return res.status(response.success ? 201 : 400).json(response);
});

catalogAdminRouter.get('/semestres', async (_req: AuthenticatedRequest, res: Response) => {
const response = await callGrpc<any, any>(catalogClient.listSemestres.bind(catalogClient), {});
return res.status(200).json(response);
});

catalogAdminRouter.post('/semestres', async (req: AuthenticatedRequest, res: Response) => {
const { anio, ciclo } = req.body ?? {};
const response = await callGrpc<any, any>(catalogClient.createSemestre.bind(catalogClient), { anio, ciclo });
return res.status(response.success ? 201 : 400).json(response);
});

catalogAdminRouter.get('/secciones', async (_req: AuthenticatedRequest, res: Response) => {
const response = await callGrpc<any, any>(catalogClient.listSeccionesAdmin.bind(catalogClient), {});
return res.status(200).json(response);
});

catalogAdminRouter.post('/secciones', async (req: AuthenticatedRequest, res: Response) => {
const { cursoId, semestreId, catedraticoIdRef, seccion, horario } = req.body ?? {};
const response = await callGrpc<any, any>(catalogClient.createSeccion.bind(catalogClient), {
    cursoId,
    semestreId,
    catedraticoIdRef,
    seccion,
    horario: horario ?? '',
});
return res.status(response.success ? 201 : 400).json(response);
});

catalogAdminRouter.post('/secciones/:seccionId/auxiliares', async (req: AuthenticatedRequest, res: Response) => {
const response = await callGrpc<any, any>(catalogClient.assignAuxiliar.bind(catalogClient), {
    seccionId: req.params.seccionId,
    usuarioIdRef: req.body?.usuarioIdRef,
});
return res.status(response.success ? 201 : 400).json(response);
});

/** Docentes (catedraticos) con al menos una seccion asignada — para el filtro "Docente" del catalogo paginado. */
catalogAdminRouter.get('/docentes-activos', async (_req: AuthenticatedRequest, res: Response) => {
const response = await callGrpc<any, any>(catalogClient.listDocentesActivos.bind(catalogClient), {});
return res.status(200).json(response);
});

/**
 * Ingesta masiva de clases via CSV. El parseo real ocurre en
 * catalog-service (para que la validacion/insercion queden juntas,
 * atomicas por fila, siempre pasando por sp_registrar_clase) — aqui
 * solo se reenvia el contenido crudo del archivo.
 */
catalogAdminRouter.post('/clases/importar-csv', async (req: AuthenticatedRequest, res: Response) => {
const { csvContent } = req.body ?? {};
if (!csvContent || typeof csvContent !== 'string') {
    return res.status(400).json({ success: false, message: 'csvContent (texto del archivo) es obligatorio.' });
}

try {
    const response = await callGrpc<any, any>(catalogClient.importarClasesCsv.bind(catalogClient), {
    csvContent,
    });
    return res.status(response.creadas > 0 ? 201 : 400).json(response);
} catch (err) {
    console.error('[api-gateway] Error en POST /catalog-admin/clases/importar-csv:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});
