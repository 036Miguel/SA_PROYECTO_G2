import dotenv from 'dotenv';

dotenv.config();

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Falta la variable de entorno obligatoria: ${name}`);
  }
  return value;
}

export const env = {
  grpcPort: process.env.GRPC_PORT ?? '50054',

  identityServiceUrl: process.env.IDENTITY_SERVICE_URL ?? 'identity-service:50051',
  frontendBaseUrl: process.env.FRONTEND_BASE_URL ?? 'http://localhost:5173',

  db: {
    host: required('DB_HOST'),
    port: Number(process.env.DB_PORT ?? 3306),
    database: required('DB_NAME'),
    user: required('DB_USER'),
    password: required('DB_PASSWORD'),
  },
};
