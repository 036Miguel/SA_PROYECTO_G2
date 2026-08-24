import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface JwtPayload {
  usuarioId: number;
  correoInstitucional: string;
  roles: string[];
}

export class JwtService {
  sign(payload: JwtPayload): string {
    const options: jwt.SignOptions = {
      // env.jwt.expiresIn viene de una variable de entorno (string generico),
      // pero jsonwebtoken tipa expiresIn de forma muy estricta
      // (number | StringValue, ej. "15m", "7d"). El cast es seguro siempre
      // que el .env tenga un valor con formato valido
      expiresIn: env.jwt.expiresIn as jwt.SignOptions['expiresIn'],
    };
    return jwt.sign(payload, env.jwt.secret, options);
  }

  verify(token: string): JwtPayload {
    return jwt.verify(token, env.jwt.secret) as JwtPayload;
  }
}
