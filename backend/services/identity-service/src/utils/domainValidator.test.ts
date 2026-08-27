import { describe, it, expect } from 'vitest';
import { DomainValidator } from './domainValidator';

describe('DomainValidator (restricción de dominio institucional)', () => {
  const validator = new DomainValidator(['ingenieria.usac.edu.gt', 'ing.usac.edu.gt']);

  it('acepta un correo del dominio institucional principal', () => {
    expect(validator.isInstitutionalEmail('juan.perez@ingenieria.usac.edu.gt')).toBe(true);
  });

  it('acepta un correo del dominio institucional alterno', () => {
    expect(validator.isInstitutionalEmail('201012345@ing.usac.edu.gt')).toBe(true);
  });

  it('acepta subdominios de un dominio permitido', () => {
    expect(validator.isInstitutionalEmail('alumno@cursos.ing.usac.edu.gt')).toBe(true);
  });

  it('normaliza mayúsculas y espacios antes de validar', () => {
    expect(validator.isInstitutionalEmail('  Juan.Perez@INGENIERIA.USAC.EDU.GT  ')).toBe(true);
  });

  it('rechaza correos personales/comerciales', () => {
    expect(validator.isInstitutionalEmail('juan.perez@gmail.com')).toBe(false);
    expect(validator.isInstitutionalEmail('juan.perez@hotmail.com')).toBe(false);
  });

  it('rechaza un dominio que solo contiene el permitido como sufijo parcial (no subdominio real)', () => {
    // "malingenieria.usac.edu.gt" NO termina en ".ingenieria.usac.edu.gt"
    // ni es exactamente "ingenieria.usac.edu.gt" — debe rechazarse.
    expect(validator.isInstitutionalEmail('ataque@malingenieria.usac.edu.gt')).toBe(false);
  });

  it('rechaza formato de correo invalido', () => {
    expect(validator.isInstitutionalEmail('no-es-un-correo')).toBe(false);
    expect(validator.isInstitutionalEmail('@ingenieria.usac.edu.gt')).toBe(false);
    expect(validator.isInstitutionalEmail('')).toBe(false);
  });

  it('validateOrThrow no lanza para un correo institucional válido', () => {
    expect(() => validator.validateOrThrow('juan.perez@ingenieria.usac.edu.gt')).not.toThrow();
  });

  it('validateOrThrow lanza con mensaje explicativo para un correo no institucional', () => {
    expect(() => validator.validateOrThrow('juan.perez@gmail.com')).toThrow(/dominio institucional/);
  });

  it('respeta una lista de dominios permitidos distinta a la de produccion', () => {
    const validatorPersonalizado = new DomainValidator(['midominio.edu']);
    expect(validatorPersonalizado.isInstitutionalEmail('x@midominio.edu')).toBe(true);
    expect(validatorPersonalizado.isInstitutionalEmail('x@ingenieria.usac.edu.gt')).toBe(false);
  });
});
