export type Priority = 'baixa' | 'media' | 'alta';

export type TaskStatusFilter = 'todas' | 'pendentes' | 'concluidas';

export type SortOption = 'ordem' | 'prioridade' | 'tempo' | 'materia';

export type NoteTag = 'Revisão' | 'Dúvida' | 'Teoria' | 'Exercícios' | 'Resumo';

export const NOTE_TAGS: NoteTag[] = [
  'Revisão',
  'Dúvida',
  'Teoria',
  'Exercícios',
  'Resumo',
];

export interface SubjectColorOption {
  id: string;
  label: string;
  hex: string;
}

export const SUBJECT_COLORS: SubjectColorOption[] = [
  { id: 'cobalt', label: 'Azul', hex: '#3B5BDB' },
  { id: 'emerald', label: 'Esmeralda', hex: '#0D9488' },
  { id: 'amber', label: 'Âmbar', hex: '#D97706' },
  { id: 'coral', label: 'Coral', hex: '#DC2626' },
  { id: 'violet', label: 'Violeta', hex: '#7C3AED' },
  { id: 'sky', label: 'Celeste', hex: '#0284C7' },
  { id: 'rose', label: 'Rosa', hex: '#BE123C' },
  { id: 'slate', label: 'Grafite', hex: '#475569' },
];

export const PRIORITY_META: Record<
  Priority,
  { label: string; rank: number; dotClass: string; textClass: string }
> = {
  alta: {
    label: 'Alta',
    rank: 3,
    dotClass: 'bg-red-600 dark:bg-red-400',
    textClass: 'text-red-700 dark:text-red-400',
  },
  media: {
    label: 'Média',
    rank: 2,
    dotClass: 'bg-amber-500 dark:bg-amber-400',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
  baixa: {
    label: 'Baixa',
    rank: 1,
    dotClass: 'bg-slate-400 dark:bg-slate-500',
    textClass: 'text-slate-600 dark:text-slate-400',
  },
};

export interface Subject {
  id: string;
  name: string;
  color: string;
}

export interface AttachmentMeta {
  id: string;
  name: string;
  type: string;
  size: number;
  addedAt: string;
  hasLocalBlob: boolean;
  /** Caminho no bucket privado do Supabase Storage (quando sincronizado na nuvem) */
  storagePath?: string;
}

export interface StudyTask {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  subjectId: string;
  priority: Priority;
  estimatedMinutes: number;
  /** Tempo real gasto registrado manualmente ou pelo cronômetro (em segundos) */
  spentSeconds?: number;
  completed: boolean;
  notes: string;
  tags: NoteTag[];
  attachments: AttachmentMeta[];
  createdAt: string;
  completedAt?: string;
}

export type SearchScope = 'dia' | 'todos';

export interface ActiveTimer {
  taskId: string;
  /** Timestamp (ms) em que o cronômetro foi iniciado */
  startedAt: number;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  subjects: Subject[];
  tasks: StudyTask[];
  embeddedAttachments?: Record<
    string,
    {
      name: string;
      type: string;
      dataUrl: string;
    }
  >;
}

export interface ToastMessage {
  id: string;
  kind: 'info' | 'success' | 'warning' | 'error';
  text: string;
}
