import { DomainValidator } from '../utils/domainValidator';
import { PasswordService } from '../utils/passwordService';
import { GoogleTokenVerifier } from '../utils/googleTokenVerifier';
import { IUsuarioRepository } from '../repositories/usuarioRepository';
import { SessionService, SessionMeta } from './sessionService';
import { NotificacionService } from './notificacionService';

export interface RegisterInput {
  correo: string;
  nombre: string;
  apellido: string;
  password: string;
}

export interface RegisterResult {
  success: boolean;
  message: string;
  usuarioId?: number;
}

export interface LoginInput {
  correo: string;
  password: string;
  meta?: SessionMeta;
}

export interface LoginResult {
  success: boolean;
  message: string;
  accessToken?: string;
  refreshToken?: string;
  usuarioId?: number;
  roles?: string[];
}

/**
 * Orquesta el flujo de registro/login. Depende de abstracciones
 * (DomainValidator, PasswordService, IUsuarioRepository, SessionService),
 * nunca de detalles de infraestructura (DIP de SOLID).
 */
export class AuthService {
  constructor(
    private readonly domainValidator: DomainValidator,
    private readonly passwordService: PasswordService,
    private readonly usuarioRepository: IUsuarioRepository,
    private readonly sessionService: SessionService,
    private readonly googleTokenVerifier: GoogleTokenVerifier,
    private readonly notificacionService: NotificacionService
  ) {}

  async register(input: RegisterInput): Promise<RegisterResult> {
    // 1. Restriccion de dominio institucional (obligatoria)
    if (!this.domainValidator.isInstitutionalEmail(input.correo)) {
      return {
        success: false,
        message:
          'Registro rechazado: el correo debe pertenecer al dominio institucional ' +
          '(@ingenieria.usac.edu.gt / @ing.usac.edu.gt). No se permiten correos personales.',
      };
    }

    // 2. Evitar duplicados
    const existente = await this.usuarioRepository.findByEmail(input.correo);
    if (existente) {
      return {
        success: false,
        message: 'Ya existe una cuenta registrada con ese correo institucional.',
      };
    }

    // 3. Hash de contrasena y persistencia via SP transaccional
    const hashPassword = await this.passwordService.hash(input.password);
    const usuarioId = await this.usuarioRepository.createUsuario({
      correo: input.correo,
      nombre: input.nombre,
      apellido: input.apellido,
      hashPassword,
    });

    // Fire-and-forget: si el correo falla, el registro ya quedo
    // exitoso de todas formas — no tiene sentido devolver un error de
    // registro por un problema de SMTP.
    void this.notificacionService.enviarConfirmacionRegistro(usuarioId, input.correo, input.nombre);

    return {
      success: true,
      message: 'Usuario registrado exitosamente.',
      usuarioId,
    };
  }

  async login(input: LoginInput): Promise<LoginResult> {
    if (!this.domainValidator.isInstitutionalEmail(input.correo)) {
      return {
        success: false,
        message: 'Acceso denegado: el correo no pertenece al dominio institucional.',
      };
    }

    const usuario = await this.usuarioRepository.findByEmail(input.correo);
    if (!usuario) {
      return { success: false, message: 'Credenciales invalidas.' };
    }

    if (usuario.estado_cuenta !== 'ACTIVO') {
      return { success: false, message: 'La cuenta se encuentra inactiva o suspendida.' };
    }

    if (!usuario.hash_password) {
      return {
        success: false,
        message: 'Esta cuenta fue creada con Google. Usa "Cuenta Google Institucional" para ingresar.',
      };
    }

    const passwordValida = await this.passwordService.compare(
      input.password,
      usuario.hash_password
    );
    if (!passwordValida) {
      return { success: false, message: 'Credenciales invalidas.' };
    }

    const roles = await this.usuarioRepository.getRoles(usuario.usuario_id);

    const { accessToken, refreshToken } = await this.sessionService.issueTokens(
      {
        usuarioId: usuario.usuario_id,
        correoInstitucional: usuario.correo_institucional,
        roles,
      },
      input.meta
    );

    return {
      success: true,
      message: 'Inicio de sesion exitoso.',
      accessToken,
      refreshToken,
      usuarioId: usuario.usuario_id,
      roles,
    };
  }

  /**
   * Login/registro automatico via OAuth 2.0 (Google). El idToken ya viene
   * firmado por Google desde el frontend (Google Identity Services);
   * aqui se verifica esa firma, se revalida el dominio institucional
   * SERVER-SIDE (nunca confiar solo en la restriccion visual del boton
   * de Google) y se crea la cuenta si es la primera vez.
   */
  async loginWithGoogle(idToken: string, meta?: SessionMeta): Promise<LoginResult> {
    const perfil = await this.googleTokenVerifier.verify(idToken);

    if (!perfil.emailVerified) {
      return { success: false, message: 'El correo de Google no esta verificado.' };
    }

    if (!this.domainValidator.isInstitutionalEmail(perfil.email)) {
      return {
        success: false,
        message:
          'Acceso denegado: tu cuenta de Google debe pertenecer al dominio institucional ' +
          '(@ingenieria.usac.edu.gt / @ing.usac.edu.gt).',
      };
    }

    let usuario = await this.usuarioRepository.findByEmail(perfil.email);
    let usuarioId: number;

    if (!usuario) {
      // Primera vez que este correo institucional inicia sesion: alta automatica.
      usuarioId = await this.usuarioRepository.createUsuarioOAuth({
        correo: perfil.email,
        nombre: perfil.nombre,
        apellido: perfil.apellido,
        proveedor: 'GOOGLE',
        oauthSub: perfil.sub,
      });
      void this.notificacionService.enviarConfirmacionRegistro(usuarioId, perfil.email, perfil.nombre);
    } else {
      if (usuario.estado_cuenta !== 'ACTIVO') {
        return { success: false, message: 'La cuenta se encuentra inactiva o suspendida.' };
      }
      usuarioId = usuario.usuario_id;
      // Si la cuenta ya existia por registro tradicional, vincula la
      // identidad de Google en vez de crear un duplicado.
      await this.usuarioRepository.linkOAuthIfMissing(usuarioId, 'GOOGLE', perfil.sub);
    }

    const roles = await this.usuarioRepository.getRoles(usuarioId);

    const { accessToken, refreshToken } = await this.sessionService.issueTokens(
      { usuarioId, correoInstitucional: perfil.email, roles },
      meta
    );

    return {
      success: true,
      message: 'Inicio de sesion con Google exitoso.',
      accessToken,
      refreshToken,
      usuarioId,
      roles,
    };
  }
}
