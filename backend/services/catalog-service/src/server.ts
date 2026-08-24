import * as grpc from '@grpc/grpc-js';
import { env } from './config/env';
import { initMysqlPool } from './db/mysqlConnection';
import { MysqlClaseRepository } from './repositories/claseRepository';
import { MysqlInscripcionRepository } from './repositories/inscripcionRepository';
import { MysqlDocenteRepository } from './repositories/docenteRepository';
import { MysqlAdminCatalogRepository } from './repositories/adminCatalogRepository';
import { MysqlCapituloRepository } from './repositories/capituloRepository';
import { MysqlMaterialAdjuntoRepository } from './repositories/materialAdjuntoRepository';
import { GrpcNotificacionClient } from './clients/notificacionClient';
import { CatalogService } from './services/catalogService';
import { DocenteService } from './services/docenteService';
import { AdminCatalogService } from './services/adminCatalogService';
import { CapituloService } from './services/capituloService';
import { MaterialAdjuntoService } from './services/materialAdjuntoService';
import { buildCatalogServer } from './grpc/catalogServer';

async function bootstrap() {
  initMysqlPool();

  // Composicion de dependencias (inyeccion manual, sin framework)
  const claseRepository = new MysqlClaseRepository();
  const inscripcionRepository = new MysqlInscripcionRepository();
  const docenteRepository = new MysqlDocenteRepository();
  const adminCatalogRepository = new MysqlAdminCatalogRepository();
  const capituloRepository = new MysqlCapituloRepository();
  const materialAdjuntoRepository = new MysqlMaterialAdjuntoRepository();
  const notificacionClient = new GrpcNotificacionClient();

  const catalogService = new CatalogService(claseRepository, inscripcionRepository);
  const docenteService = new DocenteService(docenteRepository, inscripcionRepository, notificacionClient);
  const adminCatalogService = new AdminCatalogService(adminCatalogRepository);
  const capituloService = new CapituloService(capituloRepository, docenteRepository);
  const materialAdjuntoService = new MaterialAdjuntoService(materialAdjuntoRepository, docenteRepository);

  const server = buildCatalogServer(
    catalogService,
    docenteService,
    adminCatalogService,
    capituloService,
    materialAdjuntoService
  );
  const address = `0.0.0.0:${env.grpcPort}`;

  server.bindAsync(address, grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      console.error('[catalog-service] Error al iniciar el servidor gRPC:', err);
      process.exit(1);
    }
    console.log(`[catalog-service] Servidor gRPC escuchando en ${address} (puerto ${port})`);
  });
}

bootstrap().catch((err) => {
  console.error('[catalog-service] Error fatal en el arranque:', err);
  process.exit(1);
});
