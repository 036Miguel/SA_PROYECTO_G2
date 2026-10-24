import { describe, expect, it } from 'vitest';
import {
  esCertificadoRevocado,
  etiquetaEstadoCertificado,
  puedeDescargarCertificadoPdf,
  resolverUrlVerificacion,
} from './certificadosAcademix';

describe('certificadosAcademix (billetera de certificaciones)', () => {
  it('distingue certificados validos vs revocados', () => {
    expect(esCertificadoRevocado({ estado: 'valido' })).toBe(false);
    expect(esCertificadoRevocado({ estado: 'revocado' })).toBe(true);
    expect(etiquetaEstadoCertificado('valido')).toEqual({
      texto: 'Válido',
      clase: 'bg-emerald-100 text-emerald-700',
    });
    expect(etiquetaEstadoCertificado('revocado')).toEqual({
      texto: 'Revocado',
      clase: 'bg-red-100 text-red-700',
    });
  });

  it('deshabilita la descarga del PDF cuando el certificado esta revocado o descargando (B3.3)', () => {
    expect(puedeDescargarCertificadoPdf({ estado: 'valido' }, false)).toBe(true);
    expect(puedeDescargarCertificadoPdf({ estado: 'valido' }, true)).toBe(false);
    expect(puedeDescargarCertificadoPdf({ estado: 'revocado' }, false)).toBe(false);
    expect(puedeDescargarCertificadoPdf({ estado: 'revocado' }, true)).toBe(false);
    expect(puedeDescargarCertificadoPdf(null, false)).toBe(false);
  });

  it('resuelve el enlace publico de verificacion desde urlVerificacion o url_verificacion y rechaza esquemas inseguros', () => {
    expect(
      resolverUrlVerificacion({
        urlVerificacion: 'https://academix.usac.edu.gt/verificar/ABC-123',
      })
    ).toBe('https://academix.usac.edu.gt/verificar/ABC-123');

    expect(
      resolverUrlVerificacion({
        url_verificacion: 'http://localhost:8090/verificar/XYZ-789',
      })
    ).toBe('http://localhost:8090/verificar/XYZ-789');

    expect(resolverUrlVerificacion({ urlVerificacion: 'javascript:alert(1)' })).toBeNull();
    expect(resolverUrlVerificacion({ urlVerificacion: '   ' })).toBeNull();
    expect(resolverUrlVerificacion(null)).toBeNull();
  });
});
