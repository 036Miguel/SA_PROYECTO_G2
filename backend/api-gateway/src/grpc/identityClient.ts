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

/**
 * Helper para promisificar las llamadas unary de gRPC.
 * `metadata` es opcional (D12): sin ella se invoca (request, callback) como
 * siempre; con ella (request, metadata, callback) para propagar, por ejemplo,
 * x-correlation-id sin tocar los .proto.
 */
export function callGrpc<TRequest, TResponse>(
  method: (request: TRequest, ...args: any[]) => void,
  request: TRequest,
  metadata?: grpc.Metadata
): Promise<TResponse> {
  return new Promise((resolve, reject) => {
    const callback: grpc.requestCallback<TResponse> = (err, response) => {
      if (err) return reject(err);
      resolve(response as TResponse);
    };
    if (metadata) {
      method(request, metadata, callback);
    } else {
      method(request, callback);
    }
  });
}
