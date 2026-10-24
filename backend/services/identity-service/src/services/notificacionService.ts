import { logger } from '../logging/logger';
import { Mailer } from '../utils/mailer';
import { IPlantillaRepository } from '../repositories/plantillaRepository';
import { INotificacionRepository } from '../repositories/notificacionRepository';
import { IPreferenciaRepository } from '../repositories/preferenciaRepository';
import { IUsuarioRepository } from '../repositories/usuarioRepository';

function renderizar(template: string, variables: Record<string, string>): string {
return Object.entries(variables).reduce(
    (texto, [clave, valor]) => texto.split(`{{${clave}}}`).join(valor),
    template
);
}

export class NotificacionService {
constructor(
    private readonly mailer: Mailer,
    private readonly plantillaRepository: IPlantillaRepository,
    private readonly notificacionRepository: INotificacionRepository,
    private readonly preferenciaRepository: IPreferenciaRepository,
    private readonly usuarioRepository: IUsuarioRepository
) {}

/** Envia UNA plantilla renderizada a UN destinatario y deja el registro en `notificacion`. */
private async enviarYRegistrar(
    usuarioId: number,
    correo: string,
    tipo: string,
    variables: Record<string, string>
): Promise<void> {
    const plantilla = await this.plantillaRepository.getPorTipo(tipo);
    if (!plantilla) {
    logger.error({ 'email.template': tipo }, 'No existe plantilla de correo; no se envio nada');
    return;
    }

    const asunto = renderizar(plantilla.asuntoTemplate, variables);
    const cuerpo = renderizar(plantilla.cuerpoTemplate, variables);

    const notificacionId = await this.notificacionRepository.registrar({
    usuarioId,
    plantillaId: plantilla.plantillaId,
    tipo,
    asunto,
    cuerpo,
    });

    const resultado = await this.mailer.enviar(correo, asunto, cuerpo);
    if (resultado.simulado) {
    await this.notificacionRepository.marcarSimulada(notificacionId);
    } else if (resultado.enviado) {
    await this.notificacionRepository.marcarEnviada(notificacionId);
    } else {
    await this.notificacionRepository.marcarFallida(notificacionId);
    }
}

/**
 * Confirmacion de registro — SIEMPRE se envia (no hay opt-out; es un
 * correo transaccional de creacion de cuenta, no una notificacion
 * recurrente). Se llama justo despues de que sp_registrar_usuario
 * confirma exito, y nunca debe tumbar el registro si falla: los
 * errores quedan solo registrados en consola/tabla.
 */
async enviarConfirmacionRegistro(usuarioId: number, correo: string, nombre: string): Promise<void> {
    try {
    await this.enviarYRegistrar(usuarioId, correo, 'CONFIRMACION_REGISTRO', { nombre, correo });
    } catch (err) {
    logger.error({ 'error.message': (err as Error)?.message, 'user.id': usuarioId }, 'Error enviando confirmacion de registro');
    }
}

/**
 * Nueva clase publicada — se llama desde catalog-service (cross-
 * service) cuando un Catedratico crea una clase. Filtra por
 * `suscripcion` (curso_id_ref): quien desactivo notificaciones para
 * ESE curso especifico no recibe nada, aunque este inscrito.
 */
async notificarNuevaClase(
    usuarioIds: number[],
    cursoId: number,
    variables: { tituloClase: string; unidad: string; codigoCurso: string; nombreCurso: string; urlClase: string }
): Promise<{ enviados: number; omitidos: number }> {
    let enviados = 0;
    let omitidos = 0;

    for (const usuarioId of usuarioIds) {
    const suscrito = await this.preferenciaRepository.estaSuscritoACurso(usuarioId, cursoId);
    if (!suscrito) {
        omitidos++;
        continue;
    }

    const usuario = await this.usuarioRepository.findById(usuarioId);
    if (!usuario) {
        omitidos++;
        continue;
    }

    try {
        await this.enviarYRegistrar(usuarioId, usuario.correo_institucional, 'NUEVA_CLASE', {
        nombre: usuario.nombre,
        ...variables,
        });
        enviados++;
    } catch (err) {
        logger.error({ 'error.message': (err as Error)?.message, 'user.id': usuarioId }, 'Error notificando nueva clase');
        omitidos++;
    }
    }

    return { enviados, omitidos };
}

/** Aviso del sistema — broadcast a todos los usuarios ACTIVOS que no lo desactivaron. */
async enviarAvisoSistema(asunto: string, mensaje: string): Promise<{ enviados: number }> {
    const destinatarios = await this.preferenciaRepository.listCorreosParaAvisoSistema();
    let enviados = 0;

    for (const dest of destinatarios) {
    try {
        await this.enviarYRegistrar(dest.usuarioId, dest.correo, 'AVISO_SISTEMA', {
        nombre: dest.nombre,
        asunto,
        mensaje,
        });
        enviados++;
    } catch (err) {
        logger.error({ 'error.message': (err as Error)?.message, 'user.id': dest.usuarioId }, 'Error enviando aviso del sistema');
    }
    }

    return { enviados };
}
}
