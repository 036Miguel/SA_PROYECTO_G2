import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { env } from './config/env';
import { authRouter } from './routes/authRoutes';
import { playbackRouter } from './routes/playbackRoutes';
import { analyticsRouter } from './routes/analyticsRoutes';
import { catalogRouter } from './routes/catalogRoutes';
import { catalogStaffRouter } from './routes/catalogStaffRoutes';
import { catalogAdminRouter } from './routes/catalogAdminRoutes';
import { adminRouter } from './routes/adminRoutes';
import { federationRouter } from './routes/federationRoutes';
import { errorHandler } from './middleware/errorHandler';

const app = express();

app.use(
  cors({
    origin: env.corsOrigin,
    credentials: true,
  })
);
// El limite por defecto de Express (100kb) se queda corto para el CSV
// de carga masiva de clases (hasta 500 filas de texto).
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'api-gateway' });
});

// Unico punto de entrada hacia el microservicio de identidad
app.use('/api/auth', authRouter);

// Unico punto de entrada hacia el microservicio de reproduccion (Go)
app.use('/api/playback', playbackRouter);

// Unico punto de entrada hacia el microservicio de analitica (Python)
app.use('/api/analytics', analyticsRouter);

// Unico punto de entrada hacia el microservicio de catalogo (TypeScript)
app.use('/api/catalog', catalogRouter);

// Rutas exclusivas de Catedratico/Auxiliar (autorizacion de grano fino
// por seccion la resuelve catalog-service, no solo el rol)
app.use('/api/catalog-staff', catalogStaffRouter);

// Rutas exclusivas de Admin: catalogo academico y usuarios
app.use('/api/catalog-admin', catalogAdminRouter);
app.use('/api/admin', adminRouter);

// Federacion (solo lectura, llave compartida): catalogo expuesto al grupo aliado
app.use('/api/federation/v1', federationRouter);

app.use(errorHandler);

app.listen(env.port, () => {
  console.log(`[api-gateway] Escuchando en http://0.0.0.0:${env.port}`);
});
