import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env';

export interface GoogleProfile {
email: string;
emailVerified: boolean;
nombre: string;
apellido: string;
sub: string; // identificador unico e inmutable de la cuenta de Google
}

/**
 * Verifica la FIRMA CRIPTOGRAFICA del ID token que entrega Google
 * Identity Services en el navegador (contra las claves publicas de
 * Google, que la libreria descarga y cachea automaticamente) y que
 * el "audience" (aud) del token coincida con NUESTRO client id — evita
 * que alguien reutilice un token emitido para otra aplicacion.
 */
export class GoogleTokenVerifier {
private readonly client = new OAuth2Client(env.google.clientId);

async verify(idToken: string): Promise<GoogleProfile> {
    const ticket = await this.client.verifyIdToken({
    idToken,
    audience: env.google.clientId,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
    throw new Error('El token de Google no contiene un correo valido.');
    }

    return {
    email: payload.email,
    emailVerified: payload.email_verified ?? false,
    nombre: payload.given_name ?? payload.name ?? 'Sin nombre',
    apellido: payload.family_name ?? '',
    sub: payload.sub,
    };
}
}
