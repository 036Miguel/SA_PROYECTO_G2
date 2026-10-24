import path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { env } from '../config/env';

const PROTO_PATH = path.resolve(__dirname, '../../../proto/academix.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: false,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const academixProto = grpc.loadPackageDefinition(packageDefinition) as any;

// academix-service (Go): unico punto de salida hacia Academix (Fase 3)
export const academixClient = new academixProto.academix.IntegracionAcademixService(
  env.academixServiceUrl,
  grpc.credentials.createInsecure()
);
