import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Bold,
  CheckSquare,
  Code,
  Copy,
  Download,
  Eye,
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  Heading2,
  Italic,
  Link as LinkIcon,
  List,
  MessageSquarePlus,
  Paperclip,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  NOTE_TAGS,
  type AttachmentMeta,
  type NoteTag,
  type Priority,
  type StudyTask,
  type Subject,
} from '../types/study';
import {
  formatClock,
  formatFileSize,
  formatShortDate,
  formatSpentSeconds,
} from '../utils/dateUtils';
import { MarkdownPreview } from '../utils/markdown';

interface TaskInspectorProps {
  task: StudyTask;
  subjects: Subject[];
  isTimerRunning: boolean;
  timerElapsedSeconds: number;
  onStartTimer: (taskId: string) => void;
  onStopTimer: () => void;
  onResetSpentTime: (taskId: string) => void;
  onOpenNewSubject: () => void;
  onClose: () => void;
  onUpdateTask: (taskId: string, patch: Partial<StudyTask>) => void;
  onDuplicateTask: (task: StudyTask) => void;
  onPostponeTask: (task: StudyTask) => void;
  onDeleteTask: (task: StudyTask) => void;
  onUploadFiles: (taskId: string, files: FileList) => void;
  onPreviewAttachment: (attachment: AttachmentMeta) => void;
  onDownloadAttachment: (attachment: AttachmentMeta) => void;
  onRemoveAttachment: (taskId: string, attachmentId: string) => void;
}

function getFileIcon(att: AttachmentMeta) {
  if (att.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(att.name)) {
    return FileImage;
  }
  if (att.type === 'application/pdf' || /\.pdf$/i.test(att.name)) {
    return FileText;
  }
  if (/\.(csv|xlsx?|ods)$/i.test(att.name)) {
    return FileSpreadsheet;
  }
  if (att.type.startsWith('text/') || /\.(txt|md|doc|docx)$/i.test(att.name)) {
    return FileText;
  }
  return File;
}

export function TaskInspector({
  task,
  subjects,
  isTimerRunning,
  timerElapsedSeconds,
  onStartTimer,
  onStopTimer,
  onResetSpentTime,
  onOpenNewSubject,
  onClose,
  onUpdateTask,
  onDuplicateTask,
  onPostponeTask,
  onDeleteTask,
  onUploadFiles,
  onPreviewAttachment,
  onDownloadAttachment,
  onRemoveAttachment,
}: TaskInspectorProps) {
  const [noteMode, setNoteMode] = useState<'edit' | 'preview'>(
    task.notes.trim() ? 'preview' : 'edit'
  );
  const [isDragging, setIsDragging] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset note view mode smoothly when switching tasks
  React.useEffect(() => {
    setNoteMode(task.notes.trim() ? 'preview' : 'edit');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id]);

  const toggleTag = (tag: NoteTag) => {
    const exists = task.tags.includes(tag);
    const next = exists
      ? task.tags.filter((t) => t !== tag)
      : [...task.tags, tag];
    onUpdateTask(task.id, { tags: next });
  };

  const applyMarkdown = (prefix: string, suffix = '', placeholder = '') => {
    setNoteMode('edit');
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) {
        onUpdateTask(task.id, {
          notes: `${task.notes}${task.notes ? '\n' : ''}${prefix}${placeholder}${suffix}`,
        });
        return;
      }
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const selected = el.value.slice(start, end) || placeholder;
      const next =
        el.value.slice(0, start) +
        prefix +
        selected +
        suffix +
        el.value.slice(end);
      onUpdateTask(task.id, { notes: next });
      requestAnimationFrame(() => {
        el.focus();
        const cursorStart = start + prefix.length;
        el.setSelectionRange(cursorStart, cursorStart + selected.length);
      });
    });
  };

  const insertDoubtBlock = () => {
    const snippet = `\n\n## Dúvidas e erros para revisar\n- [ ] O que errei:\n- [ ] Ponto para revisar depois:\n`;
    const next = (task.notes.trimEnd() + snippet).trimStart();
    onUpdateTask(task.id, { notes: next });
    if (!task.tags.includes('Dúvida')) {
      onUpdateTask(task.id, { tags: [...task.tags, 'Dúvida'], notes: next });
    }
    setNoteMode('edit');
  };

  const handleToggleChecklistLine = (lineIndex: number) => {
    const lines = task.notes.split('\n');
    const line = lines[lineIndex];
    if (!line) return;
    if (/^(\s*[-*]\s)\[ \]/.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*[-*]\s)\[ \]/, '$1[x]');
    } else if (/^(\s*[-*]\s)\[[xX]\]/.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*[-*]\s)\[[xX]\]/, '$1[ ]');
    }
    onUpdateTask(task.id, { notes: lines.join('\n') });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(task.id, e.dataTransfer.files);
    }
  };

  const currentSubject = subjects.find((s) => s.id === task.subjectId);

  const panelBody = (
    <div className="flex flex-col h-full w-full xl:w-[400px] bg-white dark:bg-[#0F1522] border-l border-slate-200 dark:border-slate-800/80">
      {/* Header */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() =>
              onUpdateTask(task.id, {
                completed: !task.completed,
                completedAt: !task.completed ? new Date().toISOString() : undefined,
              })
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
              task.completed
                ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <span>{task.completed ? 'Concluída' : 'Marcar concluída'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!task.completed && (
            <button
              type="button"
              onClick={() => onPostponeTask(task)}
              title="Adiar para amanhã"
              aria-label="Adiar para amanhã"
              className="p-1.5 rounded-md text-slate-500 hover:text-[#3B5BDB] dark:text-slate-400 dark:hover:text-[#7B96FF] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDuplicateTask(task)}
            title="Duplicar tarefa"
            aria-label="Duplicar tarefa"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteTask(task)}
            title="Excluir tarefa"
            aria-label="Excluir tarefa"
            className="p-1.5 rounded-md text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel"
            className="p-1.5 ml-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Inspector Content */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
        {/* Editable Title */}
        <div>
          <label htmlFor="inspector-title" className="sr-only">
            Título da tarefa
          </label>
          <textarea
            id="inspector-title"
            rows={2}
            value={task.title}
            onChange={(e) => onUpdateTask(task.id, { title: e.target.value })}
            placeholder="Título da tarefa"
            className={`w-full resize-none bg-transparent font-display text-[17px] font-semibold leading-snug focus:outline-none rounded-md -mx-1 px-1 py-0.5 focus:bg-slate-50 dark:focus:bg-slate-800/50 transition-colors ${
              task.completed
                ? 'line-through text-slate-400 dark:text-slate-500'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          />
        </div>

        {/* Properties Grid */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="inspector-subject"
                className="text-slate-500 dark:text-slate-400"
              >
                Matéria
              </label>
              <button
                type="button"
                onClick={onOpenNewSubject}
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#3B5BDB] dark:text-[#7B96FF] hover:opacity-80 transition-opacity"
              >
                <Plus className="w-3 h-3" />
                <span>Nova</span>
              </button>
            </div>
            <div className="relative flex items-center">
              <span
                className="w-2 h-2 rounded-[2px] absolute left-2.5 pointer-events-none"
                style={{ backgroundColor: currentSubject?.color ?? '#64748B' }}
              />
              <select
                id="inspector-subject"
                value={task.subjectId}
                onChange={(e) =>
                  onUpdateTask(task.id, { subjectId: e.target.value })
                }
                className="w-full pl-6 pr-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="inspector-date"
              className="block text-slate-500 dark:text-slate-400 mb-1"
            >
              Data
            </label>
            <input
              id="inspector-date"
              type="date"
              value={task.date}
              onChange={(e) => {
                if (e.target.value) {
                  onUpdateTask(task.id, { date: e.target.value });
                }
              }}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30"
            />
          </div>

          <div className="col-span-2">
            <label
              htmlFor="inspector-priority"
              className="block text-slate-500 dark:text-slate-400 mb-1"
            >
              Prioridade
            </label>
            <select
              id="inspector-priority"
              value={task.priority}
              onChange={(e) =>
                onUpdateTask(task.id, { priority: e.target.value as Priority })
              }
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30"
            >
              <option value="baixa">Baixa</option>
              <option value="media">Média</option>
              <option value="alta">Alta</option>
            </select>
          </div>
        </div>

        {/* Hairline divider */}
        <div className="border-t border-slate-200/80 dark:border-slate-800/80" />

        {/* Study Time Section: Live Stopwatch + Manual Entry */}
        {(() => {
          const baseSpentSec = Math.max(0, Math.floor(task.spentSeconds ?? 0));
          const liveTotalSec = baseSpentSec + (isTimerRunning ? timerElapsedSeconds : 0);
          const manualSpentMinutes = Math.floor(baseSpentSec / 60);

          return (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                  Tempo de estudo
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {formatSpentSeconds(liveTotalSec)} / {task.estimatedMinutes} min
                </span>
              </div>

              {/* Stopwatch block */}
              <div
                className={`rounded-lg border px-3.5 py-3 flex items-center justify-between gap-3 transition-colors ${
                  isTimerRunning
                    ? 'border-[#3B5BDB]/50 dark:border-[#6382FF]/50 bg-[#EEF2FF]/70 dark:bg-[#6382FF]/12'
                    : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-mono text-xl font-semibold tabular-nums tracking-tight text-slate-900 dark:text-slate-100 leading-none">
                    {formatClock(liveTotalSec)}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {isTimerRunning
                      ? `Contando (+${formatClock(timerElapsedSeconds)} nesta sessão)`
                      : 'Clique em iniciar para cronometrar'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isTimerRunning ? (
                    <button
                      type="button"
                      onClick={onStopTimer}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Parar</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onStartTimer(task.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#3B5BDB] hover:bg-[#2F4BC4] dark:bg-[#6382FF] dark:hover:bg-[#7B96FF] text-white text-xs font-medium transition-colors whitespace-nowrap"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Iniciar</span>
                    </button>
                  )}

                  {baseSpentSec > 0 && !isTimerRunning && (
                    <button
                      type="button"
                      onClick={() => onResetSpentTime(task.id)}
                      title="Zerar tempo gasto"
                      aria-label="Zerar tempo gasto"
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Manual Inputs */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                <div>
                  <label
                    htmlFor="inspector-spent-minutes"
                    className="block text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Gasto manualmente (min)
                  </label>
                  <input
                    id="inspector-spent-minutes"
                    type="number"
                    min={0}
                    max={1440}
                    step={1}
                    disabled={isTimerRunning}
                    value={manualSpentMinutes}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(1440, parseInt(e.target.value, 10) || 0));
                      onUpdateTask(task.id, { spentSeconds: val * 60 });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums text-slate-800 dark:text-slate-200 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30"
                  />
                </div>

                <div>
                  <label
                    htmlFor="inspector-minutes"
                    className="block text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Estimado (min)
                  </label>
                  <input
                    id="inspector-minutes"
                    type="number"
                    min={5}
                    max={720}
                    step={5}
                    value={task.estimatedMinutes}
                    onChange={(e) =>
                      onUpdateTask(task.id, {
                        estimatedMinutes: Math.max(
                          5,
                          Math.min(720, parseInt(e.target.value, 10) || 5)
                        ),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30"
                  />
                </div>
              </div>
            </section>
          );
        })()}

        {/* Hairline divider */}
        <div className="border-t border-slate-200/80 dark:border-slate-800/80" />

        {/* Notes & Doubts Section */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
              Anotações e dúvidas
            </h2>
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-md bg-slate-100 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => setNoteMode('edit')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                  noteMode === 'edit'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Editar
              </button>
              <button
                type="button"
                onClick={() => setNoteMode('preview')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                  noteMode === 'preview'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Visualizar
              </button>
            </div>
          </div>

          {/* Quick tags selector */}
          <div className="flex flex-wrap gap-1.5">
            {NOTE_TAGS.map((tag) => {
              const active = task.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`px-2 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-[#3B5BDB]/10 dark:bg-[#6382FF]/20 border-[#3B5BDB]/35 dark:border-[#6382FF]/40 text-[#3B5BDB] dark:text-[#A5B8FF]'
                      : 'border-slate-200 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          {noteMode === 'edit' ? (
            <div className="rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 overflow-hidden focus-within:border-[#3B5BDB]/60 dark:focus-within:border-[#6382FF]/60 transition-colors">
              {/* Compact Markdown Toolbar */}
              <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                <button
                  type="button"
                  onClick={() => applyMarkdown('## ', '', 'Subtítulo')}
                  title="Título"
                  className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-700/60"
                >
                  <Heading2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyMarkdown('**', '**', 'negrito')}
                  title="Negrito"
                  className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-700/60"
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyMarkdown('*', '*', 'itálico')}
                  title="Itálico"
                  className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-700/60"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyMarkdown('- ', '', 'item')}
                  title="Lista"
                  className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-700/60"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyMarkdown('- [ ] ', '', 'revisar item')}
                  title="Checklist"
                  className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-700/60"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyMarkdown('`', '`', 'fórmula')}
                  title="Código / Fórmula"
                  className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-700/60"
                >
                  <Code className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyMarkdown('[texto](https://', ')', 'exemplo.com')}
                  title="Inserir link"
                  className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-700/60"
                >
                  <LinkIcon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={insertDoubtBlock}
                  title="Inserir bloco de dúvidas e erros"
                  className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[#3B5BDB] dark:text-[#7B96FF] hover:bg-[#3B5BDB]/10 dark:hover:bg-[#6382FF]/15 transition-colors whitespace-nowrap"
                >
                  <MessageSquarePlus className="w-3 h-3" />
                  <span>Bloco de dúvida</span>
                </button>
              </div>

              <textarea
                ref={textareaRef}
                rows={8}
                value={task.notes}
                onChange={(e) => onUpdateTask(task.id, { notes: e.target.value })}
                placeholder="Escreva resumos, fórmulas, links úteis e erros para revisar depois. Suporta Markdown básico (**negrito**, - lista, - [ ] checklist)..."
                className="w-full p-3 bg-transparent text-[13px] leading-relaxed text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none resize-y"
              />
            </div>
          ) : (
            <div
              onDoubleClick={() => setNoteMode('edit')}
              className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 p-3.5 min-h-[120px]"
            >
              <MarkdownPreview
                content={task.notes}
                onToggleCheckbox={handleToggleChecklistLine}
              />
            </div>
          )}
        </section>

        {/* Hairline divider */}
        <div className="border-t border-slate-200/80 dark:border-slate-800/80" />

        {/* File Attachments Section */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5 text-slate-400" />
              <span>Anexos</span>
              <span className="font-mono text-xs font-normal text-slate-400 tabular-nums">
                ({task.attachments.length})
              </span>
            </h2>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#3B5BDB] dark:text-[#7B96FF] hover:opacity-80 transition-opacity"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Anexar arquivo</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.svg,.txt,.md,.csv,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadFiles(task.id, e.target.files);
              }
              e.target.value = '';
            }}
            className="hidden"
          />

          {/* Drop zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`rounded-lg border border-dashed px-4 py-4 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-[#3B5BDB] bg-[#EEF2FF]/70 dark:border-[#6382FF] dark:bg-[#6382FF]/15'
                : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 bg-slate-50/50 dark:bg-slate-900/30'
            }`}
          >
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Arraste arquivos aqui ou clique para selecionar
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
              PDF, imagens (PNG/JPG/SVG), TXT, MD ou documentos · até 15 MB por arquivo
            </p>
          </div>

          {/* Attachments List */}
          {task.attachments.length > 0 && (
            <ul className="divide-y divide-slate-200/80 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 overflow-hidden">
              {task.attachments.map((att) => {
                const Icon = getFileIcon(att);
                return (
                  <li
                    key={att.id}
                    className="flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <Icon className="w-4 h-4 text-slate-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                        {att.name}
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                        {formatFileSize(att.size)} · {formatShortDate(att.addedAt.slice(0, 10))}
                        {!att.hasLocalBlob && ' · apenas referência'}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {att.hasLocalBlob && (
                        <>
                          <button
                            type="button"
                            onClick={() => onPreviewAttachment(att)}
                            title="Visualizar anexo"
                            aria-label={`Visualizar ${att.name}`}
                            className="p-1.5 rounded text-slate-400 hover:text-[#3B5BDB] dark:hover:text-[#7B96FF] hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadAttachment(att)}
                            title="Baixar anexo"
                            aria-label={`Baixar ${att.name}`}
                            className="p-1.5 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveAttachment(task.id, att.id)}
                        title="Remover anexo"
                        aria-label={`Remover ${att.name}`}
                        className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop right side panel */}
      <div className="hidden xl:block h-full shrink-0 animate-slide-in-right">
        {panelBody}
      </div>

      {/* Tablet / Mobile slide-over drawer */}
      <div className="fixed inset-0 z-40 xl:hidden flex justify-end">
        <div
          className="fixed inset-0 bg-slate-900/40 dark:bg-black/60 backdrop-blur-[1px]"
          onClick={onClose}
          aria-hidden="true"
        />
        <div className="relative z-10 w-full max-w-[440px] h-full shadow-2xl animate-slide-in-right">
          {panelBody}
        </div>
      </div>
    </>
  );
}
