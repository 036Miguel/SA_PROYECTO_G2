import path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { env } from '../config/env';

const PROTO_PATH = path.resolve(__dirname, '../../../proto/catalog.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
keepCase: false,
longs: String,
enums: String,
defaults: true,
oneofs: true,
});

const catalogProto = grpc.loadPackageDefinition(packageDefinition) as any;

export const catalogClient = new catalogProto.catalog.CatalogService(
env.catalogServiceUrl,
grpc.credentials.createInsecure()
);
