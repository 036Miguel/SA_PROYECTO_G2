import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../logging/logger';

export interface ResultadoEnvio {
enviado: boolean;
simulado: boolean;
error?: string;
}

/**
 * Envoltorio delgado sobre nodemailer. Si no hay SMTP_HOST configurado
 * (.env vacio), entra en "modo simulado": nunca abre una conexion SMTP
 * real, solo imprime el correo en consola. Esto permite desarrollar y
 * probar todo el flujo (plantillas, registro en `notificacion`,
 * disparo desde cada evento) sin depender de credenciales de correo.
 */
export class Mailer {
private transporter: Transporter | null = null;

constructor() {
    if (!env.smtp.habilitado) {
    logger.warn('SMTP_HOST no configurado: los correos se registran pero NO se envian de verdad (modo simulado)');
    return;
    }

    this.transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.password } : undefined,
    });
}

async enviar(destinatario: string, asunto: string, cuerpoHtml: string): Promise<ResultadoEnvio> {
    if (!this.transporter) {
    logger.info({ 'email.subject': asunto }, 'Correo NO enviado (modo simulado)');
    return { enviado: false, simulado: true };
    }

    try {
    await this.transporter.sendMail({
        from: env.smtp.from,
        to: destinatario,
        subject: asunto,
        html: cuerpoHtml,
    });
    return { enviado: true, simulado: false };
    } catch (err: any) {
    logger.error({ 'error.message': err.message }, 'Error enviando correo');
    return { enviado: false, simulado: false, error: err.message };
    }
}
}
