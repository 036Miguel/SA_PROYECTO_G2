export type EventCategory = 'workshop' | 'conference' | 'lab' | 'certification';

export interface EventSpeaker {
  name: string;
  title: string;
  avatar: string;
}

export interface AcademicEvent {
  id: string;
  title: string;
  category: EventCategory;
  course: string;
  description: string;
  speaker: EventSpeaker;
  date: string;
  time: string;
  duration: string;
  totalSlots: number;
  availableSlots: number;
  prerequisites: string[];
  location: string;
  credits: number;
  tags: string[];
}

export const events: AcademicEvent[] = [
  {
    id: 'EVT-2026-001',
    title: 'Arquitecturas de Microservicios con Kafka',
    category: 'workshop',
    course: 'Ingeniería de Software Distribuido',
    description: 'Taller práctico de diseño e implementación de pipelines de eventos con Apache Kafka. Los participantes construirán un sistema real de procesamiento de mensajes con tolerancia a fallos.',
    speaker: { name: 'Dra. Valentina Ríos', title: 'Arquitecta Principal, CloudNative Labs', avatar: 'VR' },
    date: '2026-10-15',
    time: '09:00',
    duration: '6 horas',
    totalSlots: 30,
    availableSlots: 7,
    prerequisites: ['Fundamentos de Docker', 'REST APIs'],
    location: 'Laboratorio Digital A-204',
    credits: 3,
    tags: ['Kafka', 'SOA', 'Backend'],
  },
  {
    id: 'EVT-2026-002',
    title: 'Seguridad Criptográfica en Credenciales Digitales',
    category: 'conference',
    course: 'Ciberseguridad Avanzada',
    description: 'Conferencia sobre estándares de firma digital, certificados X.509 y la especificación W3C Verifiable Credentials aplicada a diplomas académicos.',
    speaker: { name: 'Ing. Sebastián Morales', title: 'Investigador en Seguridad, UNAL', avatar: 'SM' },
    date: '2026-10-22',
    time: '14:00',
    duration: '3 horas',
    totalSlots: 120,
    availableSlots: 48,
    prerequisites: ['Criptografía básica'],
    location: 'Auditorio Principal',
    credits: 2,
    tags: ['Criptografía', 'PKI', 'Credenciales'],
  },
  {
    id: 'EVT-2026-003',
    title: 'Machine Learning en Producción con MLflow',
    category: 'lab',
    course: 'Inteligencia Artificial Aplicada',
    description: 'Sesión de laboratorio donde se desplegará un modelo de clasificación en producción usando MLflow, Docker y monitoreo de drift con Evidently AI.',
    speaker: { name: 'Dr. Carlos Espinosa', title: 'Lead ML Engineer, DataCorp', avatar: 'CE' },
    date: '2026-11-05',
    time: '10:00',
    duration: '4 horas',
    totalSlots: 20,
    availableSlots: 3,
    prerequisites: ['Python avanzado', 'Scikit-learn', 'Docker básico'],
    location: 'Laboratorio GPU B-301',
    credits: 4,
    tags: ['MLflow', 'MLOps', 'Python'],
  },
  {
    id: 'EVT-2026-004',
    title: 'Certificación AWS Cloud Practitioner — Simulacro',
    category: 'certification',
    course: 'Cloud Computing Foundations',
    description: 'Examen de certificación oficial simulado con 65 preguntas cronometradas, retroalimentación inmediata y acceso a material de refuerzo personalizado según resultados.',
    speaker: { name: 'Msc. Ana Lucía Torres', title: 'AWS Certified Solutions Architect', avatar: 'AT' },
    date: '2026-11-12',
    time: '08:00',
    duration: '2 horas',
    totalSlots: 50,
    availableSlots: 22,
    prerequisites: ['Cloud Computing Foundations (módulos 1–4)'],
    location: 'Sala de Evaluaciones E-101',
    credits: 5,
    tags: ['AWS', 'Cloud', 'Certificación'],
  },
  {
    id: 'EVT-2026-005',
    title: 'Diseño de APIs RESTful con OpenAPI 3.1',
    category: 'workshop',
    course: 'Desarrollo Web Full-Stack',
    description: 'Workshop de diseño API-first: especificación OpenAPI, validación con Spectral, generación de SDKs y documentación interactiva con Swagger UI y Redoc.',
    speaker: { name: 'Ing. María José Calderón', title: 'Tech Lead, FinTech Colombia', avatar: 'MC' },
    date: '2026-11-19',
    time: '09:00',
    duration: '5 horas',
    totalSlots: 40,
    availableSlots: 18,
    prerequisites: ['HTTP básico', 'JSON'],
    location: 'Laboratorio Digital A-102',
    credits: 3,
    tags: ['API', 'REST', 'OpenAPI'],
  },
  {
    id: 'EVT-2026-006',
    title: 'Fundamentos de Web3 y Contratos Inteligentes',
    category: 'conference',
    course: 'Tecnologías Emergentes',
    description: 'Exploración del ecosistema Ethereum: EVM, Solidity, deployment en testnets y patrones de seguridad en smart contracts. Sesión con demos en vivo.',
    speaker: { name: 'Dr. Felipe Gutiérrez', title: 'Blockchain Researcher, MIT Media Lab', avatar: 'FG' },
    date: '2026-12-03',
    time: '15:00',
    duration: '3 horas',
    totalSlots: 200,
    availableSlots: 134,
    prerequisites: [],
    location: 'Auditorio Virtual (Zoom)',
    credits: 2,
    tags: ['Blockchain', 'Ethereum', 'Web3'],
  },
];

export const categoryLabels: Record<EventCategory, string> = {
  workshop: 'Taller',
  conference: 'Conferencia',
  lab: 'Laboratorio',
  certification: 'Certificación',
};

export const categoryColors: Record<EventCategory, string> = {
  workshop: '#2F5D7C',
  conference: '#7EC8E3',
  lab: '#4a8fa8',
  certification: '#1a3d54',
};
