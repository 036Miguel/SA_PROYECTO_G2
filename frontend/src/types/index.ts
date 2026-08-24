import { LucideIcon } from 'lucide-react';

export interface SessionUser {
  usuarioId: string;
  roles: string[];
}

export interface ClaseCatalogo {
  claseId: number;
  codigoCurso: string;
  nombreCurso: string;
  titulo: string;
  unidad: string;
  tema: string;
  youtubeVideoId: string;
  duracionSegundos: number;
  tags: string[];
  icon: LucideIcon;
  gradient: string;
}
