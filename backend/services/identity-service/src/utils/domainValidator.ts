import { env } from '../config/env';

/**
 * Valida que un correo pertenezca a uno de los dominios institucionales
 * permitidos (@ingenieria.usac.edu.gt / @ing.usac.edu.gt).
 * Rechaza explicitamente dominios personales/comerciales (gmail, hotmail, etc).
 *
 * Responsabilidad unica (SRP): esta clase solo sabe validar dominios,
 * no sabe nada de usuarios, contrasenas ni JWT.
 */
export class DomainValidator {
  private readonly allowedDomains: string[];

  constructor(allowedDomains: string[] = env.allowedEmailDomains) {
    this.allowedDomains = allowedDomains.map((d) => d.toLowerCase());
  }

  isInstitutionalEmail(correo: string): boolean {
    const correoNormalizado = correo.trim().toLowerCase();

    const formatoValido = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(
      correoNormalizado
    );
    if (!formatoValido) return false;

    const dominio = correoNormalizado.split('@')[1];
    return this.allowedDomains.some(
      (permitido) => dominio === permitido || dominio.endsWith(`.${permitido}`)
    );
  }

  validateOrThrow(correo: string): void {
    if (!this.isInstitutionalEmail(correo)) {
      throw new Error(
        `El correo "${correo}" no pertenece a un dominio institucional autorizado ` +
          `(${this.allowedDomains.join(', ')}). Se rechazan cuentas personales/comerciales.`
      );
    }
  }
}
