import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  Menu,
  Moon,
  Plus,
  Square,
  Sun,
  X,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { generateUuid, isSupabaseConfigured, supabase } from './lib/supabase';
import {
  deleteSubjectAndReassign,
  deleteTask as deleteCloudTask,
  deleteTaskAttachment,
  fetchUserStudyData,
  replaceUserStudyData,
  resolveAttachmentBlob,
  updateTaskFields,
  updateUserTheme,
  uploadTaskAttachment,
  upsertSubject,
  upsertTask,
} from './services/studyRepository';
import {
  PRIORITY_META,
  type ActiveTimer,
  type AttachmentMeta,
  type BackupPayload,
  type NoteTag,
  type Priority,
  type SearchScope,
  type SortOption,
  type StudyTask,
  type Subject,
  type TaskStatusFilter,
  type ToastMessage,
} from './types/study';
import {
  addDays,
  formatClock,
  formatFileSize,
  formatShortDate,
  formatSpentSeconds,
  getRelativeLabel,
  getTodayKey,
} from './utils/dateUtils';
import {
  MAX_BACKUP_EMBED_BYTES,
  MAX_FILE_SIZE_BYTES,
  MAX_TOTAL_WARNING_BYTES,
  blobToDataUrl,
  clearAllAttachmentBlobs,
  dataUrlToBlob,
  deleteAttachmentBlob,
  getTotalStoredBytes,
  saveAttachmentBlob,
} from './utils/fileStorage';
import {
  buildSeedSubjects,
  buildSeedTasks,
  seedSampleAttachmentBlobs,
} from './utils/seedData';
import { Sidebar } from './components/Sidebar';
import { TaskListView } from './components/TaskListView';
import { TaskInspector } from './components/TaskInspector';
import { SubjectModal } from './components/SubjectModal';
import { TaskFormModal } from './components/TaskFormModal';
import { AttachmentPreviewModal } from './components/AttachmentPreviewModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ReportsView, type ReportTaskRow } from './components/ReportsView';
import { AuthScreen } from './components/AuthScreen';

const STORAGE_KEY_TASKS = 'caderno-diario-tasks-v1';
const STORAGE_KEY_SUBJECTS = 'caderno-diario-subjects-v1';
const STORAGE_KEY_THEME = 'caderno-diario-theme';
const STORAGE_KEY_SEEDED = 'caderno-diario-seeded-v1';
const STORAGE_KEY_TIMER = 'caderno-diario-active-timer-v1';
const STORAGE_KEY_GUEST_MODE = 'caderno-diario-guest-mode';

function createId(_prefix?: string): string {
  return generateUuid();
}

function loadInitialSubjects(): Subject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SUBJECTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to seed
  }
  return buildSeedSubjects();
}

function loadInitialTasks(): StudyTask[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TASKS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback to seed
  }
  return buildSeedTasks();
}

function loadInitialTimer(): ActiveTimer | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TIMER);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ActiveTimer>;
      if (
        parsed &&
        typeof parsed.taskId === 'string' &&
        typeof parsed.startedAt === 'number' &&
        Number.isFinite(parsed.startedAt)
      ) {
        return { taskId: parsed.taskId, startedAt: parsed.startedAt };
      }
    }
  } catch {
    // Ignore
  }
  return null;
}

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_THEME);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore
  }
  if (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [sessionUser, setSessionUser] = useState<User | null>(null);
  const [userDisplayName, setUserDisplayName] = useState<string>('');
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [guestMode, setGuestMode] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEY_GUEST_MODE) === '1';
    } catch {
      return false;
    }
  });
  const [cloudLoading, setCloudLoading] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  const [subjects, setSubjects] = useState<Subject[]>(loadInitialSubjects);
  const [tasks, setTasks] = useState<StudyTask[]>(loadInitialTasks);

  const patchQueueRef = useRef<
    Map<string, { timer: number; patch: Partial<StudyTask> }>
  >(new Map());

  const [selectedDate, setSelectedDate] = useState<string>(getTodayKey);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | 'all'>('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1280) {
      const initialTasks = loadInitialTasks();
      const firstToday = initialTasks.find((t) => t.date === getTodayKey());
      return firstToday?.id ?? null;
    }
    return null;
  });

  const [activeTimer, setActiveTimer] = useState<ActiveTimer | null>(loadInitialTimer);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [activeView, setActiveView] = useState<'tarefas' | 'relatorios'>('tarefas');
  const [statusFilter, setStatusFilter] = useState<TaskStatusFilter>('todas');
  const [sortBy, setSortBy] = useState<SortOption>('ordem');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<SearchScope>('dia');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<StudyTask | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<AttachmentMeta | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => void;
  } | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback(
    (kind: ToastMessage['kind'], text: string) => {
      const id = createId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  // Sync theme to <html class="dark"> and localStorage (and profile when signed in)
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {
      // Ignore
    }
    if (sessionUser) {
      void updateUserTheme(sessionUser.id, theme);
    }
  }, [theme, sessionUser]);

  const runCloudWrite = useCallback(
    (action: () => Promise<void>, errorMessage: string) => {
      setPendingSyncCount((c) => c + 1);
      void action()
        .catch((err: unknown) => {
          console.error('[Supabase write error]', err);
          const detail =
            err && typeof err === 'object' && 'message' in err
              ? String((err as { message?: unknown }).message ?? '')
              : '';
          showToast(
            'error',
            detail ? `${errorMessage} (${detail})` : errorMessage
          );
        })
        .finally(() => {
          setPendingSyncCount((c) => Math.max(0, c - 1));
        });
    },
    [showToast]
  );

  const queueCloudTaskPatch = useCallback(
    (
      userId: string,
      taskId: string,
      patch: Partial<StudyTask>,
      immediate = false
    ) => {
      const existing = patchQueueRef.current.get(taskId);
      if (existing) {
        window.clearTimeout(existing.timer);
      }
      const mergedPatch: Partial<StudyTask> = {
        ...(existing?.patch ?? {}),
        ...patch,
      };

      const flush = () => {
        patchQueueRef.current.delete(taskId);
        runCloudWrite(
          () => updateTaskFields(userId, taskId, mergedPatch),
          'Não foi possível sincronizar a alteração da tarefa na nuvem.'
        );
      };

      if (immediate) {
        flush();
      } else {
        const timer = window.setTimeout(flush, 550);
        patchQueueRef.current.set(taskId, { timer, patch: mergedPatch });
      }
    },
    [runCloudWrite]
  );

  // Monitor Supabase Auth session
  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }

    let active = true;

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const user = data.session?.user ?? null;
        setSessionUser(user);
        if (user) {
          const metaName =
            typeof user.user_metadata?.full_name === 'string'
              ? user.user_metadata.full_name
              : '';
          setUserDisplayName(metaName || user.email?.split('@')[0] || '');
          setGuestMode(false);
        }
        setAuthLoading(false);
      })
      .catch(() => {
        if (active) setAuthLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!active) return;
        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true);
        }
        const user = session?.user ?? null;
        setSessionUser(user);
        if (user) {
          const metaName =
            typeof user.user_metadata?.full_name === 'string'
              ? user.user_metadata.full_name
              : '';
          setUserDisplayName(metaName || user.email?.split('@')[0] || '');
          setGuestMode(false);
          try {
            sessionStorage.removeItem(STORAGE_KEY_GUEST_MODE);
          } catch {
            // Ignore
          }
        } else {
          setUserDisplayName('');
        }
        setAuthLoading(false);
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Load user's cloud data from PostgreSQL when authenticated
  useEffect(() => {
    if (!sessionUser) return;
    let active = true;
    setCloudLoading(true);

    void fetchUserStudyData(sessionUser.id)
      .then(({ profile, subjects: remoteSubjects, tasks: remoteTasks }) => {
        if (!active) return;
        if (profile?.fullName) {
          setUserDisplayName(profile.fullName);
        }
        if (profile?.theme === 'dark' || profile?.theme === 'light') {
          setTheme(profile.theme);
        }
        setSubjects(remoteSubjects);
        setTasks(remoteTasks);
        setSelectedSubjectId('all');
        setSelectedTaskId((prev) =>
          prev && remoteTasks.some((t) => t.id === prev) ? prev : null
        );
      })
      .catch((err: unknown) => {
        if (!active) return;
        console.error('[Supabase load error]', err);
        const detail =
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message?: unknown }).message ?? '')
            : '';
        showToast(
          'error',
          detail
            ? `Erro ao carregar dados do Supabase: ${detail}`
            : 'Não foi possível carregar os dados do Supabase. Verifique se o schema SQL foi executado.'
        );
      })
      .finally(() => {
        if (active) setCloudLoading(false);
      });

    return () => {
      active = false;
    };
  }, [sessionUser, showToast]);

  // Seed IndexedDB sample blobs once on first visit (local mode)
  useEffect(() => {
    if (sessionUser) return;
    try {
      const alreadySeeded = localStorage.getItem(STORAGE_KEY_SEEDED);
      if (!alreadySeeded) {
        void seedSampleAttachmentBlobs();
        localStorage.setItem(STORAGE_KEY_SEEDED, '1');
      }
    } catch {
      // Ignore
    }
  }, [sessionUser]);

  // Persist subjects automatically (only in local mode)
  useEffect(() => {
    if (sessionUser) return;
    try {
      localStorage.setItem(STORAGE_KEY_SUBJECTS, JSON.stringify(subjects));
    } catch {
      showToast('error', 'Não foi possível salvar as matérias no navegador.');
    }
  }, [subjects, sessionUser, showToast]);

  // Persist tasks automatically (only in local mode)
  useEffect(() => {
    if (sessionUser) return;
    try {
      localStorage.setItem(STORAGE_KEY_TASKS, JSON.stringify(tasks));
    } catch {
      showToast('error', 'Limite de armazenamento local atingido. Exporte um backup.');
    }
  }, [tasks, sessionUser, showToast]);

  // Persist active timer automatically
  useEffect(() => {
    try {
      if (activeTimer) {
        localStorage.setItem(STORAGE_KEY_TIMER, JSON.stringify(activeTimer));
      } else {
        localStorage.removeItem(STORAGE_KEY_TIMER);
      }
    } catch {
      // Ignore
    }
  }, [activeTimer]);

  // Tick live timer every second while active
  useEffect(() => {
    if (!activeTimer) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  // Drop timer cleanly if its task no longer exists
  useEffect(() => {
    if (activeTimer && !tasks.some((t) => t.id === activeTimer.taskId)) {
      setActiveTimer(null);
    }
  }, [activeTimer, tasks]);

  const timerElapsedSeconds = useMemo(() => {
    if (!activeTimer) return 0;
    return Math.max(0, Math.floor((nowMs - activeTimer.startedAt) / 1000));
  }, [activeTimer, nowMs]);

  const activeTimerTask = useMemo(
    () => (activeTimer ? tasks.find((t) => t.id === activeTimer.taskId) ?? null : null),
    [activeTimer, tasks]
  );

  // Close overlays with Escape (respecting stacked SubjectModal on top of TaskFormModal)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (previewAttachment) setPreviewAttachment(null);
      else if (confirmState) setConfirmState(null);
      else if (subjectModalOpen) setSubjectModalOpen(false);
      else if (taskModalOpen) setTaskModalOpen(false);
      else if (mobileSidebarOpen) setMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    previewAttachment,
    confirmState,
    taskModalOpen,
    subjectModalOpen,
    mobileSidebarOpen,
  ]);

  const subjectsById = useMemo(() => {
    const map = new Map<string, Subject>();
    for (const s of subjects) map.set(s.id, s);
    return map;
  }, [subjects]);

  const selectedSubject =
    selectedSubjectId === 'all' ? null : subjectsById.get(selectedSubjectId) ?? null;

  // All tasks for the selected date (and selected subject, if any) for accurate progress calculation
  const allDayTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (t.date !== selectedDate) return false;
      if (selectedSubjectId !== 'all' && t.subjectId !== selectedSubjectId) {
        return false;
      }
      return true;
    });
  }, [tasks, selectedDate, selectedSubjectId]);

  const visibleTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const isGlobal = searchScope === 'todos' && q.length > 0;

    const basePool = isGlobal
      ? tasks.filter(
          (t) => selectedSubjectId === 'all' || t.subjectId === selectedSubjectId
        )
      : allDayTasks;

    const filtered = basePool.filter((t) => {
      if (statusFilter === 'pendentes' && t.completed) return false;
      if (statusFilter === 'concluidas' && !t.completed) return false;
      if (q) {
        const subName = (subjectsById.get(t.subjectId)?.name ?? '').toLowerCase();
        const inTitle = t.title.toLowerCase().includes(q);
        const inNotes = t.notes.toLowerCase().includes(q);
        const inTags = t.tags.some((tag) => tag.toLowerCase().includes(q));
        if (!inTitle && !inNotes && !inTags && !subName.includes(q)) {
          return false;
        }
      }
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (isGlobal && a.date !== b.date) {
        return b.date.localeCompare(a.date);
      }
      if (sortBy === 'prioridade') {
        const diff = PRIORITY_META[b.priority].rank - PRIORITY_META[a.priority].rank;
        if (diff !== 0) return diff;
      } else if (sortBy === 'tempo') {
        const spentA =
          Math.floor(a.spentSeconds ?? 0) +
          (activeTimer?.taskId === a.id ? timerElapsedSeconds : 0);
        const spentB =
          Math.floor(b.spentSeconds ?? 0) +
          (activeTimer?.taskId === b.id ? timerElapsedSeconds : 0);
        const diff = spentB - spentA;
        if (diff !== 0) return diff;
      } else if (sortBy === 'materia') {
        const nameA = subjectsById.get(a.subjectId)?.name ?? '';
        const nameB = subjectsById.get(b.subjectId)?.name ?? '';
        const cmp = nameA.localeCompare(nameB, 'pt-BR');
        if (cmp !== 0) return cmp;
      }
      if (sortBy === 'ordem' && a.completed !== b.completed) {
        return a.completed ? 1 : -1;
      }
      return a.createdAt.localeCompare(b.createdAt);
    });
    return sorted;
  }, [
    tasks,
    allDayTasks,
    selectedSubjectId,
    statusFilter,
    searchQuery,
    searchScope,
    sortBy,
    subjectsById,
    activeTimer,
    timerElapsedSeconds,
  ]);

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId]
  );

  // Timer handlers
  const commitActiveTimer = useCallback(
    (timer: ActiveTimer, showFeedback: boolean) => {
      const elapsed = Math.max(0, Math.floor((Date.now() - timer.startedAt) / 1000));
      const target = tasks.find((t) => t.id === timer.taskId);
      if (elapsed > 0) {
        const nextSpent = Math.max(0, Math.floor(target?.spentSeconds ?? 0)) + elapsed;
        setTasks((prev) =>
          prev.map((t) =>
            t.id === timer.taskId
              ? {
                  ...t,
                  spentSeconds: nextSpent,
                }
              : t
          )
        );
        if (sessionUser) {
          queueCloudTaskPatch(
            sessionUser.id,
            timer.taskId,
            { spentSeconds: nextSpent },
            true
          );
        }
      }
      if (showFeedback) {
        const label = target ? `"${target.title}"` : 'tarefa';
        showToast(
          'success',
          elapsed > 0
            ? `${formatSpentSeconds(elapsed)} salvos em ${label}.`
            : `Cronômetro encerrado para ${label}.`
        );
      }
    },
    [tasks, sessionUser, queueCloudTaskPatch, showToast]
  );

  const handleStartTimer = (taskId: string) => {
    if (activeTimer?.taskId === taskId) return;
    if (activeTimer) {
      commitActiveTimer(activeTimer, true);
    }
    const now = Date.now();
    setNowMs(now);
    setActiveTimer({ taskId, startedAt: now });
  };

  const handleStopTimer = () => {
    if (!activeTimer) return;
    commitActiveTimer(activeTimer, true);
    setActiveTimer(null);
  };

  const handleResetSpentTime = (taskId: string) => {
    if (activeTimer?.taskId === taskId) {
      setActiveTimer(null);
    }
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, spentSeconds: 0 } : t))
    );
    if (sessionUser) {
      queueCloudTaskPatch(sessionUser.id, taskId, { spentSeconds: 0 }, true);
    }
    showToast('info', 'Tempo gasto zerado.');
  };

  // Subject handlers
  const handleSaveSubject = (name: string, color: string, existingId?: string) => {
    if (existingId) {
      const updated: Subject = { id: existingId, name, color };
      setSubjects((prev) =>
        prev.map((s) => (s.id === existingId ? updated : s))
      );
      if (sessionUser) {
        runCloudWrite(
          () => upsertSubject(sessionUser.id, updated),
          'Não foi possível atualizar a matéria na nuvem.'
        );
      }
      showToast('success', `Matéria "${name}" atualizada.`);
    } else {
      const next: Subject = { id: createId('sub'), name, color };
      setSubjects((prev) => [...prev, next]);
      if (sessionUser) {
        runCloudWrite(
          () => upsertSubject(sessionUser.id, next),
          'Não foi possível salvar a nova matéria na nuvem.'
        );
      }
      showToast('success', `Matéria "${name}" cadastrada e adicionada ao filtro.`);
    }
  };

  const handleRequestDeleteSubject = (subject: Subject) => {
    const affected = tasks.filter((t) => t.subjectId === subject.id).length;
    if (subjects.length <= 1) {
      showToast('warning', 'Mantenha pelo menos uma matéria cadastrada.');
      return;
    }
    setConfirmState({
      title: `Excluir "${subject.name}"?`,
      description:
        affected > 0
          ? `Existem ${affected} tarefa${affected === 1 ? '' : 's'} vinculada${affected === 1 ? '' : 's'} a esta matéria. Elas serão movidas para outra matéria.`
          : 'A matéria será removida da sua lista de filtros.',
      confirmLabel: 'Excluir matéria',
      danger: true,
      onConfirm: () => {
        const fallback = subjects.find((s) => s.id !== subject.id);
        setSubjects((prev) => prev.filter((s) => s.id !== subject.id));
        if (fallback) {
          setTasks((prev) =>
            prev.map((t) =>
              t.subjectId === subject.id ? { ...t, subjectId: fallback.id } : t
            )
          );
          if (sessionUser) {
            runCloudWrite(
              () => deleteSubjectAndReassign(sessionUser.id, subject.id, fallback.id),
              'Não foi possível excluir a matéria na nuvem.'
            );
          }
        }
        if (selectedSubjectId === subject.id) setSelectedSubjectId('all');
        showToast('info', `Matéria "${subject.name}" excluída.`);
      },
    });
  };

  // Task handlers
  const handleQuickAdd = (payload: {
    title: string;
    subjectId: string;
    priority: Priority;
    estimatedMinutes: number;
  }) => {
    const next: StudyTask = {
      id: createId('task'),
      date: selectedDate,
      title: payload.title,
      subjectId: payload.subjectId || subjects[0]?.id || '',
      priority: payload.priority,
      estimatedMinutes: payload.estimatedMinutes,
      spentSeconds: 0,
      completed: false,
      notes: '',
      tags: [],
      attachments: [],
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [next, ...prev]);
    setSelectedTaskId(next.id);
    if (sessionUser) {
      runCloudWrite(
        () => upsertTask(sessionUser.id, next),
        'Não foi possível salvar a tarefa na nuvem.'
      );
    }
    showToast('success', 'Tarefa adicionada.');
  };

  const handleSaveTaskModal = (data: {
    id?: string;
    title: string;
    date: string;
    subjectId: string;
    priority: Priority;
    estimatedMinutes: number;
    spentMinutes: number;
    tags: NoteTag[];
    notes: string;
  }) => {
    if (data.id) {
      const patch: Partial<StudyTask> = {
        title: data.title,
        date: data.date,
        subjectId: data.subjectId,
        priority: data.priority,
        estimatedMinutes: data.estimatedMinutes,
        spentSeconds: data.spentMinutes * 60,
        tags: data.tags,
        notes: data.notes,
      };
      setTasks((prev) =>
        prev.map((t) => (t.id === data.id ? { ...t, ...patch } : t))
      );
      if (sessionUser) {
        queueCloudTaskPatch(sessionUser.id, data.id, patch, true);
      }
      if (data.date !== selectedDate) {
        setSelectedDate(data.date);
      }
      showToast('success', 'Tarefa atualizada.');
    } else {
      const next: StudyTask = {
        id: createId('task'),
        date: data.date,
        title: data.title,
        subjectId: data.subjectId,
        priority: data.priority,
        estimatedMinutes: data.estimatedMinutes,
        spentSeconds: data.spentMinutes * 60,
        completed: false,
        tags: data.tags,
        notes: data.notes,
        attachments: [],
        createdAt: new Date().toISOString(),
      };
      setTasks((prev) => [next, ...prev]);
      setSelectedDate(data.date);
      setSelectedTaskId(next.id);
      if (sessionUser) {
        runCloudWrite(
          () => upsertTask(sessionUser.id, next),
          'Não foi possível criar a tarefa na nuvem.'
        );
      }
      showToast('success', 'Tarefa criada.');
    }
  };

  const handleUpdateTask = (taskId: string, patch: Partial<StudyTask>) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, ...patch } : t))
    );
    if (sessionUser) {
      const immediate = patch.notes === undefined;
      queueCloudTaskPatch(sessionUser.id, taskId, patch, immediate);
    }
  };

  const handleToggleTask = (taskId: string) => {
    const current = tasks.find((t) => t.id === taskId);
    if (!current) return;
    const nextCompleted = !current.completed;
    const nextCompletedAt = nextCompleted ? new Date().toISOString() : undefined;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              completed: nextCompleted,
              completedAt: nextCompletedAt,
            }
          : t
      )
    );
    if (sessionUser) {
      queueCloudTaskPatch(
        sessionUser.id,
        taskId,
        { completed: nextCompleted, completedAt: nextCompletedAt },
        true
      );
    }
  };

  const handleDuplicateTask = (task: StudyTask) => {
    const copy: StudyTask = {
      ...task,
      id: createId('task'),
      title: `${task.title} (cópia)`,
      spentSeconds: 0,
      completed: false,
      completedAt: undefined,
      attachments: [],
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [copy, ...prev]);
    setSelectedTaskId(copy.id);
    if (sessionUser) {
      runCloudWrite(
        () => upsertTask(sessionUser.id, copy),
        'Não foi possível salvar a tarefa duplicada na nuvem.'
      );
    }
    showToast('success', 'Tarefa duplicada.');
  };

  const handlePostponeTask = (task: StudyTask) => {
    const nextDate = addDays(task.date, 1);
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, date: nextDate } : t))
    );
    if (sessionUser) {
      queueCloudTaskPatch(sessionUser.id, task.id, { date: nextDate }, true);
    }
    showToast('info', `Tarefa adiada para ${formatShortDate(nextDate)}.`);
  };

  const handleRequestDeleteTask = (task: StudyTask) => {
    setConfirmState({
      title: 'Excluir tarefa?',
      description: `A tarefa "${task.title}" e suas anotações e anexos serão removidos permanentemente.`,
      confirmLabel: 'Excluir',
      danger: true,
      onConfirm: () => {
        if (activeTimer?.taskId === task.id) setActiveTimer(null);
        for (const att of task.attachments) {
          void deleteAttachmentBlob(att.id);
        }
        setTasks((prev) => prev.filter((t) => t.id !== task.id));
        if (selectedTaskId === task.id) setSelectedTaskId(null);
        if (sessionUser) {
          runCloudWrite(
            () => deleteCloudTask(sessionUser.id, task),
            'Não foi possível excluir a tarefa na nuvem.'
          );
        }
        showToast('info', 'Tarefa excluída.');
      },
    });
  };

  // Attachment handlers
  const handleUploadFiles = async (taskId: string, files: FileList) => {
    const fileArray = Array.from(files);
    const currentBytes = await getTotalStoredBytes();
    let runningBytes = currentBytes;
    const added: AttachmentMeta[] = [];

    for (const file of fileArray) {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        showToast(
          'warning',
          `"${file.name}" excede o limite de ${formatFileSize(MAX_FILE_SIZE_BYTES)} por arquivo.`
        );
        continue;
      }

      const id = createId('att');
      try {
        if (sessionUser) {
          setPendingSyncCount((c) => c + 1);
          try {
            const { meta } = await uploadTaskAttachment(
              sessionUser.id,
              taskId,
              file,
              id
            );
            runningBytes += file.size;
            added.push(meta);
          } finally {
            setPendingSyncCount((c) => Math.max(0, c - 1));
          }
        } else {
          await saveAttachmentBlob(id, file.name, file.type, file);
          runningBytes += file.size;
          added.push({
            id,
            name: file.name,
            type: file.type || 'application/octet-stream',
            size: file.size,
            addedAt: new Date().toISOString(),
            hasLocalBlob: true,
          });
        }
      } catch {
        showToast(
          'error',
          `Não foi possível armazenar "${file.name}".`
        );
      }
    }

    if (added.length > 0) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, attachments: [...t.attachments, ...added] }
            : t
        )
      );
      showToast(
        'success',
        added.length === 1
          ? `Anexo "${added[0].name}" adicionado.`
          : `${added.length} anexos adicionados.`
      );
    }

    if (runningBytes > MAX_TOTAL_WARNING_BYTES) {
      showToast(
        'warning',
        `Armazenamento local em ${formatFileSize(runningBytes)}. Considere remover anexos antigos.`
      );
    }
  };

  const handleDownloadAttachment = async (att: AttachmentMeta) => {
    const blob = await resolveAttachmentBlob(att);
    if (!blob) {
      showToast('error', `Arquivo "${att.name}" não encontrado.`);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = att.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleRemoveAttachment = (taskId: string, attachmentId: string) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    const targetAtt = targetTask?.attachments.find((a) => a.id === attachmentId);
    if (sessionUser && targetAtt) {
      runCloudWrite(
        () => deleteTaskAttachment(sessionUser.id, targetAtt),
        'Não foi possível remover o anexo na nuvem.'
      );
    } else {
      void deleteAttachmentBlob(attachmentId);
    }
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              attachments: t.attachments.filter((a) => a.id !== attachmentId),
            }
          : t
      )
    );
    showToast('info', 'Anexo removido.');
  };

  // Backup Export / Import
  const handleExportBackup = async () => {
    try {
      const embeddedAttachments: NonNullable<BackupPayload['embeddedAttachments']> =
        {};
      let skippedLarge = 0;

      for (const task of tasks) {
        for (const att of task.attachments) {
          if (!att.hasLocalBlob && !att.storagePath) continue;
          if (att.size > MAX_BACKUP_EMBED_BYTES) {
            skippedLarge += 1;
            continue;
          }
          const blob = await resolveAttachmentBlob(att);
          if (blob) {
            const dataUrl = await blobToDataUrl(blob);
            embeddedAttachments[att.id] = {
              name: att.name,
              type: att.type,
              dataUrl,
            };
          }
        }
      }

      const payload: BackupPayload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        subjects,
        tasks,
        embeddedAttachments,
      };

      const jsonBlob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(jsonBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `caderno-diario-backup-${getTodayKey()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      showToast(
        skippedLarge > 0 ? 'warning' : 'success',
        skippedLarge > 0
          ? `Backup exportado. ${skippedLarge} arquivo(s) maior(es) que 1,5 MB ficaram apenas como referência.`
          : 'Backup completo exportado em JSON.'
      );
    } catch {
      showToast('error', 'Erro ao gerar o arquivo de backup.');
    }
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<BackupPayload>;

      if (!Array.isArray(parsed.subjects) || !Array.isArray(parsed.tasks)) {
        showToast('error', 'Arquivo JSON inválido para importação.');
        return;
      }

      const embedded = parsed.embeddedAttachments ?? {};
      const restoredIds = new Set<string>();

      for (const [id, entry] of Object.entries(embedded)) {
        if (entry && typeof entry.dataUrl === 'string') {
          try {
            const blob = dataUrlToBlob(entry.dataUrl);
            await saveAttachmentBlob(id, entry.name, entry.type, blob);
            restoredIds.add(id);
          } catch {
            // Skip corrupted attachment
          }
        }
      }

      const nextTasks: StudyTask[] = parsed.tasks.map((t) => ({
        ...t,
        spentSeconds: typeof t.spentSeconds === 'number' ? t.spentSeconds : 0,
        tags: Array.isArray(t.tags) ? t.tags : [],
        notes: typeof t.notes === 'string' ? t.notes : '',
        attachments: Array.isArray(t.attachments)
          ? t.attachments.map((att) => ({
              ...att,
              hasLocalBlob: restoredIds.has(att.id) ? true : att.hasLocalBlob,
            }))
          : [],
      }));

      setActiveTimer(null);
      if (sessionUser) {
        setPendingSyncCount((c) => c + 1);
        try {
          const synced = await replaceUserStudyData(
            sessionUser.id,
            parsed.subjects,
            nextTasks
          );
          setSubjects(synced.subjects);
          setTasks(synced.tasks);
        } finally {
          setPendingSyncCount((c) => Math.max(0, c - 1));
        }
      } else {
        setSubjects(parsed.subjects);
        setTasks(nextTasks);
      }
      setSelectedSubjectId('all');
      setSelectedTaskId(null);
      showToast(
        'success',
        `Backup importado: ${nextTasks.length} tarefas e ${parsed.subjects.length} matérias.`
      );
    } catch {
      showToast('error', 'Não foi possível ler ou sincronizar o arquivo JSON selecionado.');
    }
  };

  const handleRequestResetSeed = () => {
    setConfirmState({
      title: 'Restaurar dados de exemplo?',
      description:
        'Suas tarefas, matérias e anexos atuais serão substituídos pelos dados iniciais de demonstração.',
      confirmLabel: 'Restaurar',
      danger: true,
      onConfirm: () => {
        void (async () => {
          setActiveTimer(null);
          await clearAllAttachmentBlobs();
          await seedSampleAttachmentBlobs();
          const freshSubjects = buildSeedSubjects();
          const freshTasks = buildSeedTasks();
          if (sessionUser) {
            setPendingSyncCount((c) => c + 1);
            try {
              const synced = await replaceUserStudyData(
                sessionUser.id,
                freshSubjects,
                freshTasks
              );
              setSubjects(synced.subjects);
              setTasks(synced.tasks);
              setSelectedTaskId(synced.tasks[0]?.id ?? null);
            } catch {
              showToast('error', 'Não foi possível restaurar os dados na nuvem.');
              return;
            } finally {
              setPendingSyncCount((c) => Math.max(0, c - 1));
            }
          } else {
            setSubjects(freshSubjects);
            setTasks(freshTasks);
            setSelectedTaskId(freshTasks[0]?.id ?? null);
          }
          setSelectedDate(getTodayKey());
          setSelectedSubjectId('all');
          setStatusFilter('todas');
          setSearchQuery('');
          setSearchScope('dia');
          showToast('success', 'Dados de exemplo restaurados.');
        })();
      },
    });
  };

  const handleExportReportCsv = (rows: ReportTaskRow[], periodLabel: string) => {
    const escapeCsv = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const header = [
      'Data',
      'Tarefa',
      'Matéria',
      'Prioridade',
      'Status',
      'Tempo Estimado (min)',
      'Tempo Real (min)',
      'Diferença (min)',
    ];
    const lines = rows.map((row) => [
      row.task.date,
      escapeCsv(row.task.title),
      escapeCsv(row.subjectName),
      PRIORITY_META[row.task.priority].label,
      row.task.completed ? 'Concluída' : 'Pendente',
      String(Math.round(row.estimatedMinutes)),
      String(Math.round(row.actualMinutes)),
      String(Math.round(row.diffMinutes)),
    ]);
    const csvContent =
      '\uFEFF' + [header.join(';'), ...lines.map((l) => l.join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = periodLabel
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    a.download = `relatorio-estudos-${slug || getTodayKey()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('success', 'Relatório exportado em CSV.');
  };

  const handleContinueLocal = () => {
    setGuestMode(true);
    try {
      sessionStorage.setItem(STORAGE_KEY_GUEST_MODE, '1');
    } catch {
      // Ignore
    }
    setSubjects(loadInitialSubjects());
    setTasks(loadInitialTasks());
  };

  const handleOpenAuth = () => {
    setGuestMode(false);
    try {
      sessionStorage.removeItem(STORAGE_KEY_GUEST_MODE);
    } catch {
      // Ignore
    }
  };

  const handleSignOut = async () => {
    if (activeTimer) {
      commitActiveTimer(activeTimer, false);
      setActiveTimer(null);
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSessionUser(null);
    setGuestMode(false);
    setSelectedTaskId(null);
    setMobileSidebarOpen(false);
    try {
      sessionStorage.removeItem(STORAGE_KEY_GUEST_MODE);
    } catch {
      // Ignore
    }
  };

  const openNewSubjectModal = () => {
    setEditingSubject(null);
    setSubjectModalOpen(true);
  };

  if (authLoading || (sessionUser && cloudLoading)) {
    return (
      <div className="min-h-dvh w-full flex flex-col items-center justify-center gap-3 bg-[#F8FAFC] dark:bg-[#0B0F17] text-slate-600 dark:text-slate-300">
        <Loader2 className="w-6 h-6 animate-spin text-[#3B5BDB] dark:text-[#6382FF]" />
        <p className="text-xs font-medium">
          {authLoading ? 'Verificando sessão...' : 'Carregando seu caderno da nuvem...'}
        </p>
      </div>
    );
  }

  if (isPasswordRecovery) {
    return (
      <AuthScreen
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        initialMode="reset_password"
        onContinueLocal={handleContinueLocal}
        onPasswordUpdated={() => {
          setIsPasswordRecovery(false);
          showToast('success', 'Senha alterada com sucesso!');
        }}
      />
    );
  }

  if (!sessionUser && !guestMode) {
    return (
      <AuthScreen
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onContinueLocal={handleContinueLocal}
      />
    );
  }

  const relativeLabel = getRelativeLabel(selectedDate);
  const topBreadcrumb =
    activeView === 'relatorios'
      ? `Relatórios${selectedSubject ? ` / ${selectedSubject.name}` : ''}`
      : `${relativeLabel ?? formatShortDate(selectedDate)}${
          selectedSubject ? ` / ${selectedSubject.name}` : ''
        }`;

  return (
    <div className="h-dvh w-full flex overflow-hidden bg-[#F8FAFC] dark:bg-[#0B0F17] text-[#0F172A] dark:text-[#F1F5F9]">
      {/* Left Sidebar */}
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        selectedDate={selectedDate}
        onSelectDate={(key) => setSelectedDate(key)}
        subjects={subjects}
        selectedSubjectId={selectedSubjectId}
        onSelectSubject={setSelectedSubjectId}
        tasks={tasks}
        onOpenNewSubject={openNewSubjectModal}
        onEditSubject={(subject) => {
          setEditingSubject(subject);
          setSubjectModalOpen(true);
        }}
        onDeleteSubject={handleRequestDeleteSubject}
        onExportBackup={() => void handleExportBackup()}
        onImportBackup={(file) => void handleImportBackup(file)}
        onResetSeed={handleRequestResetSeed}
        userEmail={sessionUser?.email ?? null}
        userName={userDisplayName || null}
        syncStatus={
          sessionUser
            ? pendingSyncCount > 0
              ? 'syncing'
              : 'cloud'
            : 'local'
        }
        onSignOut={sessionUser ? () => void handleSignOut() : undefined}
        onOpenAuth={!sessionUser ? handleOpenAuth : undefined}
        isMobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Center Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Bar */}
        <header className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#0F1522]/90 backdrop-blur-sm shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Abrir navegação"
              className="lg:hidden p-1.5 -ml-1 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="lg:hidden font-display font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
                Caderno
              </span>
              <span className="lg:hidden text-slate-300 dark:text-slate-600" aria-hidden="true">/</span>
              <span className="hidden sm:inline text-slate-600 dark:text-slate-300 font-medium truncate">
                {topBreadcrumb}
              </span>
            </div>

            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/70 shrink-0 ml-1">
              <button
                type="button"
                onClick={() => setActiveView('tarefas')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  activeView === 'tarefas'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Tarefas
              </button>
              <button
                type="button"
                onClick={() => setActiveView('relatorios')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  activeView === 'relatorios'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Relatórios
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Compact Active Timer Indicator (only shown when counting) */}
            {activeTimer && activeTimerTask && (
              <div className="flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-lg border border-[#3B5BDB]/35 dark:border-[#6382FF]/40 bg-[#EEF2FF] dark:bg-[#6382FF]/15 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(activeTimerTask.date);
                    setSelectedTaskId(activeTimerTask.id);
                  }}
                  title={`Abrir "${activeTimerTask.title}"`}
                  className="hidden md:inline max-w-[140px] truncate text-slate-700 dark:text-slate-200 font-medium hover:underline"
                >
                  {activeTimerTask.title}
                </button>
                <span className="font-mono font-semibold tabular-nums text-[#3B5BDB] dark:text-[#A5B8FF]">
                  {formatClock(timerElapsedSeconds)}
                </span>
                <button
                  type="button"
                  onClick={handleStopTimer}
                  aria-label="Parar cronômetro"
                  title="Parar e salvar tempo"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-medium transition-colors whitespace-nowrap"
                >
                  <Square className="w-2.5 h-2.5 fill-current" />
                  <span>Parar</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
              title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#3B5BDB] hover:bg-[#2F4BC4] dark:bg-[#6382FF] dark:hover:bg-[#7B96FF] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Nova tarefa</span>
              <span className="sm:hidden">Nova</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace or Reports Dashboard */}
        <main className="flex-1 overflow-y-auto">
          {activeView === 'relatorios' ? (
            <ReportsView
              tasks={tasks}
              subjects={subjects}
              selectedDate={selectedDate}
              selectedSubjectId={selectedSubjectId}
              activeTimer={activeTimer}
              timerElapsedSeconds={timerElapsedSeconds}
              theme={theme}
              onSelectDate={setSelectedDate}
              onSelectSubject={setSelectedSubjectId}
              onOpenTask={(task) => {
                setSelectedDate(task.date);
                setSelectedTaskId(task.id);
                setActiveView('tarefas');
              }}
              onExportCsv={handleExportReportCsv}
            />
          ) : (
            <TaskListView
              selectedDate={selectedDate}
              selectedSubjectId={selectedSubjectId}
              selectedSubject={selectedSubject}
              allDayTasks={allDayTasks}
              visibleTasks={visibleTasks}
              subjects={subjects}
              subjectsById={subjectsById}
              selectedTaskId={selectedTaskId}
              activeTimer={activeTimer}
              timerElapsedSeconds={timerElapsedSeconds}
              statusFilter={statusFilter}
              sortBy={sortBy}
              searchQuery={searchQuery}
              searchScope={searchScope}
              onStatusFilterChange={setStatusFilter}
              onSubjectFilterChange={setSelectedSubjectId}
              onSortChange={setSortBy}
              onSearchChange={setSearchQuery}
              onSearchScopeChange={setSearchScope}
              onClearFilters={() => {
                setStatusFilter('todas');
                setSearchQuery('');
                setSearchScope('dia');
                setSelectedSubjectId('all');
              }}
              onSelectTask={(id) => setSelectedTaskId(id)}
              onToggleTask={handleToggleTask}
              onStartTimer={handleStartTimer}
              onStopTimer={handleStopTimer}
              onQuickAdd={handleQuickAdd}
              onOpenNewTaskModal={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
              onOpenNewSubject={openNewSubjectModal}
              onEditTask={(task) => {
                setEditingTask(task);
                setTaskModalOpen(true);
              }}
              onDuplicateTask={handleDuplicateTask}
              onPostponeTask={handlePostponeTask}
              onDeleteTask={handleRequestDeleteTask}
            />
          )}
        </main>
      </div>

      {/* Right Task Inspector Panel (hidden during full-width Reports view) */}
      {activeView === 'tarefas' && selectedTask && (
        <TaskInspector
          task={selectedTask}
          subjects={subjects}
          isTimerRunning={activeTimer?.taskId === selectedTask.id}
          timerElapsedSeconds={timerElapsedSeconds}
          onStartTimer={handleStartTimer}
          onStopTimer={handleStopTimer}
          onResetSpentTime={handleResetSpentTime}
          onOpenNewSubject={openNewSubjectModal}
          onClose={() => setSelectedTaskId(null)}
          onUpdateTask={handleUpdateTask}
          onDuplicateTask={handleDuplicateTask}
          onPostponeTask={handlePostponeTask}
          onDeleteTask={handleRequestDeleteTask}
          onUploadFiles={(taskId, files) => void handleUploadFiles(taskId, files)}
          onPreviewAttachment={(att) => setPreviewAttachment(att)}
          onDownloadAttachment={(att) => void handleDownloadAttachment(att)}
          onRemoveAttachment={handleRemoveAttachment}
        />
      )}

      {/* Modals (SubjectModal placed after TaskFormModal so it stacks on top) */}
      <TaskFormModal
        open={taskModalOpen}
        defaultDate={selectedDate}
        defaultSubjectId={selectedSubjectId}
        editingTask={editingTask}
        subjects={subjects}
        onClose={() => setTaskModalOpen(false)}
        onOpenNewSubject={openNewSubjectModal}
        onSave={handleSaveTaskModal}
      />

      <SubjectModal
        open={subjectModalOpen}
        editingSubject={editingSubject}
        onClose={() => setSubjectModalOpen(false)}
        onSave={handleSaveSubject}
      />

      <AttachmentPreviewModal
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
        onDownload={(att) => void handleDownloadAttachment(att)}
        loadAttachmentBlob={resolveAttachmentBlob}
      />

      <ConfirmDialog
        open={confirmState !== null}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Confirmar'}
        danger={confirmState?.danger}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />

      {/* Toast stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-xs sm:max-w-sm pointer-events-none"
        >
          {toasts.map((toast) => {
            const Icon =
              toast.kind === 'success'
                ? CheckCircle2
                : toast.kind === 'error' || toast.kind === 'warning'
                  ? AlertCircle
                  : Info;
            const iconColor =
              toast.kind === 'success'
                ? 'text-emerald-500'
                : toast.kind === 'error'
                  ? 'text-red-500'
                  : toast.kind === 'warning'
                    ? 'text-amber-500'
                    : 'text-[#3B5BDB] dark:text-[#7B96FF]';
            return (
              <div
                key={toast.id}
                className="pointer-events-auto flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 shadow-lg text-xs text-slate-800 dark:text-slate-100 animate-panel-in"
              >
                <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
                <span className="flex-1 leading-relaxed">{toast.text}</span>
                <button
                  type="button"
                  onClick={() =>
                    setToasts((prev) => prev.filter((t) => t.id !== toast.id))
                  }
                  aria-label="Fechar aviso"
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
