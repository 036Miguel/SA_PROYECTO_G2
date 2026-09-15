import path from 'path';
import { Router, Response } from 'express';
import { catalogClient } from '../grpc/catalogClient';
import { callGrpc } from '../grpc/identityClient';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware';
import { uploadMaterial } from '../middleware/uploadMiddleware';
import { subirMaterialAGcs, eliminarMaterialDeGcs } from '../storage/gcsClient';

export const catalogStaffRouter = Router();

// Solo Catedratico/Auxiliar pueden entrar aqui. La autorizacion de GRANO
// FINO (¿es dueño de ESTA seccion?) la hace catalog-service, no este
// middleware — requireRole solo confirma que el usuario tiene alguno de
// estos roles en general.
catalogStaffRouter.use(requireAuth, requireRole('Catedratico', 'Auxiliar', 'Admin'));

catalogStaffRouter.get('/secciones', async (req: AuthenticatedRequest, res: Response) => {
try {
    const response = await callGrpc<any, any>(catalogClient.listMisSecciones.bind(catalogClient), {
    usuarioId: req.usuarioId,
    });
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /catalog-staff/secciones:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

catalogStaffRouter.post('/clases', async (req: AuthenticatedRequest, res: Response) => {
const { seccionId, titulo, unidad, tema, fechaImpartida, urlVideo, silaboUrl, duracionSegundos, etiquetas } = req.body ?? {};

if (!seccionId || !titulo || !urlVideo) {
    return res.status(400).json({ success: false, message: 'seccionId, titulo y urlVideo son obligatorios.' });
}

try {
    const response = await callGrpc<any, { success: boolean; message: string; claseId: string }>(
    catalogClient.createClase.bind(catalogClient),
    {
        usuarioId: req.usuarioId,
        seccionId,
        titulo,
        unidad: unidad ?? '',
        tema: tema ?? '',
        fechaImpartida: fechaImpartida ?? '',
        urlVideo,
        silaboUrl: silaboUrl ?? '',
        duracionSegundos: duracionSegundos ?? 0,
        etiquetas: Array.isArray(etiquetas) ? etiquetas : [],
    }
    );
    return res.status(response.success ? 201 : 403).json(response);
} catch (err) {
    console.error('[api-gateway] Error en POST /catalog-staff/clases:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

catalogStaffRouter.put('/clases/:claseId', async (req: AuthenticatedRequest, res: Response) => {
const { titulo, unidad, tema, fechaImpartida, urlVideo, silaboUrl, duracionSegundos, etiquetas } = req.body ?? {};

try {
    const response = await callGrpc<any, { success: boolean; message: string }>(
    catalogClient.updateClase.bind(catalogClient),
    {
        usuarioId: req.usuarioId,
        claseId: req.params.claseId,
        titulo,
        unidad: unidad ?? '',
        tema: tema ?? '',
        fechaImpartida: fechaImpartida ?? '',
        urlVideo,
        silaboUrl: silaboUrl ?? '',
        duracionSegundos: duracionSegundos ?? 0,
        etiquetas: Array.isArray(etiquetas) ? etiquetas : [],
    }
    );
    return res.status(response.success ? 200 : 403).json(response);
} catch (err) {
    console.error('[api-gateway] Error en PUT /catalog-staff/clases/:claseId:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

catalogStaffRouter.get('/secciones/:seccionId/estudiantes', async (req: AuthenticatedRequest, res: Response) => {
try {
    const response = await callGrpc<any, { authorized: boolean; items: any[] }>(
    catalogClient.listEstudiantesSeccion.bind(catalogClient),
    { usuarioId: req.usuarioId, seccionId: req.params.seccionId }
    );
    if (!response.authorized) {
    return res.status(403).json({ success: false, message: 'No tienes permiso sobre esta sección.' });
    }
    return res.status(200).json(response);
} catch (err) {
    console.error('[api-gateway] Error en /catalog-staff/secciones/:id/estudiantes:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

/**
 * Matricula a un estudiante en la seccion. Disponible tanto para
 * Catedratico como para Auxiliar (a diferencia de crear/editar clases,
 * que es exclusivo del catedratico titular — esa distincion la aplica
 * catalog-service, no esta ruta).
 */
catalogStaffRouter.post('/secciones/:seccionId/matricular', async (req: AuthenticatedRequest, res: Response) => {
const { usuarioIdEstudiante } = req.body ?? {};
if (!usuarioIdEstudiante) {
    return res.status(400).json({ success: false, message: 'usuarioIdEstudiante es obligatorio.' });
}

try {
    const response = await callGrpc<any, { success: boolean; message: string }>(
    catalogClient.matricularEstudiante.bind(catalogClient),
    { usuarioId: req.usuarioId, seccionId: req.params.seccionId, usuarioIdEstudiante }
    );
    return res.status(response.success ? 201 : 403).json(response);
} catch (err) {
    console.error('[api-gateway] Error en POST /catalog-staff/secciones/:id/matricular:', err);
    return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
}
});

// ---------- Fase 2: Capitulos (Video Chapters) ----------

catalogStaffRouter.post('/clases/:claseId/capitulos', async (req: AuthenticatedRequest, res: Response) => {
    const { titulo, tiempoInicioSegundos, orden } = req.body ?? {};
    if (!titulo || tiempoInicioSegundos === undefined || orden === undefined) {
        return res.status(400).json({ success: false, message: 'titulo, tiempoInicioSegundos y orden son obligatorios.' });
    }
    try {
        const response = await callGrpc<any, { success: boolean; message: string; capituloId: string }>(
            catalogClient.crearCapitulo.bind(catalogClient),
            { usuarioId: req.usuarioId, claseId: req.params.claseId, titulo, tiempoInicioSegundos, orden }
        );
        return res.status(response.success ? 201 : 403).json(response);
    } catch (err) {
        console.error('[api-gateway] Error en POST /catalog-staff/clases/:claseId/capitulos:', err);
        return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
    }
});

catalogStaffRouter.put('/capitulos/:capituloId', async (req: AuthenticatedRequest, res: Response) => {
    const { titulo, tiempoInicioSegundos, orden } = req.body ?? {};
    try {
        const response = await callGrpc<any, { success: boolean; message: string }>(
            catalogClient.actualizarCapitulo.bind(catalogClient),
            { usuarioId: req.usuarioId, capituloId: req.params.capituloId, titulo, tiempoInicioSegundos, orden }
        );
        return res.status(response.success ? 200 : 403).json(response);
    } catch (err) {
        console.error('[api-gateway] Error en PUT /catalog-staff/capitulos/:capituloId:', err);
        return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
    }
});

catalogStaffRouter.delete('/capitulos/:capituloId', async (req: AuthenticatedRequest, res: Response) => {
    try {
        const response = await callGrpc<any, { success: boolean; message: string }>(
            catalogClient.eliminarCapitulo.bind(catalogClient),
            { usuarioId: req.usuarioId, capituloId: req.params.capituloId }
        );
        return res.status(response.success ? 200 : 403).json(response);
    } catch (err) {
        console.error('[api-gateway] Error en DELETE /catalog-staff/capitulos/:capituloId:', err);
        return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
    }
});

// ---------- Fase 2: Material Adjunto (Repositorio de Recursos) ----------
// El archivo llega como multipart/form-data (campo "file"), en memoria
// (uploadMaterial usa multer.memoryStorage). uploadMaterial ya rechazo
// extensiones no permitidas y aplico el limite de tamano antes de que
// este handler se ejecute; catalog-service vuelve a validar
// extension+MIME+tamano como fuente de verdad de negocio.
//
// El binario se sube a Google Cloud Storage ANTES de llamar a
// catalog-service; solo la URL publica resultante viaja por gRPC y
// queda persistida como "rutaAlmacenamiento".

catalogStaffRouter.post(
    '/clases/:claseId/materiales',
    (req, res, next) => {
        uploadMaterial.single('file')(req, res, (err: unknown) => {
            if (err) {
                // Extension no permitida o archivo demasiado grande (rechazado
                // por uploadMaterial ANTES de subir nada a GCS).
                const message = err instanceof Error ? err.message : 'Archivo inválido.';
                return res.status(400).json({ success: false, message });
            }
            next();
        });
    },
    async (req: AuthenticatedRequest, res: Response) => {
        const archivo = req.file;
        if (!archivo) {
            return res.status(400).json({ success: false, message: 'Debes adjuntar un archivo (campo "file").' });
        }

        const extension = path.extname(archivo.originalname).toLowerCase();
        let urlPublica: string;

        try {
            urlPublica = await subirMaterialAGcs(req.params.claseId, archivo);
        } catch (err) {
            console.error('[api-gateway] Error subiendo material a Google Cloud Storage:', err);
            return res.status(502).json({ success: false, message: 'No se pudo subir el archivo al almacenamiento en la nube.' });
        }

        try {
            const response = await callGrpc<any, { success: boolean; message: string; adjuntoId: string; version: number }>(
                catalogClient.registrarMaterialAdjunto.bind(catalogClient),
                {
                    usuarioId: req.usuarioId,
                    claseId: req.params.claseId,
                    nombreOriginal: archivo.originalname,
                    extension,
                    mimeType: archivo.mimetype,
                    tamanoBytes: archivo.size,
                    rutaAlmacenamiento: urlPublica,
                }
            );

            if (!response.success) {
                // catalog-service rechazo la validacion de negocio (MIME/tamano) —
                // no dejar el binario huerfano pagando almacenamiento en el bucket.
                await eliminarMaterialDeGcs(urlPublica);
                return res.status(400).json(response);
            }
            return res.status(201).json(response);
        } catch (err) {
            await eliminarMaterialDeGcs(urlPublica);
            console.error('[api-gateway] Error en POST /catalog-staff/clases/:claseId/materiales:', err);
            return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
        }
    }
);

catalogStaffRouter.delete('/materiales/:adjuntoId', async (req: AuthenticatedRequest, res: Response) => {
    try {
        const response = await callGrpc<any, { success: boolean; message: string; rutaAlmacenamiento?: string }>(
            catalogClient.eliminarMaterialAdjunto.bind(catalogClient),
            { usuarioId: req.usuarioId, adjuntoId: req.params.adjuntoId }
        );

        if (response.success && response.rutaAlmacenamiento) {
            // Borra el objeto en GCS DESPUES de confirmar que la fila ya se
            // eliminó — si esto fallara, solo queda un objeto huérfano
            // pagando almacenamiento (se registra en logs), nunca un
            // registro de BD apuntando a un archivo que ya no existe.
            await eliminarMaterialDeGcs(response.rutaAlmacenamiento);
        }

        return res.status(response.success ? 200 : 403).json({ success: response.success, message: response.message });
    } catch (err) {
        console.error('[api-gateway] Error en DELETE /catalog-staff/materiales/:adjuntoId:', err);
        return res.status(502).json({ success: false, message: 'Servicio de catálogo no disponible.' });
    }
});
