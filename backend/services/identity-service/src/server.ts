import * as grpc from '@grpc/grpc-js';
import { env } from './config/env';
import { initMysqlPool } from './db/mysqlConnection';
import { DomainValidator } from './utils/domainValidator';
import { PasswordService } from './utils/passwordService';
import { JwtService } from './utils/jwtService';
import { RefreshTokenUtil } from './utils/refreshTokenUtil';
import { GoogleTokenVerifier } from './utils/googleTokenVerifier';
import { Mailer } from './utils/mailer';
import { MysqlUsuarioRepository } from './repositories/usuarioRepository';
import { MysqlSessionRepository } from './repositories/sessionRepository';
import { MysqlAdminUsuarioRepository } from './repositories/adminUsuarioRepository';
import { MysqlPerfilRepository } from './repositories/perfilRepository';
import { MysqlUsuarioResolverRepository } from './repositories/usuarioResolverRepository';
import { MysqlPlantillaRepository } from './repositories/plantillaRepository';
import { MysqlNotificacionRepository } from './repositories/notificacionRepository';
import { MysqlPreferenciaRepository } from './repositories/preferenciaRepository';
import { AuthService } from './services/authService';
import { SessionService } from './services/sessionService';
import { AdminUsuarioService } from './services/adminUsuarioService';
import { PerfilService } from './services/perfilService';
import { NotificacionService } from './services/notificacionService';
import { buildIdentityServer } from './grpc/identityServer';
import { logger } from './logging/logger';

async function bootstrap() {
  initMysqlPool();

  const domainValidator = new DomainValidator();
  const passwordService = new PasswordService();
  const jwtService = new JwtService();
  const refreshTokenUtil = new RefreshTokenUtil();
  const googleTokenVerifier = new GoogleTokenVerifier();
  const mailer = new Mailer();

  const usuarioRepository = new MysqlUsuarioRepository();
  const sessionRepository = new MysqlSessionRepository();
  const adminUsuarioRepository = new MysqlAdminUsuarioRepository();
  const perfilRepository = new MysqlPerfilRepository();
  const usuarioResolverRepository = new MysqlUsuarioResolverRepository();
  const plantillaRepository = new MysqlPlantillaRepository();
  const notificacionRepository = new MysqlNotificacionRepository();
  const preferenciaRepository = new MysqlPreferenciaRepository();

  const sessionService = new SessionService(jwtService, refreshTokenUtil, sessionRepository);
  const adminUsuarioService = new AdminUsuarioService(adminUsuarioRepository);
  const perfilService = new PerfilService(perfilRepository, usuarioRepository, passwordService);
  const notificacionService = new NotificacionService(
    mailer,
    plantillaRepository,
    notificacionRepository,
    preferenciaRepository,
    usuarioRepository
  );
  const authService = new AuthService(
    domainValidator,
    passwordService,
    usuarioRepository,
    sessionService,
    googleTokenVerifier,
    notificacionService,
    logger
  );

  const server = buildIdentityServer(
    authService,
    jwtService,
    sessionService,
    usuarioRepository,
    adminUsuarioService,
    perfilService,
    usuarioResolverRepository,
    notificacionService,
    preferenciaRepository
  );
  const address = `0.0.0.0:${env.grpcPort}`;

  server.bindAsync(address, grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      logger.fatal({ 'error.message': err.message }, 'Error al iniciar el servidor gRPC');
      process.exit(1);
    }
    logger.info({ 'server.address': address, 'server.port': port }, 'Servidor gRPC escuchando');
  });
}

bootstrap().catch((err) => {
  logger.fatal({ 'error.message': err?.message }, 'Error fatal en el arranque');
  process.exit(1);
});
