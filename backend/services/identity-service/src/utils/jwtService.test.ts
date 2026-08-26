import { describe, it, expect } from 'vitest';
import jwt from 'jsonwebtoken';
import { JwtService, JwtPayload } from './jwtService';
import { env } from '../config/env';

const PAYLOAD: JwtPayload = {
  usuarioId: 42,
  correoInstitucional: 'juan@ingenieria.usac.edu.gt',
  roles: ['Estudiante'],
};

describe('JwtService (emision/validacion del access token de sesion)', () => {
  const service = new JwtService();

  it('firma y verifica un token de ida y vuelta, preservando el payload', () => {
    const token = service.sign(PAYLOAD);
    const decodificado = service.verify(token);

    expect(decodificado.usuarioId).toBe(PAYLOAD.usuarioId);
    expect(decodificado.correoInstitucional).toBe(PAYLOAD.correoInstitucional);
    expect(decodificado.roles).toEqual(PAYLOAD.roles);
  });

  it('genera un JWT valido con 3 segmentos (header.payload.signature)', () => {
    const token = service.sign(PAYLOAD);
    expect(token.split('.')).toHaveLength(3);
  });

  it('rechaza un token firmado con un secreto distinto', () => {
    const tokenAjeno = jwt.sign(PAYLOAD, 'otro-secreto-distinto');
    expect(() => service.verify(tokenAjeno)).toThrow();
  });

  it('rechaza un token manipulado (payload alterado sin resfirmar)', () => {
    const token = service.sign(PAYLOAD);
    const partes = token.split('.');
    const payloadFalso = Buffer.from(JSON.stringify({ ...PAYLOAD, roles: ['Admin'] })).toString('base64url');
    const tokenManipulado = `${partes[0]}.${payloadFalso}.${partes[2]}`;

    expect(() => service.verify(tokenManipulado)).toThrow();
  });

  it('rechaza un token ya expirado', () => {
    const tokenExpirado = jwt.sign(PAYLOAD, env.jwt.secret, { expiresIn: -10 }); // vencido hace 10 segundos
    expect(() => service.verify(tokenExpirado)).toThrow(/expired|jwt/i);
  });
});
