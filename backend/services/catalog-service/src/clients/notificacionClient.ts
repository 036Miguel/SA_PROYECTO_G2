import { identityClient, callGrpc } from '../grpc/identityClient';

export interface NotificarNuevaClaseInput {
usuarioIds: number[];
cursoId: number;
tituloClase: string;
unidad: string;
codigoCurso: string;
nombreCurso: string;
urlClase: string;
}

export interface INotificacionClient {
notificarNuevaClase(input: NotificarNuevaClaseInput): Promise<void>;
}

export class GrpcNotificacionClient implements INotificacionClient {
async notificarNuevaClase(input: NotificarNuevaClaseInput): Promise<void> {
    await callGrpc<any, any>(identityClient.notificarNuevaClase.bind(identityClient), {
    usuarioIds: input.usuarioIds,
    cursoId: input.cursoId,
    tituloClase: input.tituloClase,
    unidad: input.unidad,
    codigoCurso: input.codigoCurso,
    nombreCurso: input.nombreCurso,
    urlClase: input.urlClase,
    });
}
}
