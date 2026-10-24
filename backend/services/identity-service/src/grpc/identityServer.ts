import path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { AuthService } from '../services/authService';
import { SessionService } from '../services/sessionService';
import { AdminUsuarioService } from '../services/adminUsuarioService';
import { PerfilService } from '../services/perfilService';
import { NotificacionService } from '../services/notificacionService';
import { JwtService } from '../utils/jwtService';
import { IUsuarioRepository } from '../repositories/usuarioRepository';
import { IUsuarioResolverRepository } from '../repositories/usuarioResolverRepository';
import { IPreferenciaRepository } from '../repositories/preferenciaRepository';
import { logger } from '../logging/logger';

// x-correlation-id lo fija el gateway; si no llega, simplemente no se incluye en los logs.
function correlationIdDe(call: grpc.ServerUnaryCall<any, any>): string | undefined {
  try {
    const valor = call.metadata.get('x-correlation-id')[0];
    return valor ? String(valor) : undefined;
  } catch {
    return undefined;
  }
}

const PROTO_PATH = path.resolve(__dirname, '../../../../proto/identity.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: false,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const identityProto = grpc.loadPackageDefinition(packageDefinition) as any;

export function buildIdentityServer(
  authService: AuthService,
  jwtService: JwtService,
  sessionService: SessionService,
  usuarioRepository: IUsuarioRepository,
  adminUsuarioService: AdminUsuarioService,
  perfilService: PerfilService,
  usuarioResolverRepository: IUsuarioResolverRepository,
  notificacionService: NotificacionService,
  preferenciaRepository: IPreferenciaRepository
): grpc.Server {
  const server = new grpc.Server();

  server.addService(identityProto.identity.IdentityService.service, {
    register: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const { correoInstitucional, nombre, apellido, password } = call.request;
        const result = await authService.register({
          correo: correoInstitucional,
          nombre,
          apellido,
          password,
        });
        callback(null, {
          success: result.success,
          message: result.message,
          usuarioId: result.usuarioId ?? 0,
        });
      } catch (err: any) {
        callback(null, { success: false, message: err.message ?? 'Error interno', usuarioId: 0 });
      }
    },

    login: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const { correoInstitucional, password, userAgent, ipOrigen } = call.request;
        const result = await authService.login({
          correo: correoInstitucional,
          password,
          meta: { userAgent, ipOrigen },
          correlationId: correlationIdDe(call),
        });
        callback(null, {
          success: result.success,
          message: result.message,
          jwtToken: result.accessToken ?? '',
          refreshToken: result.refreshToken ?? '',
          usuarioId: result.usuarioId ?? 0,
          roles: result.roles ?? [],
        });
      } catch (err: any) {
        callback(null, {
          success: false,
          message: err.message ?? 'Error interno',
          jwtToken: '',
          refreshToken: '',
          usuarioId: 0,
          roles: [],
        });
      }
    },

    loginWithGoogle: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const { idToken, userAgent, ipOrigen } = call.request;
        const result = await authService.loginWithGoogle(idToken, { userAgent, ipOrigen }, correlationIdDe(call));
        callback(null, {
          success: result.success,
          message: result.message,
          jwtToken: result.accessToken ?? '',
          refreshToken: result.refreshToken ?? '',
          usuarioId: result.usuarioId ?? 0,
          roles: result.roles ?? [],
        });
      } catch (err: any) {
        callback(null, {
          success: false,
          message: err.message ?? 'No fue posible validar la cuenta de Google.',
          jwtToken: '',
          refreshToken: '',
          usuarioId: 0,
          roles: [],
        });
      }
    },

    validateToken: (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const payload = jwtService.verify(call.request.jwtToken);
        callback(null, {
          valid: true,
          usuarioId: payload.usuarioId,
          roles: payload.roles,
          message: 'Token valido',
        });
      } catch (err: any) {
        callback(null, {
          valid: false,
          usuarioId: 0,
          roles: [],
          message: 'Token invalido o expirado',
        });
      }
    },

    refreshToken: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const { accessToken, refreshToken } = await sessionService.refresh(
          call.request.refreshToken,
          async (usuarioId: number) => {
            const usuario = await usuarioRepository.findById(usuarioId);
            if (!usuario) throw new Error('Usuario asociado a la sesion ya no existe.');
            const roles = await usuarioRepository.getRoles(usuarioId);
            return { correoInstitucional: usuario.correo_institucional, roles };
          }
        );
        callback(null, {
          success: true,
          message: 'Sesion renovada.',
          jwtToken: accessToken,
          refreshToken,
        });
      } catch (err: any) {
        callback(null, {
          success: false,
          message: err.message ?? 'No fue posible renovar la sesion.',
          jwtToken: '',
          refreshToken: '',
        });
      }
    },

    logout: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        await authService.logout(call.request.refreshToken, correlationIdDe(call));
        callback(null, { success: true, message: 'Sesion cerrada y revocada.' });
      } catch (err: any) {
        callback(null, { success: false, message: err.message ?? 'Error al cerrar sesion.' });
      }
    },

    listUsuarios: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const items = await adminUsuarioService.listUsuarios(call.request.busqueda ?? '', call.request.limite);
        callback(null, {
          items: items.map((i) => ({
            usuarioId: i.usuarioId,
            correoInstitucional: i.correoInstitucional,
            nombre: i.nombre,
            apellido: i.apellido,
            estadoCuenta: i.estadoCuenta,
            roles: i.roles,
          })),
        });
      } catch (err) {
        logger.error({ 'error.message': (err as Error)?.message, correlation_id: correlationIdDe(call) }, 'Error en ListUsuarios');
        callback(null, { items: [] });
      }
    },

    updateRolesUsuario: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const result = await adminUsuarioService.updateRoles(Number(call.request.usuarioId), call.request.roles ?? []);
      callback(null, result);
    },

    updateEstadoCuenta: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const result = await adminUsuarioService.updateEstadoCuenta(
        Number(call.request.usuarioId),
        call.request.estadoCuenta
      );
      callback(null, result);
    },

    getPerfil: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const perfil = await perfilService.getPerfil(Number(call.request.usuarioId));
        if (!perfil) {
          return callback(null, { found: false });
        }
        callback(null, {
          found: true,
          usuarioId: perfil.usuarioId,
          correoInstitucional: perfil.correoInstitucional,
          nombre: perfil.nombre,
          apellido: perfil.apellido,
          carnet: perfil.carnet,
          carrera: perfil.carrera,
          semestreActual: perfil.semestreActual,
          roles: perfil.roles,
        });
      } catch (err) {
        logger.error({ 'error.message': (err as Error)?.message, correlation_id: correlationIdDe(call) }, 'Error en GetPerfil');
        callback(null, { found: false });
      }
    },

    updatePerfil: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const r = call.request;
      try {
        const result = await perfilService.updatePerfil(Number(r.usuarioId), {
          nombre: r.nombre,
          apellido: r.apellido,
          carnet: r.carnet ?? '',
          carrera: r.carrera ?? '',
          semestreActual: r.semestreActual ?? 0,
        });
        callback(null, result);
      } catch (err) {
        // Antes un error de BD dejaba la llamada gRPC sin respuesta.
        logger.error({ 'error.message': (err as Error)?.message, correlation_id: correlationIdDe(call) }, 'Error en UpdatePerfil');
        callback(null, { success: false, message: 'No se pudo guardar el perfil. Intenta de nuevo.' });
      }
    },

    changePassword: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      const result = await perfilService.changePassword(
        Number(call.request.usuarioId),
        call.request.passwordActual,
        call.request.passwordNueva
      );
      callback(null, result);
    },

    getUsuariosBasico: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const ids = (call.request.usuarioIds ?? []).map((id: string | number) => Number(id));
        const items = await usuarioResolverRepository.getUsuariosBasico(ids);
        callback(null, {
          items: items.map((i) => ({
            usuarioId: i.usuarioId,
            nombre: i.nombre,
            apellido: i.apellido,
            correoInstitucional: i.correoInstitucional,
          })),
        });
      } catch (err) {
        logger.error({ 'error.message': (err as Error)?.message, correlation_id: correlationIdDe(call) }, 'Error en GetUsuariosBasico');
        callback(null, { items: [] });
      }
    },

    // ---------- Notificaciones por correo ----------

    notificarNuevaClase: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const r = call.request;
        const usuarioIds = (r.usuarioIds ?? []).map((id: string | number) => Number(id));
        const resultado = await notificacionService.notificarNuevaClase(usuarioIds, Number(r.cursoId), {
          tituloClase: r.tituloClase,
          unidad: r.unidad,
          codigoCurso: r.codigoCurso,
          nombreCurso: r.nombreCurso,
          urlClase: r.urlClase,
        });
        callback(null, resultado);
      } catch (err) {
        logger.error({ 'error.message': (err as Error)?.message, correlation_id: correlationIdDe(call) }, 'Error en NotificarNuevaClase');
        callback(null, { enviados: 0, omitidos: 0 });
      }
    },

    enviarAvisoSistema: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const resultado = await notificacionService.enviarAvisoSistema(call.request.asunto, call.request.mensaje);
        callback(null, resultado);
      } catch (err) {
        logger.error({ 'error.message': (err as Error)?.message, correlation_id: correlationIdDe(call) }, 'Error en EnviarAvisoSistema');
        callback(null, { enviados: 0 });
      }
    },

    getPreferenciasNotificacion: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        const usuarioId = Number(call.request.usuarioId);
        const cursoIds = (call.request.cursoIds ?? []).map((id: string | number) => Number(id));

        const [avisosSistema, mapaSuscripciones] = await Promise.all([
          preferenciaRepository.getRecibirAvisosSistema(usuarioId),
          preferenciaRepository.listSuscripciones(usuarioId, cursoIds),
        ]);

        callback(null, {
          avisosSistema,
          suscripciones: Array.from(mapaSuscripciones.entries()).map(([cursoId, activo]) => ({
            cursoId,
            activo,
          })),
        });
      } catch (err) {
        logger.error({ 'error.message': (err as Error)?.message, correlation_id: correlationIdDe(call) }, 'Error en GetPreferenciasNotificacion');
        callback(null, { avisosSistema: true, suscripciones: [] });
      }
    },

    setSuscripcionCurso: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        await preferenciaRepository.setSuscripcionCurso(
          Number(call.request.usuarioId),
          Number(call.request.cursoId),
          Boolean(call.request.activo)
        );
        callback(null, { success: true, message: 'Preferencia actualizada.' });
      } catch (err: any) {
        callback(null, { success: false, message: err.message ?? 'No fue posible actualizar la preferencia.' });
      }
    },

    setAvisosSistema: async (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
      try {
        await preferenciaRepository.setRecibirAvisosSistema(
          Number(call.request.usuarioId),
          Boolean(call.request.activo)
        );
        callback(null, { success: true, message: 'Preferencia actualizada.' });
      } catch (err: any) {
        callback(null, { success: false, message: err.message ?? 'No fue posible actualizar la preferencia.' });
      }
    },
  });

  return server;
}
