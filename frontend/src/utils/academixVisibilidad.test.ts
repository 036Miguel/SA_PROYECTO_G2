import { describe, expect, it } from 'vitest';
import { mostrarTalleresAcademix, puedeReservarAcademix } from './academixVisibilidad';

describe('mostrarTalleresAcademix', () => {
  it('oculta el bloque en clases federadas (EXTERNA)', () => {
    expect(mostrarTalleresAcademix({ tipo: 'EXTERNA' })).toBe(false);
  });

  it('lo muestra en clases locales o sin origen', () => {
    expect(mostrarTalleresAcademix({ tipo: 'LOCAL' })).toBe(true);
    expect(mostrarTalleresAcademix(undefined)).toBe(true);
    expect(mostrarTalleresAcademix(null)).toBe(true);
  });
});

describe('puedeReservarAcademix', () => {
  it('solo el rol Estudiante ve el boton', () => {
    expect(puedeReservarAcademix(['Estudiante'])).toBe(true);
    expect(puedeReservarAcademix(['Catedratico', 'Estudiante'])).toBe(true);
    expect(puedeReservarAcademix(['Catedratico'])).toBe(false);
    expect(puedeReservarAcademix(undefined)).toBe(false);
  });
});
