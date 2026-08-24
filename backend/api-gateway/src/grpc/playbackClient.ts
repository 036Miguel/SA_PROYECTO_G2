import path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { env } from '../config/env';

const PROTO_PATH = path.resolve(__dirname, '../../../proto/playback.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
    keepCase: false,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
});

const playbackProto = grpc.loadPackageDefinition(packageDefinition) as any;

export const playbackClient = new playbackProto.playback.PlaybackService(
    env.playbackServiceUrl,
    grpc.credentials.createInsecure()
);
