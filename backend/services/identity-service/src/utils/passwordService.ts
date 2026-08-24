import bcrypt from 'bcrypt';
import { env } from '../config/env';

/**
 * Encapsula el hashing/verificacion de contrasenas.
 * Si mañana se cambia bcrypt por argon2, solo se toca esta clase (OCP).
 */
export class PasswordService {
  async hash(plainPassword: string): Promise<string> {
    return bcrypt.hash(plainPassword, env.bcryptSaltRounds);
  }

  async compare(plainPassword: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plainPassword, hash);
  }
}
