export interface Certificate {
  hash: string;
  diplomaId: string;
  studentName: string;
  studentId: string;
  course: string;
  eventTitle: string;
  issueDate: string;
  expiryDate: string | null;
  credits: number;
  issuer: string;
  signature: string;
  status: 'valid' | 'revoked' | 'expired';
}

export const certificates: Certificate[] = [
  {
    hash: 'a3f8c2e1d9b74056fe230a91cc845b2d7e638f0412a95dbc176e3084f9d25c71',
    diplomaId: 'YOUSAC-2026-DIP-00142',
    studentName: 'Camila Fernández Ortiz',
    studentId: '2023-07845',
    course: 'Arquitecturas Cloud Nativas',
    eventTitle: 'Kubernetes avanzado: Operators y Custom Resources',
    issueDate: '2026-08-30',
    expiryDate: null,
    credits: 4,
    issuer: 'YOUSAC Academy — Facultad de Ingeniería',
    signature: 'SHA256:RSA4096:YOUSAC-CA-2026',
    status: 'valid',
  },
  {
    hash: 'b7d4190fc3a52e86d0174c28b93f5e12a6447b8c309d2f65e84a17cb25f0e93d',
    diplomaId: 'YOUSAC-2026-DIP-00089',
    studentName: 'Andrés Ramírez Vega',
    studentId: '2022-04321',
    course: 'Ciberseguridad Aplicada',
    eventTitle: 'Pentesting Ético con Metasploit',
    issueDate: '2026-07-14',
    expiryDate: '2028-07-14',
    credits: 5,
    issuer: 'YOUSAC Academy — Facultad de Ingeniería',
    signature: 'SHA256:RSA4096:YOUSAC-CA-2026',
    status: 'valid',
  },
  {
    hash: 'c1e2a5f9d3b80467ae591c34bc72f80d5e253a17042dc98ef301b64c18f79b42e',
    diplomaId: 'YOUSAC-2025-DIP-00577',
    studentName: 'Lorena Suárez Peña',
    studentId: '2021-09982',
    course: 'Inteligencia Artificial',
    eventTitle: 'Visión por Computadora con PyTorch',
    issueDate: '2025-12-20',
    expiryDate: null,
    credits: 3,
    issuer: 'YOUSAC Academy — Facultad de Ciencias',
    signature: 'SHA256:RSA4096:YOUSAC-CA-2025',
    status: 'revoked',
  },
];
