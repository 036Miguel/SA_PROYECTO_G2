import path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { env } from '../config/env';

const PROTO_PATH = path.resolve(__dirname, '../../../proto/analytics.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
keepCase: false,
longs: String,
enums: String,
defaults: true,
oneofs: true,
});

const analyticsProto = grpc.loadPackageDefinition(packageDefinition) as any;

export const analyticsClient = new analyticsProto.analytics.AnalyticsService(
env.analyticsServiceUrl,
grpc.credentials.createInsecure()
);
