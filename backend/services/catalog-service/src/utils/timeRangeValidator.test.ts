import { describe, it, expect } from 'vitest';
import { validateChapterTimeRange, CapituloExistente } from './timeRangeValidator';

describe('validateChapterTimeRange', () => {
  const existentes: CapituloExistente[] = [
    { capituloId: 1, tiempoInicioSegundos: 0, orden: 0 },
    { capituloId: 2, tiempoInicioSegundos: 750, orden: 1 },
  ];

  it('acepta un capitulo nuevo dentro del rango y sin colisiones', () => {
    const result = validateChapterTimeRange(2100, 2, 3600, existentes);
    expect(result.valid).toBe(true);
  });

  it('rechaza tiempo de inicio negativo', () => {
    const result = validateChapterTimeRange(-1, 2, 3600, existentes);
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/mayor o igual a 0/);
  });

  it('rechaza tiempo de inicio no entero', () => {
    const result = validateChapterTimeRange(12.5, 2, 3600, existentes);
    expect(result.valid).toBe(false);
  });

  it('rechaza tiempo de inicio igual o mayor a la duracion de la clase', () => {
    const result = validateChapterTimeRange(3600, 2, 3600, existentes);
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/duración total/);
  });

  it('rechaza orden duplicado', () => {
    const result = validateChapterTimeRange(2100, 1, 3600, existentes);
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/orden/);
  });

  it('rechaza tiempo de inicio duplicado', () => {
    const result = validateChapterTimeRange(750, 2, 3600, existentes);
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/misma marca de tiempo/);
  });

  it('permite editar un capitulo existente reutilizando su propio tiempo/orden', () => {
    const result = validateChapterTimeRange(750, 1, 3600, existentes, 2);
    expect(result.valid).toBe(true);
  });

  it('acepta duracion desconocida (0) sin aplicar el limite superior', () => {
    const result = validateChapterTimeRange(999999, 5, 0, existentes);
    expect(result.valid).toBe(true);
  });
});


/*
Tiempo válido              → ✓
Tiempo negativo            → ✗
Tiempo decimal             → ✗
Tiempo >= duración         → ✗
Orden duplicado            → ✗
Tiempo duplicado           → ✗
Editar capítulo existente  → ✓
Duración desconocida       → ✓
*/
