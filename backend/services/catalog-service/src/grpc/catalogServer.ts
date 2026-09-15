import path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { CatalogService } from '../services/catalogService';
import { DocenteService } from '../services/docenteService';
import { AdminCatalogService } from '../services/adminCatalogService';
import { CapituloService } from '../services/capituloService';
import { MaterialAdjuntoService } from '../services/materialAdjuntoService';

const PROTO_PATH = path.resolve(__dirname, '../../../../proto/catalog.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: false,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const catalogProto = grpc.loadPackageDefinition(packageDefinition) as any;

export function buildCatalogServer(
  catalogService: CatalogService,
  docenteService: DocenteService,
  adminCatalogService: AdminCatalogService,
  capituloService: CapituloService,
  materialAdjuntoService: MaterialAdjuntoService
): grpc.Server {
  const server = new grpc.Server();

  server.addService(catalogProto.catalog.CatalogService.service, {
    listClases: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const { busqueda, semestreId, escuelaId, limite, seccionId, cursoId, catedraticoId, pagina } = call.request;
        const resultado = await catalogService.listClases({
          busqueda: busqueda || undefined,
          semestreId: semestreId ? Number(semestreId) : undefined,
          escuelaId: escuelaId ? Number(escuelaId) : undefined,
          seccionId: seccionId ? Number(seccionId) : undefined,
          cursoId: cursoId ? Number(cursoId) : undefined,
          catedraticoId: catedraticoId ? Number(catedraticoId) : undefined,
          pagina: pagina || 1,
          limite: limite || 10,
        });
        callback(null, {
          items: resultado.items.map((i) => ({
            claseId: i.claseId,
            codigoCurso: i.codigoCurso,
            nombreCurso: i.nombreCurso,
            titulo: i.titulo,
            unidad: i.unidad,
            tema: i.tema,
            youtubeVideoId: i.youtubeVideoId,
            duracionSegundos: i.duracionSegundos,
            tags: i.tags,
            seccionId: i.seccionId,
          })),
          total: resultado.total,
          pagina: resultado.pagina,
          totalPaginas: resultado.totalPaginas,
        });
      } catch (err: any) {
        console.error('[catalog-service] Error en ListClases:', err);
        callback(null, { items: [], total: 0, pagina: 1, totalPaginas: 1 });
      }
    },

    getClaseDetalle: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const detalle = await catalogService.getClaseDetalle(Number(call.request.claseId));
        if (!detalle) {
          return callback(null, { found: false });
        }
        callback(null, {
          found: true,
          resumen: {
            claseId: detalle.resumen.claseId,
            codigoCurso: detalle.resumen.codigoCurso,
            nombreCurso: detalle.resumen.nombreCurso,
            titulo: detalle.resumen.titulo,
            unidad: detalle.resumen.unidad,
            tema: detalle.resumen.tema,
            youtubeVideoId: detalle.resumen.youtubeVideoId,
            duracionSegundos: detalle.resumen.duracionSegundos,
            tags: detalle.resumen.tags,
            seccionId: detalle.resumen.seccionId,
          },
          fechaImpartida: detalle.fechaImpartida,
          silaboUrl: detalle.silaboUrl,
          semestre: detalle.semestre,
          escuela: detalle.escuela,
          catedraticoIdRef: detalle.catedraticoIdRef,
        });
      } catch (err: any) {
        console.error('[catalog-service] Error en GetClaseDetalle:', err);
        callback(null, { found: false });
      }
    },

    listCursosInscritos: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const items = await catalogService.listCursosInscritos(Number(call.request.usuarioId));
        callback(null, {
          items: items.map((i) => ({
            seccionId: i.seccionId,
            cursoId: i.cursoId,
            codigoCurso: i.codigoCurso,
            nombreCurso: i.nombreCurso,
            creditos: i.creditos,
            seccion: i.seccion,
            horario: i.horario,
            catedraticoIdRef: i.catedraticoIdRef,
            estadoMatricula: i.estadoMatricula,
          })),
        });
      } catch (err: any) {
        console.error('[catalog-service] Error en ListCursosInscritos:', err);
        callback(null, { items: [] });
      }
    },

    inscribirCurso: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const result = await catalogService.inscribirCurso(
        Number(call.request.usuarioId),
        Number(call.request.seccionId)
      );
      callback(null, result);
    },

    listCursosCatalogo: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const { busqueda, pagina } = call.request;
        const resultado = await catalogService.listCursosCatalogo({
          busqueda: busqueda || undefined,
          pagina: pagina || 1,
        });
        callback(null, {
          items: resultado.items.map((i) => ({
            cursoId: i.cursoId,
            codigo: i.codigo,
            nombre: i.nombre,
            escuela: i.escuela,
            creditos: i.creditos,
            totalClases: i.totalClases,
          })),
          total: resultado.total,
          pagina: resultado.pagina,
          totalPaginas: resultado.totalPaginas,
        });
      } catch (err) {
        console.error('[catalog-service] Error en ListCursosCatalogo:', err);
        callback(null, { items: [], total: 0, pagina: 1, totalPaginas: 1 });
      }
    },

    listClasesPorCurso: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const resultado = await catalogService.getClasesPorCurso(Number(call.request.cursoId));
        if (!resultado) {
          return callback(null, { found: false });
        }
        callback(null, {
          found: true,
          cursoId: resultado.cursoId,
          codigoCurso: resultado.codigoCurso,
          nombreCurso: resultado.nombreCurso,
          escuela: resultado.escuela,
          creditos: resultado.creditos,
          items: resultado.items.map((i) => ({
            claseId: i.claseId,
            codigoCurso: i.codigoCurso,
            nombreCurso: i.nombreCurso,
            titulo: i.titulo,
            unidad: i.unidad,
            tema: i.tema,
            youtubeVideoId: i.youtubeVideoId,
            duracionSegundos: i.duracionSegundos,
            tags: i.tags,
            seccionId: i.seccionId,
          })),
        });
      } catch (err) {
        console.error('[catalog-service] Error en ListClasesPorCurso:', err);
        callback(null, { found: false });
      }
    },

    listMisSecciones: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const items = await docenteService.listMisSecciones(Number(call.request.usuarioId));
        callback(null, {
          items: items.map((i) => ({
            seccionId: i.seccionId,
            codigoCurso: i.codigoCurso,
            nombreCurso: i.nombreCurso,
            seccion: i.seccion,
            horario: i.horario,
            rolStaff: i.rolStaff,
            totalEstudiantes: i.totalEstudiantes,
          })),
        });
      } catch (err) {
        console.error('[catalog-service] Error en ListMisSecciones:', err);
        callback(null, { items: [] });
      }
    },

    createClase: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const r = call.request;
      const result = await docenteService.createClase(
        Number(r.usuarioId),
        {
          seccionId: Number(r.seccionId),
          titulo: r.titulo,
          unidad: r.unidad,
          tema: r.tema,
          fechaImpartida: r.fechaImpartida,
          urlVideo: r.urlVideo,
          silaboUrl: r.silaboUrl,
          duracionSegundos: r.duracionSegundos,
        },
        r.etiquetas ?? []
      );
      callback(null, {
        success: result.success,
        message: result.message,
        claseId: result.claseId ?? 0,
      });
    },

    updateClase: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const r = call.request;
      const result = await docenteService.updateClase(
        Number(r.usuarioId),
        Number(r.claseId),
        {
          seccionId: 0,
          titulo: r.titulo,
          unidad: r.unidad,
          tema: r.tema,
          fechaImpartida: r.fechaImpartida,
          urlVideo: r.urlVideo,
          silaboUrl: r.silaboUrl,
          duracionSegundos: r.duracionSegundos,
        },
        r.etiquetas ?? []
      );
      callback(null, result);
    },

    listEstudiantesSeccion: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const result = await docenteService.listEstudiantesSeccion(
        Number(call.request.usuarioId),
        Number(call.request.seccionId)
      );
      callback(null, {
        authorized: result.authorized,
        items: result.items.map((i) => ({
          usuarioIdRef: i.usuarioIdRef,
          estadoMatricula: i.estadoMatricula,
          fechaInscripcion: i.fechaInscripcion,
        })),
      });
    },

    matricularEstudiante: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const result = await docenteService.matricularEstudiante(
        Number(call.request.usuarioId),
        Number(call.request.seccionId),
        Number(call.request.usuarioIdEstudiante)
      );
      callback(null, result);
    },

    // ---------- Fase 2: Capitulos ----------

    crearCapitulo: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const r = call.request;
      const result = await capituloService.crearCapitulo(Number(r.usuarioId), {
        claseId: Number(r.claseId),
        titulo: r.titulo,
        tiempoInicioSegundos: Number(r.tiempoInicioSegundos),
        orden: Number(r.orden),
      });
      callback(null, {
        success: result.success,
        message: result.message,
        capituloId: result.capituloId ?? 0,
      });
    },

    listarCapitulos: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const items = await capituloService.listarCapitulos(Number(call.request.claseId));
        callback(null, {
          items: items.map((c) => ({
            capituloId: c.capituloId,
            claseId: c.claseId,
            titulo: c.titulo,
            tiempoInicioSegundos: c.tiempoInicioSegundos,
            orden: c.orden,
          })),
        });
      } catch (err) {
        console.error('[catalog-service] Error en ListarCapitulos:', err);
        callback(null, { items: [] });
      }
    },

    actualizarCapitulo: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const r = call.request;
      const result = await capituloService.actualizarCapitulo(Number(r.usuarioId), Number(r.capituloId), {
        titulo: r.titulo,
        tiempoInicioSegundos: Number(r.tiempoInicioSegundos),
        orden: Number(r.orden),
      });
      callback(null, result);
    },

    eliminarCapitulo: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const result = await capituloService.eliminarCapitulo(
        Number(call.request.usuarioId),
        Number(call.request.capituloId)
      );
      callback(null, result);
    },

    // ---------- Fase 2: Material Adjunto ----------

    registrarMaterialAdjunto: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const r = call.request;
      const result = await materialAdjuntoService.registrarMaterial(Number(r.usuarioId), {
        claseId: Number(r.claseId),
        nombreOriginal: r.nombreOriginal,
        extension: r.extension,
        mimeType: r.mimeType,
        rutaAlmacenamiento: r.rutaAlmacenamiento,
        tamanoBytes: Number(r.tamanoBytes),
      });
      callback(null, {
        success: result.success,
        message: result.message,
        adjuntoId: result.adjuntoId ?? 0,
        version: result.version ?? 0,
      });
    },

    listarMaterialesAdjuntos: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const items = await materialAdjuntoService.listarMateriales(Number(call.request.claseId));
        callback(null, {
          items: items.map((m) => ({
            adjuntoId: m.adjuntoId,
            claseId: m.claseId,
            nombreOriginal: m.nombreOriginal,
            extension: m.extension,
            mimeType: m.mimeType,
            tamanoBytes: m.tamanoBytes,
            version: m.version,
            subidoPor: m.subidoPor,
            fechaSubida: m.fechaSubida,
            contadorDescargas: m.contadorDescargas,
            rutaAlmacenamiento: m.rutaAlmacenamiento,
          })),
        });
      } catch (err) {
        console.error('[catalog-service] Error en ListarMaterialesAdjuntos:', err);
        callback(null, { items: [] });
      }
    },

    eliminarMaterialAdjunto: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const result = await materialAdjuntoService.eliminarMaterial(
        Number(call.request.usuarioId),
        Number(call.request.adjuntoId)
      );
      callback(null, {
        success: result.success,
        message: result.message,
        rutaAlmacenamiento: result.rutaAlmacenamiento ?? '',
      });
    },

    registrarDescargaMaterialAdjunto: async (
      call: grpc.ServerUnaryCall<any, any>,
      callback: grpc.sendUnaryData<any>
    ) => {
      const result = await materialAdjuntoService.registrarDescarga(Number(call.request.adjuntoId));
      callback(null, {
        found: result.found,
        rutaAlmacenamiento: result.rutaAlmacenamiento ?? '',
        nombreOriginal: result.nombreOriginal ?? '',
      });
    },

    listEscuelas: async (_call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const items = await adminCatalogService.listEscuelas();
      callback(null, { items: items.map((i) => ({ escuelaId: i.escuelaId, nombre: i.nombre })) });
    },

    createEscuela: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        await adminCatalogService.createEscuela(call.request.nombre);
        callback(null, { success: true, message: 'Escuela creada.' });
      } catch (err: any) {
        callback(null, { success: false, message: err.message });
      }
    },

    listCursosAdmin: async (_call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const items = await adminCatalogService.listCursos();
      callback(null, {
        items: items.map((i) => ({
          cursoId: i.cursoId,
          nombre: i.nombre,
          codigo: i.codigo,
          creditos: i.creditos,
          escuelaId: i.escuelaId,
        })),
      });
    },

    createCurso: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const r = call.request;
        await adminCatalogService.createCurso({
          nombre: r.nombre,
          codigo: r.codigo,
          creditos: r.creditos,
          escuelaId: Number(r.escuelaId),
        });
        callback(null, { success: true, message: 'Curso creado.' });
      } catch (err: any) {
        callback(null, { success: false, message: err.message });
      }
    },

    listSemestres: async (_call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const items = await adminCatalogService.listSemestres();
      callback(null, { items: items.map((i) => ({ semestreId: i.semestreId, anio: i.anio, ciclo: i.ciclo })) });
    },

    createSemestre: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        await adminCatalogService.createSemestre(call.request.anio, call.request.ciclo);
        callback(null, { success: true, message: 'Semestre creado.' });
      } catch (err: any) {
        callback(null, { success: false, message: err.message });
      }
    },

    createSeccion: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const r = call.request;
        const seccionId = await adminCatalogService.createSeccion({
          cursoId: Number(r.cursoId),
          semestreId: Number(r.semestreId),
          catedraticoIdRef: Number(r.catedraticoIdRef),
          seccion: r.seccion,
          horario: r.horario,
        });
        callback(null, { success: true, message: 'Sección creada.', seccionId });
      } catch (err: any) {
        callback(null, { success: false, message: err.message, seccionId: 0 });
      }
    },

    listSeccionesAdmin: async (_call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const items = await adminCatalogService.listSecciones();
      callback(null, {
        items: items.map((i) => ({
          seccionId: i.seccionId,
          codigoCurso: i.codigoCurso,
          nombreCurso: i.nombreCurso,
          seccion: i.seccion,
          horario: i.horario,
          catedraticoIdRef: i.catedraticoIdRef,
          anio: i.anio,
          ciclo: i.ciclo,
        })),
      });
    },

    assignAuxiliar: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        await adminCatalogService.assignAuxiliar(Number(call.request.seccionId), Number(call.request.usuarioIdRef));
        callback(null, { success: true, message: 'Auxiliar asignado.' });
      } catch (err: any) {
        callback(null, { success: false, message: err.message });
      }
    },

    listDocentesActivos: async (_call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const ids = await adminCatalogService.listDocentesActivos();
      callback(null, { catedraticoIds: ids });
    },

    importarClasesCsv: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const resultado = await adminCatalogService.importarClasesCsv(call.request.csvContent ?? '');
      callback(null, {
        success: resultado.success,
        message: resultado.message,
        creadas: resultado.creadas,
        errores: resultado.errores.map((e) => ({ fila: e.fila, motivo: e.motivo })),
      });
    },
  });

  return server;
}
