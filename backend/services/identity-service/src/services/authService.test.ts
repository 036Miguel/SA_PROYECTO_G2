import { describe, it, expect, beforeEach } from 'vitest';
import { AuthService } from './authService';
import { DomainValidator } from '../utils/domainValidator';
import { PasswordService } from '../utils/passwordService';
import { GoogleTokenVerifier, GoogleProfile } from '../utils/googleTokenVerifier';
import { SessionService, IssuedTokens } from './sessionService';
import { NotificacionService } from './notificacionService';
import { IUsuarioRepository, UsuarioRow } from '../repositories/usuarioRepository';
import { Writable } from 'stream';
import { createLogger } from '../logging/logger';

const DOMINIOS = ['ingenieria.usac.edu.gt', 'ing.usac.edu.gt'];

/**
 * DomainValidator y PasswordService son clases livianas y deterministas
 * (sin red ni BD) — se usan REALES para probar el flujo end-to-end de
 * negocio con la maxima fidelidad. GoogleTokenVerifier, SessionService y
 * NotificacionService dependen de red/BD real, asi que se reemplazan por
 * dobles minimos (mismo shape publico, via cast) para aislar AuthService.
 */
function crearGoogleVerifierFake(perfil: GoogleProfile | Error): GoogleTokenVerifier {
  return {
    verify: async () => {
      if (perfil instanceof Error) throw perfil;
      return perfil;
    },
  } as unknown as GoogleTokenVerifier;
}

function crearSessionServiceFake(tokens: IssuedTokens = { accessToken: 'access.jwt', refreshToken: 'refresh-opaco' }) {
  const llamadas: unknown[] = [];
  const fake = {
    issueTokens: async (usuario: unknown) => {
      llamadas.push(usuario);
      return tokens;
    },
  } as unknown as SessionService;
  return { fake, llamadas };
}

function crearNotificacionServiceFake() {
  const confirmacionesEnviadas: { usuarioId: number; correo: string; nombre: string }[] = [];
  const fake = {
    enviarConfirmacionRegistro: async (usuarioId: number, correo: string, nombre: string) => {
      confirmacionesEnviadas.push({ usuarioId, correo, nombre });
    },
  } as unknown as NotificacionService;
  return { fake, confirmacionesEnviadas };
}

class FakeUsuarioRepository implements IUsuarioRepository {
  private usuarios = new Map<string, UsuarioRow>();
  private rolesPorId = new Map<number, string[]>();
  private nextId = 1;

  seed(usuario: Partial<UsuarioRow> & { correo_institucional: string }, roles: string[] = ['Estudiante']) {
    const row: UsuarioRow = {
      usuario_id: this.nextId++,
      nombre: 'Nombre',
      apellido: 'Apellido',
      hash_password: null as unknown as string,
      estado_cuenta: 'ACTIVO',
      ...usuario,
    } as UsuarioRow;
    this.usuarios.set(row.correo_institucional, row);
    this.rolesPorId.set(row.usuario_id, roles);
    return row;
  }

  async findByEmail(correo: string): Promise<UsuarioRow | null> {
    return this.usuarios.get(correo) ?? null;
  }
  async findById(usuarioId: number): Promise<UsuarioRow | null> {
    return [...this.usuarios.values()].find((u) => u.usuario_id === usuarioId) ?? null;
  }
  async createUsuario(data: { correo: string; nombre: string; apellido: string; hashPassword: string }): Promise<number> {
    const row = this.seed({
      correo_institucional: data.correo,
      nombre: data.nombre,
      apellido: data.apellido,
      hash_password: data.hashPassword,
    });
    return row.usuario_id;
  }
  async createUsuarioOAuth(data: { correo: string; nombre: string; apellido: string }): Promise<number> {
    const row = this.seed({
      correo_institucional: data.correo,
      nombre: data.nombre,
      apellido: data.apellido,
      hash_password: null as unknown as string,
    });
    return row.usuario_id;
  }
  async linkOAuthIfMissing(): Promise<void> {}
  async getRoles(usuarioId: number): Promise<string[]> {
    return this.rolesPorId.get(usuarioId) ?? [];
  }
}

describe('AuthService', () => {
  let usuarioRepository: FakeUsuarioRepository;
  let domainValidator: DomainValidator;
  let passwordService: PasswordService;

  beforeEach(() => {
    usuarioRepository = new FakeUsuarioRepository();
    domainValidator = new DomainValidator(DOMINIOS);
    passwordService = new PasswordService();
  });

  function crearAuthService(googleVerifier: GoogleTokenVerifier, notificacion: NotificacionService, session: SessionService) {
    return new AuthService(domainValidator, passwordService, usuarioRepository, session, googleVerifier, notificacion);
  }

  describe('register', () => {
    it('rechaza correos que no son del dominio institucional', async () => {
      const { fake: session } = crearSessionServiceFake();
      const { fake: notificacion } = crearNotificacionServiceFake();
      const service = crearAuthService(crearGoogleVerifierFake(new Error('no usado')), notificacion, session);

      const result = await service.register({
        correo: 'juan@gmail.com',
        nombre: 'Juan',
        apellido: 'Pérez',
        password: 'clave123',
      });

      expect(result.success).toBe(false);
      expect(result.message).toMatch(/dominio institucional/);
    });

    it('rechaza un correo institucional ya registrado', async () => {
      usuarioRepository.seed({ correo_institucional: 'juan@ingenieria.usac.edu.gt' });
      const { fake: session } = crearSessionServiceFake();
      const { fake: notificacion } = crearNotificacionServiceFake();
      const service = crearAuthService(crearGoogleVerifierFake(new Error('no usado')), notificacion, session);

      const result = await service.register({
        correo: 'juan@ingenieria.usac.edu.gt',
        nombre: 'Juan',
        apellido: 'Pérez',
        password: 'clave123',
      });

      expect(result.success).toBe(false);
      expect(result.message).toMatch(/Ya existe una cuenta/);
    });

    it('registra exitosamente un correo institucional nuevo y guarda el password con hash (no en texto plano)', async () => {
      const { fake: session } = crearSessionServiceFake();
      const { fake: notificacion, confirmacionesEnviadas } = crearNotificacionServiceFake();
      const service = crearAuthService(crearGoogleVerifierFake(new Error('no usado')), notificacion, session);

      const result = await service.register({
        correo: 'juan@ingenieria.usac.edu.gt',
        nombre: 'Juan',
        apellido: 'Pérez',
        password: 'clave123',
      });

      expect(result.success).toBe(true);
      expect(result.usuarioId).toBeDefined();

      const creado = await usuarioRepository.findByEmail('juan@ingenieria.usac.edu.gt');
      expect(creado?.hash_password).not.toBe('clave123');
      expect(await passwordService.compare('clave123', creado!.hash_password)).toBe(true);

      // enviarConfirmacionRegistro es fire-and-forget (void promesa) —
      // dejar un microtask para que la promesa interna resuelva.
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(confirmacionesEnviadas).toHaveLength(1);
    });
  });

  describe('login', () => {
    async function seedUsuarioConPassword(correo: string, password: string, estado = 'ACTIVO', roles = ['Estudiante']) {
      const hash = await passwordService.hash(password);
      return usuarioRepository.seed({ correo_institucional: correo, hash_password: hash, estado_cuenta: estado }, roles);
    }

    it('rechaza correo no institucional antes de tocar el repositorio', async () => {
      const { fake: session } = crearSessionServiceFake();
      const { fake: notificacion } = crearNotificacionServiceFake();
      const service = crearAuthService(crearGoogleVerifierFake(new Error('no usado')), notificacion, session);

      const result = await service.login({ correo: 'juan@gmail.com', password: 'x' });
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/dominio institucional/);
    });

    it('rechaza credenciales de un usuario que no existe', async () => {
      const { fake: session } = crearSessionServiceFake();
      const { fake: notificacion } = crearNotificacionServiceFake();
      const service = crearAuthService(crearGoogleVerifierFake(new Error('no usado')), notificacion, session);

      const result = await service.login({ correo: 'nadie@ingenieria.usac.edu.gt', password: 'x' });
      expect(result.success).toBe(false);
      expect(result.message).toBe('Credenciales invalidas.');
    });

    it('rechaza una cuenta suspendida', async () => {
      await seedUsuarioConPassword('suspendido@ingenieria.usac.edu.gt', 'clave123', 'SUSPENDIDO');
      const { fake: session } = crearSessionServiceFake();
      const { fake: notificacion } = crearNotificacionServiceFake();
      const service = crearAuthService(crearGoogleVerifierFake(new Error('no usado')), notificacion, session);

      const result = await service.login({ correo: 'suspendido@ingenieria.usac.edu.gt', password: 'clave123' });
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/inactiva o suspendida/);
    });

    it('rechaza login con password si la cuenta fue creada solo con Google (sin hash local)', async () => {
      usuarioRepository.seed({ correo_institucional: 'oauth@ingenieria.usac.edu.gt', hash_password: null as unknown as string });
      const { fake: session } = crearSessionServiceFake();
      const { fake: notificacion } = crearNotificacionServiceFake();
      const service = crearAuthService(crearGoogleVerifierFake(new Error('no usado')), notificacion, session);

      const result = await service.login({ correo: 'oauth@ingenieria.usac.edu.gt', password: 'cualquiera' });
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/creada con Google/);
    });

    it('rechaza password incorrecto', async () => {
      await seedUsuarioConPassword('juan@ingenieria.usac.edu.gt', 'claveCorrecta');
      const { fake: session } = crearSessionServiceFake();
      const { fake: notificacion } = crearNotificacionServiceFake();
      const service = crearAuthService(crearGoogleVerifierFake(new Error('no usado')), notificacion, session);

      const result = await service.login({ correo: 'juan@ingenieria.usac.edu.gt', password: 'claveIncorrecta' });
      expect(result.success).toBe(false);
      expect(result.message).toBe('Credenciales invalidas.');
    });

    it('acepta credenciales validas y emite tokens de sesion con los roles del usuario', async () => {
      await seedUsuarioConPassword('juan@ingenieria.usac.edu.gt', 'claveCorrecta', 'ACTIVO', ['Catedratico']);
      const { fake: session, llamadas } = crearSessionServiceFake({ accessToken: 'a', refreshToken: 'r' });
      const { fake: notificacion } = crearNotificacionServiceFake();
      const service = crearAuthService(crearGoogleVerifierFake(new Error('no usado')), notificacion, session);

      const result = await service.login({ correo: 'juan@ingenieria.usac.edu.gt', password: 'claveCorrecta' });

      expect(result.success).toBe(true);
      expect(result.accessToken).toBe('a');
      expect(result.refreshToken).toBe('r');
      expect(result.roles).toEqual(['Catedratico']);
      expect(llamadas).toHaveLength(1);
    });
  });

  describe('loginWithGoogle', () => {
    const perfilValido: GoogleProfile = {
      email: 'juan@ingenieria.usac.edu.gt',
      emailVerified: true,
      nombre: 'Juan',
      apellido: 'Pérez',
      sub: 'google-sub-123',
    };

    it('rechaza si el email de Google no esta verificado', async () => {
      const { fake: session } = crearSessionServiceFake();
      const { fake: notificacion } = crearNotificacionServiceFake();
      const service = crearAuthService(
        crearGoogleVerifierFake({ ...perfilValido, emailVerified: false }),
        notificacion,
        session
      );

      const result = await service.loginWithGoogle('token-falso');
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/no esta verificado/);
    });

    it('revalida el dominio institucional server-side, aunque el token de Google sea valido', async () => {
      const { fake: session } = crearSessionServiceFake();
      const { fake: notificacion } = crearNotificacionServiceFake();
      const service = crearAuthService(
        crearGoogleVerifierFake({ ...perfilValido, email: 'juan@gmail.com' }),
        notificacion,
        session
      );

      const result = await service.loginWithGoogle('token-de-cuenta-personal');
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/dominio institucional/);
    });

    it('da de alta automaticamente a un usuario nuevo (primera vez con Google)', async () => {
      const { fake: session } = crearSessionServiceFake();
      const { fake: notificacion, confirmacionesEnviadas } = crearNotificacionServiceFake();
      const service = crearAuthService(crearGoogleVerifierFake(perfilValido), notificacion, session);

      const result = await service.loginWithGoogle('token-valido');

      expect(result.success).toBe(true);
      expect(result.usuarioId).toBeDefined();
      const creado = await usuarioRepository.findByEmail('juan@ingenieria.usac.edu.gt');
      expect(creado).not.toBeNull();

      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(confirmacionesEnviadas).toHaveLength(1);
    });

    it('rechaza si la cuenta ya existente (vinculada a Google) esta suspendida', async () => {
      usuarioRepository.seed({ correo_institucional: perfilValido.email, estado_cuenta: 'SUSPENDIDO' });
      const { fake: session } = crearSessionServiceFake();
      const { fake: notificacion } = crearNotificacionServiceFake();
      const service = crearAuthService(crearGoogleVerifierFake(perfilValido), notificacion, session);

      const result = await service.loginWithGoogle('token-valido');
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/inactiva o suspendida/);
    });

    it('reutiliza (no duplica) una cuenta existente con el mismo correo institucional', async () => {
      const existente = usuarioRepository.seed({ correo_institucional: perfilValido.email });
      const { fake: session } = crearSessionServiceFake();
      const { fake: notificacion, confirmacionesEnviadas } = crearNotificacionServiceFake();
      const service = crearAuthService(crearGoogleVerifierFake(perfilValido), notificacion, session);

      const result = await service.loginWithGoogle('token-valido');

      expect(result.success).toBe(true);
      expect(result.usuarioId).toBe(existente.usuario_id);
      // No se re-envia confirmacion de registro para una cuenta que ya existia.
      expect(confirmacionesEnviadas).toHaveLength(0);
    });
  });
  describe('eventos de autenticacion (logs)', () => {
    const META = { userAgent: 'vitest-agent', ipOrigen: '10.1.2.3' };

    function capturarLogs() {
      const lineas: Record<string, any>[] = [];
      const destino = new Writable({
        write(chunk, _enc, cb) {
          for (const l of chunk.toString().split('\n').filter(Boolean)) lineas.push(JSON.parse(l));
          cb();
        },
      });
      return { lineas, logger: createLogger({ destination: destino }) };
    }

    function armar(google: GoogleTokenVerifier = crearGoogleVerifierFake(new Error('no usado')), sessionExtra: object = {}) {
      const { lineas, logger } = capturarLogs();
      const { fake } = crearSessionServiceFake();
      Object.assign(fake, sessionExtra);
      const { fake: notificacion } = crearNotificacionServiceFake();
      const service = new AuthService(domainValidator, passwordService, usuarioRepository, fake, google, notificacion, logger);
      return { service, lineas };
    }

    async function seedConPassword(correo: string, password: string, estado = 'ACTIVO') {
      const hash = await passwordService.hash(password);
      return usuarioRepository.seed({ correo_institucional: correo, hash_password: hash, estado_cuenta: estado });
    }

    function soloFallos(lineas: Record<string, any>[]) {
      return lineas.filter((l) => l['event.action'] === 'login_failed');
    }

    it('dominio no institucional -> login_failed domain_rejected con correo normalizado', async () => {
      const { service, lineas } = armar();
      await service.login({ correo: '  Juan@Gmail.com ', password: 'x', meta: META, correlationId: 'c-9' });

      const fallos = soloFallos(lineas);
      expect(fallos).toHaveLength(1);
      expect(fallos[0]).toMatchObject({
        'log.level': 'WARN',
        severity: 'WARNING',
        'event.category': 'authentication',
        'event.action': 'login_failed',
        'event.outcome': 'failure',
        'event.reason': 'domain_rejected',
        'user.email': 'juan@gmail.com',
        'source.ip': '10.1.2.3',
        'user_agent.original': 'vitest-agent',
        correlation_id: 'c-9',
      });
    });

    it('usuario inexistente -> unknown_user sin user.id', async () => {
      const { service, lineas } = armar();
      await service.login({ correo: 'nadie@ingenieria.usac.edu.gt', password: 'x', meta: META });

      const fallos = soloFallos(lineas);
      expect(fallos).toHaveLength(1);
      expect(fallos[0]['event.reason']).toBe('unknown_user');
      expect(fallos[0]['user.email']).toBe('nadie@ingenieria.usac.edu.gt');
      expect(fallos[0]['source.ip']).toBe('10.1.2.3');
      expect(fallos[0]).not.toHaveProperty('user.id');
    });

    it('cuenta suspendida -> account_locked con user.id', async () => {
      const u = await seedConPassword('susp@ingenieria.usac.edu.gt', 'clave123', 'SUSPENDIDO');
      const { service, lineas } = armar();
      await service.login({ correo: 'susp@ingenieria.usac.edu.gt', password: 'clave123', meta: META });

      const fallos = soloFallos(lineas);
      expect(fallos).toHaveLength(1);
      expect(fallos[0]['event.reason']).toBe('account_locked');
      expect(fallos[0]['user.id']).toBe(u.usuario_id);
    });

    it('cuenta solo Google intentando password -> oauth_only_account', async () => {
      usuarioRepository.seed({ correo_institucional: 'oauth@ingenieria.usac.edu.gt', hash_password: null as unknown as string });
      const { service, lineas } = armar();
      await service.login({ correo: 'oauth@ingenieria.usac.edu.gt', password: 'x', meta: META });

      const fallos = soloFallos(lineas);
      expect(fallos).toHaveLength(1);
      expect(fallos[0]['event.reason']).toBe('oauth_only_account');
    });

    it('password incorrecto -> invalid_password con user.id', async () => {
      const u = await seedConPassword('juan@ingenieria.usac.edu.gt', 'claveCorrecta');
      const { service, lineas } = armar();
      await service.login({ correo: 'juan@ingenieria.usac.edu.gt', password: 'claveIncorrecta', meta: META });

      const fallos = soloFallos(lineas);
      expect(fallos).toHaveLength(1);
      expect(fallos[0]['event.reason']).toBe('invalid_password');
      expect(fallos[0]['user.id']).toBe(u.usuario_id);
      expect(fallos[0]['event.outcome']).toBe('failure');
    });

    it('login exitoso -> un login_success INFO y ningun login_failed', async () => {
      const u = await seedConPassword('juan@ingenieria.usac.edu.gt', 'claveCorrecta');
      const { service, lineas } = armar();
      const result = await service.login({
        correo: 'juan@ingenieria.usac.edu.gt',
        password: 'claveCorrecta',
        meta: META,
        correlationId: 'c-1',
      });

      expect(result.success).toBe(true);
      const ok = lineas.filter((l) => l['event.action'] === 'login_success');
      expect(ok).toHaveLength(1);
      expect(ok[0]).toMatchObject({
        'log.level': 'INFO',
        'event.category': 'authentication',
        'event.outcome': 'success',
        'user.id': u.usuario_id,
        'user.email': 'juan@ingenieria.usac.edu.gt',
        'source.ip': '10.1.2.3',
        correlation_id: 'c-1',
      });
      expect(soloFallos(lineas)).toHaveLength(0);
    });

    it('ninguna linea contiene password, hash ni tokens', async () => {
      const u = await seedConPassword('juan@ingenieria.usac.edu.gt', 'claveSuperSecreta');
      const { service, lineas } = armar();
      await service.login({ correo: 'juan@ingenieria.usac.edu.gt', password: 'claveMala', meta: META });
      await service.login({ correo: 'juan@ingenieria.usac.edu.gt', password: 'claveSuperSecreta', meta: META });

      expect(lineas.length).toBeGreaterThan(0);
      const texto = JSON.stringify(lineas);
      for (const secreto of ['claveSuperSecreta', 'claveMala', u.hash_password, 'access.jwt', 'refresh-opaco']) {
        expect(texto).not.toContain(secreto);
      }
    });

    it('un logger que lanza excepciones no altera la respuesta del login', async () => {
      await seedConPassword('juan@ingenieria.usac.edu.gt', 'claveCorrecta');
      const roto = {
        info: () => {
          throw new Error('boom');
        },
        warn: () => {
          throw new Error('boom');
        },
      } as any;
      const { fake } = crearSessionServiceFake();
      const { fake: notificacion } = crearNotificacionServiceFake();
      const service = new AuthService(
        domainValidator,
        passwordService,
        usuarioRepository,
        fake,
        crearGoogleVerifierFake(new Error('x')),
        notificacion,
        roto
      );

      const ok = await service.login({ correo: 'juan@ingenieria.usac.edu.gt', password: 'claveCorrecta' });
      const mal = await service.login({ correo: 'juan@ingenieria.usac.edu.gt', password: 'otra' });
      expect(ok.success).toBe(true);
      expect(mal).toEqual({ success: false, message: 'Credenciales invalidas.' });
    });

    it('logout revoca la sesion y emite un logout con user.id', async () => {
      const revocados: string[] = [];
      const { service, lineas } = armar(undefined, {
        revoke: async (t: string) => {
          revocados.push(t);
          return 42;
        },
      });

      await service.logout('refresh-opaco', 'c-5');

      expect(revocados).toEqual(['refresh-opaco']);
      const l = lineas.filter((x) => x['event.action'] === 'logout');
      expect(l).toHaveLength(1);
      expect(l[0]).toMatchObject({ 'log.level': 'INFO', 'event.category': 'authentication', 'user.id': 42, correlation_id: 'c-5' });
      expect(JSON.stringify(lineas)).not.toContain('refresh-opaco');
    });

    it('logout sin sesion activa no emite evento pero tampoco falla', async () => {
      const { service, lineas } = armar(undefined, { revoke: async () => undefined });
      await expect(service.logout('desconocido')).resolves.toBeUndefined();
      expect(lineas.filter((x) => x['event.action'] === 'logout')).toHaveLength(0);
    });

    describe('OAuth', () => {
      const perfil: GoogleProfile = {
        email: 'juan@ingenieria.usac.edu.gt',
        emailVerified: true,
        nombre: 'Juan',
        apellido: 'Pérez',
        sub: 'sub-1',
      };

      it('token invalido -> oauth_invalid_token y la excepcion se propaga igual', async () => {
        const { service, lineas } = armar(crearGoogleVerifierFake(new Error('token malo')));
        await expect(service.loginWithGoogle('idtoken-secreto', META, 'c-2')).rejects.toThrow('token malo');

        const fallos = soloFallos(lineas);
        expect(fallos).toHaveLength(1);
        expect(fallos[0]).toMatchObject({ 'event.reason': 'oauth_invalid_token', 'source.ip': '10.1.2.3', correlation_id: 'c-2' });
        expect(JSON.stringify(lineas)).not.toContain('idtoken-secreto');
      });

      it('email no verificado -> oauth_email_unverified', async () => {
        const { service, lineas } = armar(crearGoogleVerifierFake({ ...perfil, emailVerified: false }));
        await service.loginWithGoogle('t', META);
        const fallos = soloFallos(lineas);
        expect(fallos).toHaveLength(1);
        expect(fallos[0]['event.reason']).toBe('oauth_email_unverified');
        expect(fallos[0]['user.email']).toBe('juan@ingenieria.usac.edu.gt');
      });

      it('dominio no institucional -> domain_rejected', async () => {
        const { service, lineas } = armar(crearGoogleVerifierFake({ ...perfil, email: 'Juan@gmail.com' }));
        await service.loginWithGoogle('t', META);
        const fallos = soloFallos(lineas);
        expect(fallos).toHaveLength(1);
        expect(fallos[0]['event.reason']).toBe('domain_rejected');
        expect(fallos[0]['user.email']).toBe('juan@gmail.com');
      });

      it('cuenta suspendida -> account_locked con user.id', async () => {
        const u = usuarioRepository.seed({ correo_institucional: perfil.email, estado_cuenta: 'SUSPENDIDO' });
        const { service, lineas } = armar(crearGoogleVerifierFake(perfil));
        await service.loginWithGoogle('t', META);
        const fallos = soloFallos(lineas);
        expect(fallos).toHaveLength(1);
        expect(fallos[0]['event.reason']).toBe('account_locked');
        expect(fallos[0]['user.id']).toBe(u.usuario_id);
      });

      it('exito -> login_success con metodo google', async () => {
        const { service, lineas } = armar(crearGoogleVerifierFake(perfil));
        const result = await service.loginWithGoogle('t', META);
        expect(result.success).toBe(true);
        const ok = lineas.filter((l) => l['event.action'] === 'login_success');
        expect(ok).toHaveLength(1);
        expect(ok[0]).toMatchObject({
          'user.id': result.usuarioId,
          'user.email': perfil.email,
          'source.ip': '10.1.2.3',
          'event.method': 'google',
        });
      });
    });
  });
});
