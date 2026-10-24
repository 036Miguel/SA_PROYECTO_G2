import { describe, expect, it, vi } from 'vitest';
import {
  copiarTexto,
  etiquetaEstadoCertificado,
  etiquetaEstadoReserva,
  mensajeAcademix,
  motivoRechazoHumano,
  textoCupos,
  tituloReserva,
} from './academixUi';

describe('etiquetaEstadoReserva', () => {
  it('usa espanol claro para cada estado', () => {
    expect(etiquetaEstadoReserva('pendiente').texto).toBe('En proceso');
    expect(etiquetaEstadoReserva('confirmada').texto).toBe('Confirmada');
    expect(etiquetaEstadoReserva('rechazada').texto).toBe('No confirmada');
    expect(etiquetaEstadoReserva('asistida').texto).toBe('Asistencia registrada');
  });
  it('no expone estados desconocidos crudos', () => {
    expect(etiquetaEstadoReserva('xyz' as never).texto).toBe('En proceso');
  });
});

describe('motivoRechazoHumano', () => {
  it('traduce vacio y codigos tecnicos', () => {
    expect(motivoRechazoHumano('')).toMatch(/no pudo confirmar/i);
    expect(motivoRechazoHumano('SIN_CUPOS')).toBe('Ya no hay cupos disponibles.');
    expect(motivoRechazoHumano('EVENT_FULL')).toBe('Ya no hay cupos disponibles.');
  });
  it('conserva un motivo legible', () => {
    expect(motivoRechazoHumano('El taller ya comenzó')).toBe('El taller ya comenzó');
  });
});

describe('etiquetaEstadoCertificado', () => {
  const ahora = new Date('2026-10-01T00:00:00Z');
  it('valido, revocado y vencido', () => {
    expect(etiquetaEstadoCertificado('valido', undefined, ahora).texto).toBe('Válido');
    expect(etiquetaEstadoCertificado('revocado', undefined, ahora).texto).toBe('Revocado');
    expect(etiquetaEstadoCertificado('valido', '2026-01-01', ahora).texto).toBe('Vencido');
    expect(etiquetaEstadoCertificado('valido', '2027-01-01', ahora).texto).toBe('Válido');
  });
  it('revocado gana sobre vencido', () => {
    expect(etiquetaEstadoCertificado('revocado', '2026-01-01', ahora).texto).toBe('Revocado');
  });
});

describe('mensajeAcademix', () => {
  const err = (kind: string) => ({ kind, status: 0, message: 'HTTP 500 gRPC' }) as never;
  it('sin carne -> prompt a /cuenta', () => {
    const m = mensajeAcademix(err('sin_carne'));
    expect(m.tipo).toBe('carne');
    expect(m.texto).toBe('Registra tu carné para usar Academix');
  });
  it('no disponible -> aviso calmado', () => {
    const m = mensajeAcademix(err('no_disponible'));
    expect(m.tipo).toBe('degradado');
    expect(m.texto).toBe('Academix no está disponible en este momento. Intenta más tarde.');
  });
  it('error generico no filtra detalles tecnicos', () => {
    expect(mensajeAcademix(err('error')).texto).not.toMatch(/HTTP|gRPC/);
    expect(mensajeAcademix(err('invalida')).texto).not.toMatch(/HTTP|gRPC/);
  });
});

describe('tituloReserva', () => {
  const base = { eventoId: 'a1b2c3d4-0000-0000-0000-000000000000' };
  it('usa el titulo conocido', () => {
    expect(tituloReserva(base, { [base.eventoId]: 'Taller de Git' })).toBe('Taller de Git');
  });
  it('nunca muestra el UUID', () => {
    expect(tituloReserva(base, {})).toBe('Taller de Academix');
  });
});

describe('textoCupos', () => {
  it('formatea', () => {
    expect(textoCupos(0)).toBe('Sin cupos');
    expect(textoCupos(1)).toBe('1 cupo');
    expect(textoCupos(12)).toBe('12 cupos');
  });
});

describe('copiarTexto', () => {
  it('usa clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await copiarTexto('abc', { nav: { clipboard: { writeText } } as never })).toBe(true);
    expect(writeText).toHaveBeenCalledWith('abc');
  });
  it('devuelve false si no hay mecanismo', async () => {
    expect(await copiarTexto('abc', {})).toBe(false);
  });
  it('devuelve false si clipboard falla y no hay fallback', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('x'));
    expect(await copiarTexto('abc', { nav: { clipboard: { writeText } } as never })).toBe(false);
  });
});
