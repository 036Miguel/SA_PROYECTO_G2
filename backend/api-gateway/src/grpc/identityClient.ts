import path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { env } from '../config/env';

const PROTO_PATH = path.resolve(__dirname, '../../../proto/identity.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: false,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const identityProto = grpc.loadPackageDefinition(packageDefinition) as any;

export const identityClient = new identityProto.identity.IdentityService(
  env.identityServiceUrl,
  grpc.credentials.createInsecure()
);

/** Helper para promisificar las llamadas unary de gRPC */
export function callGrpc<TRequest, TResponse>(
  method: (request: TRequest, callback: grpc.requestCallback<TResponse>) => void,
  request: TRequest
): Promise<TResponse> {
  return new Promise((resolve, reject) => {
    method(request, (err, response) => {
      if (err) return reject(err);
      resolve(response as TResponse);
    });
  });
}
