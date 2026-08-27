import { describe, it, expect } from 'vitest';
import { validateAttachmentFile, MAX_ATTACHMENT_SIZE_BYTES } from './attachmentValidator';

describe('validateAttachmentFile', () => {
  it('acepta un PDF valido', () => {
    const result = validateAttachmentFile('guia_laboratorio.pdf', 'application/pdf', 1024 * 1024);
    expect(result.valid).toBe(true);
  });

  it('acepta un .zip valido', () => {
    const result = validateAttachmentFile('codigo_fuente.zip', 'application/zip', 500);
    expect(result.valid).toBe(true);
  });

  it('acepta un .sql valido', () => {
    const result = validateAttachmentFile('seed.sql', 'text/plain', 200);
    expect(result.valid).toBe(true);
  });

  it('rechaza un archivo .exe (extension no permitida)', () => {
    const result = validateAttachmentFile('virus.exe', 'application/x-msdownload', 1024);
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/no permitida/);
  });

  it('rechaza un archivo .sh (extension no permitida)', () => {
    const result = validateAttachmentFile('deploy.sh', 'application/x-sh', 1024);
    expect(result.valid).toBe(false);
  });

  it('rechaza un archivo sin extension', () => {
    const result = validateAttachmentFile('README', 'text/plain', 100);
    expect(result.valid).toBe(false);
  });

  it('rechaza cuando el MIME no corresponde a la extension (spoofing)', () => {
    const result = validateAttachmentFile('malicioso.pdf', 'application/x-msdownload', 1024);
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/no corresponde/);
  });

  it('rechaza un archivo que excede el tamano maximo', () => {
    const result = validateAttachmentFile('grande.zip', 'application/zip', MAX_ATTACHMENT_SIZE_BYTES + 1);
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/tamaño máximo/);
  });

  it('rechaza un tamano invalido (cero o negativo)', () => {
    expect(validateAttachmentFile('archivo.py', 'text/x-python', 0).valid).toBe(false);
    expect(validateAttachmentFile('archivo.py', 'text/x-python', -5).valid).toBe(false);
  });

  it('acepta justo en el limite de tamano permitido', () => {
    const result = validateAttachmentFile('limite.zip', 'application/zip', MAX_ATTACHMENT_SIZE_BYTES);
    expect(result.valid).toBe(true);
  });
});


/*
PDF       → ✓
ZIP       → ✓
SQL       → ✓

EXE       → ✗
SH        → ✗
sin ext.  → ✗
MIME falso → ✗
archivo demasiado grande → ✗
tamaño 0 → ✗
tamaño límite → ✓
*/
