import crypto from 'crypto';

/**
 * El refresh token es un valor OPACO (no un JWT): un secreto aleatorio
 * de alta entropia que el cliente guarda en una cookie HttpOnly+Secure.
 * Nunca se guarda en texto plano en la BD, solo su hash (defensa si la
 * BD llegara a filtrarse).
 */
export class RefreshTokenUtil {
generate(): string {
    return crypto.randomBytes(64).toString('hex');
}

hash(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
}
}
