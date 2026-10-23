import { initMysqlPool, getPool } from '../db/mysqlConnection';
import { MysqlSessionRepository } from '../repositories/sessionRepository';
import { SessionMaintenanceService } from '../services/sessionMaintenanceService';

/**
 * Entrypoint del Cronjob de Purga y Seguridad (k8s/11-cronjobs.yaml).
 * Corre una vez, purga sesiones vencidas/revocadas y termina el proceso
 * (a diferencia de server.ts, que queda escuchando gRPC indefinidamente).
 */
async function main() {
  initMysqlPool();
  const sessionRepository = new MysqlSessionRepository();
  const service = new SessionMaintenanceService(sessionRepository);

  await service.purgarSesionesVencidas();

  await getPool().end();
}

main().catch((err) => {
  console.error('[identity-service] Error en el cronjob de purga de sesiones:', err);
  process.exit(1);
});
