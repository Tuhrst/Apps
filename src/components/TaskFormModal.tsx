import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  NOTE_TAGS,
  type NoteTag,
  type Priority,
  type StudyTask,
  type Subject,
} from '../types/study';

interface TaskFormModalProps {
  open: boolean;
  defaultDate: string;
  defaultSubjectId?: string;
  editingTask: StudyTask | null;
  subjects: Subject[];
  onClose: () => void;
  onOpenNewSubject: () => void;
  onSave: (data: {
    id?: string;
    title: string;
    date: string;
    subjectId: string;
    priority: Priority;
    estimatedMinutes: number;
    spentMinutes: number;
    tags: NoteTag[];
    notes: string;
  }) => void;
}

export function TaskFormModal({
  open,
  defaultDate,
  defaultSubjectId,
  editingTask,
  subjects,
  onClose,
  onOpenNewSubject,
  onSave,
}: TaskFormModalProps) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [subjectId, setSubjectId] = useState('');
  const [priority, setPriority] = useState<Priority>('media');
  const [minutes, setMinutes] = useState('45');
  const [spentMinutes, setSpentMinutes] = useState('0');
  const [tags, setTags] = useState<NoteTag[]>([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDate(editingTask.date);
      setSubjectId(editingTask.subjectId);
      setPriority(editingTask.priority);
      setMinutes(String(editingTask.estimatedMinutes));
      setSpentMinutes(String(Math.floor((editingTask.spentSeconds ?? 0) / 60)));
      setTags(editingTask.tags);
      setNotes(editingTask.notes);
    } else {
      setTitle('');
      setDate(defaultDate);
      setSubjectId(
        defaultSubjectId && defaultSubjectId !== 'all'
          ? defaultSubjectId
          : subjects[0]?.id ?? ''
      );
      setPriority('media');
      setMinutes('45');
      setSpentMinutes('0');
      setTags([]);
      setNotes('');
    }
    setError('');
  }, [open, editingTask, defaultDate, defaultSubjectId]);

  // If a new subject is created while the modal is open, ensure valid selection
  useEffect(() => {
    if (!open) return;
    if (!subjectId && subjects[0]) {
      setSubjectId(subjects[0].id);
    }
  }, [open, subjects, subjectId]);

  if (!open) return null;

  const toggleTag = (tag: NoteTag) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Informe o título da tarefa.');
      return;
    }
    const parsedMinutes = Math.max(5, Math.min(720, parseInt(minutes, 10) || 30));
    const parsedSpent = Math.max(0, Math.min(1440, parseInt(spentMinutes, 10) || 0));
    onSave({
      id: editingTask?.id,
      title: trimmed,
      date: date || defaultDate,
      subjectId: subjectId || subjects[0]?.id || '',
      priority,
      estimatedMinutes: parsedMinutes,
      spentMinutes: parsedSpent,
      tags,
      notes,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-xl animate-panel-in max-h-[90vh] flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
          <h3
            id="task-modal-title"
            className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {editingTask ? 'Editar tarefa de estudo' : 'Nova tarefa de estudo'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div>
            <label
              htmlFor="task-title-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Título da tarefa
            </label>
            <input
              id="task-title-input"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ex.: Resolver lista de exercícios de Funções"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 dark:focus:ring-[#6382FF]/40"
            />
            {error && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{error}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="task-subject-select"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Matéria
                </label>
                <button
                  type="button"
                  onClick={onOpenNewSubject}
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#3B5BDB] dark:text-[#7B96FF] hover:opacity-80 transition-opacity"
                >
                  <Plus className="w-3 h-3" />
                  <span>Nova matéria</span>
                </button>
              </div>
              <select
                id="task-subject-select"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 dark:focus:ring-[#6382FF]/40"
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-date-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Data
              </label>
              <input
                id="task-date-input"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 dark:focus:ring-[#6382FF]/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-1">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Prioridade
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
                {(
                  [
                    { id: 'baixa', label: 'Baixa' },
                    { id: 'media', label: 'Média' },
                    { id: 'alta', label: 'Alta' },
                  ] as { id: Priority; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPriority(item.id)}
                    className={`py-1.5 text-[11px] font-medium rounded-md transition-colors ${
                      priority === item.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="task-minutes-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Estimado (min)
              </label>
              <input
                id="task-minutes-input"
                type="number"
                min={5}
                max={720}
                step={5}
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 dark:focus:ring-[#6382FF]/40"
              />
            </div>

            <div>
              <label
                htmlFor="task-spent-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Tempo gasto (min)
              </label>
              <input
                id="task-spent-input"
                type="number"
                min={0}
                max={1440}
                step={1}
                value={spentMinutes}
                onChange={(e) => setSpentMinutes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 dark:focus:ring-[#6382FF]/40"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Etiquetas rápidas (opcional)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {NOTE_TAGS.map((tag) => {
                const active = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#3B5BDB]/10 dark:bg-[#6382FF]/20 border-[#3B5BDB]/40 dark:border-[#6382FF]/40 text-[#3B5BDB] dark:text-[#A5B8FF]'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="task-notes-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Anotações iniciais (aceita Markdown)
            </label>
            <textarea
              id="task-notes-input"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Resumo rápido, tópicos principais, links ou dúvidas..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 dark:focus:ring-[#6382FF]/40 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#3B5BDB] hover:bg-[#2F4BC4] dark:bg-[#6382FF] dark:hover:bg-[#7B96FF] text-white transition-colors"
            >
              {editingTask ? 'Salvar tarefa' : 'Adicionar tarefa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
