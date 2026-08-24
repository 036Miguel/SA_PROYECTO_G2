import { BookOpen, Clock, CheckCircle2, Star } from 'lucide-react';

/**
 * TODO: reemplazar por llamadas reales cuando existan:
 *  - statCards -> agregado de Inscripcion (TS) + playback-service (Go)
 *  - tendencias -> microservicio de Analitica (Python)
 * "Continuar Viendo" ya NO esta aqui: se movio a
 * src/hooks/useHistorialReciente.ts, que trae datos reales del
 * microservicio de Reproduccion (Go).
 */

export const statCards = [
  { icon: BookOpen, value: '4', label: 'Cursos Inscritos' },
  { icon: Clock, value: '38h', label: 'Horas Vistas' },
  { icon: CheckCircle2, value: '12', label: 'Clases Completadas' },
  { icon: Star, value: '4.7★', label: 'Promedio Rating' },
];

export interface TrendingTopic {
  posicion: number;
  titulo: string;
  curso: string;
  vistas: number;
  variacion: string;
}

export const tendencias: TrendingTopic[] = [
  { posicion: 1, titulo: 'Gestión de Memoria Virtual', curso: 'SO1', vistas: 1240, variacion: '+34%' },
  { posicion: 2, titulo: 'Algoritmos de Ordenamiento', curso: 'AED', vistas: 980, variacion: '+28%' },
  { posicion: 3, titulo: 'Normalización de Bases de Datos', curso: 'BD1', vistas: 860, variacion: '+22%' },
  { posicion: 4, titulo: 'Protocolo TCP/IP', curso: 'RC1', vistas: 740, variacion: '+18%' },
];
