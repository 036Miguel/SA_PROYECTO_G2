import { JwtService } from '../utils/jwtService';
import { RefreshTokenUtil } from '../utils/refreshTokenUtil';
import { ISessionRepository } from '../repositories/sessionRepository';

export interface IssuedTokens {
accessToken: string;
refreshToken: string;
}

export interface SessionMeta {
userAgent?: string;
ipOrigen?: string;
}

/**
 * Responsable UNICAMENTE de la gestion de sesiones (SRP): emitir el par
 * access token (JWT, corta duracion) + refresh token (opaco, larga
 * duracion, rotable y revocable). AuthService delega aqui despues de
 * validar credenciales; no repite esta logica.
 */
export class SessionService {
private readonly refreshTokenTtlMs = 7 * 24 * 60 * 60 * 1000; // 7 dias

constructor(
    private readonly jwtService: JwtService,
    private readonly refreshTokenUtil: RefreshTokenUtil,
    private readonly sessionRepository: ISessionRepository
) {}

async issueTokens(
    usuario: { usuarioId: number; correoInstitucional: string; roles: string[] },
    meta: SessionMeta = {}
): Promise<IssuedTokens> {
    const accessToken = this.jwtService.sign({
    usuarioId: usuario.usuarioId,
    correoInstitucional: usuario.correoInstitucional,
    roles: usuario.roles,
    });

    const refreshToken = this.refreshTokenUtil.generate();
    const refreshTokenHash = this.refreshTokenUtil.hash(refreshToken);

    await this.sessionRepository.create({
    usuarioId: usuario.usuarioId,
    refreshTokenHash,
    fechaExpiracion: new Date(Date.now() + this.refreshTokenTtlMs),
    userAgent: meta.userAgent,
    ipOrigen: meta.ipOrigen,
    });

    return { accessToken, refreshToken };
}

/**
 * Rota el refresh token: revoca el actual y emite uno nuevo, junto con
 * un nuevo access token. Rotar en cada uso limita el impacto si un
 * refresh token llegara a ser robado (solo sirve una vez).
 */
async refresh(
    presentedRefreshToken: string,
    getUsuarioData: (usuarioId: number) => Promise<{
    correoInstitucional: string;
    roles: string[];
    }>
): Promise<IssuedTokens> {
    const presentedHash = this.refreshTokenUtil.hash(presentedRefreshToken);
    const sesion = await this.sessionRepository.findActiveByHash(presentedHash);

    if (!sesion) {
    throw new Error('Refresh token invalido, expirado o ya revocado. Inicia sesion de nuevo.');
    }

    await this.sessionRepository.revokeByHash(presentedHash);

    const datosUsuario = await getUsuarioData(sesion.usuario_id);

    return this.issueTokens({
    usuarioId: sesion.usuario_id,
    correoInstitucional: datosUsuario.correoInstitucional,
    roles: datosUsuario.roles,
    });
}

/** Revoca la sesion; devuelve el usuario dueno si la sesion estaba activa (para auditoria). */
async revoke(presentedRefreshToken: string): Promise<number | undefined> {
    const hash = this.refreshTokenUtil.hash(presentedRefreshToken);
    const sesion = await this.sessionRepository.findActiveByHash(hash);
    await this.sessionRepository.revokeByHash(hash);
    return sesion?.usuario_id;
}
}
