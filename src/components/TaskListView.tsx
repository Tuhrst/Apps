import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  FileText,
  Paperclip,
  Pencil,
  Play,
  Plus,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  PRIORITY_META,
  type ActiveTimer,
  type Priority,
  type SearchScope,
  type SortOption,
  type StudyTask,
  type Subject,
  type TaskStatusFilter,
} from '../types/study';
import {
  formatClock,
  formatDuration,
  formatLongDate,
  formatShortDate,
  formatSpentSeconds,
  getRelativeLabel,
} from '../utils/dateUtils';

interface TaskListViewProps {
  selectedDate: string;
  selectedSubjectId: string | 'all';
  selectedSubject: Subject | null;
  allDayTasks: StudyTask[];
  visibleTasks: StudyTask[];
  subjects: Subject[];
  subjectsById: Map<string, Subject>;
  selectedTaskId: string | null;
  activeTimer: ActiveTimer | null;
  timerElapsedSeconds: number;
  statusFilter: TaskStatusFilter;
  sortBy: SortOption;
  searchQuery: string;
  searchScope: SearchScope;
  onStatusFilterChange: (filter: TaskStatusFilter) => void;
  onSubjectFilterChange: (subjectId: string | 'all') => void;
  onSortChange: (sort: SortOption) => void;
  onSearchChange: (q: string) => void;
  onSearchScopeChange: (scope: SearchScope) => void;
  onClearFilters: () => void;
  onSelectTask: (taskId: string) => void;
  onToggleTask: (taskId: string) => void;
  onStartTimer: (taskId: string) => void;
  onStopTimer: () => void;
  onQuickAdd: (payload: {
    title: string;
    subjectId: string;
    priority: Priority;
    estimatedMinutes: number;
  }) => void;
  onOpenNewTaskModal: () => void;
  onOpenNewSubject: () => void;
  onEditTask: (task: StudyTask) => void;
  onDuplicateTask: (task: StudyTask) => void;
  onPostponeTask: (task: StudyTask) => void;
  onDeleteTask: (task: StudyTask) => void;
}

export function TaskListView({
  selectedDate,
  selectedSubjectId,
  selectedSubject,
  allDayTasks,
  visibleTasks,
  subjects,
  subjectsById,
  selectedTaskId,
  activeTimer,
  timerElapsedSeconds,
  statusFilter,
  sortBy,
  searchQuery,
  searchScope,
  onStatusFilterChange,
  onSubjectFilterChange,
  onSortChange,
  onSearchChange,
  onSearchScopeChange,
  onClearFilters,
  onSelectTask,
  onToggleTask,
  onStartTimer,
  onStopTimer,
  onQuickAdd,
  onOpenNewTaskModal,
  onOpenNewSubject,
  onEditTask,
  onDuplicateTask,
  onPostponeTask,
  onDeleteTask,
}: TaskListViewProps) {
  const [quickTitle, setQuickTitle] = useState('');
  const [quickSubjectId, setQuickSubjectId] = useState('');
  const [quickPriority, setQuickPriority] = useState<Priority>('media');
  const [quickMinutes, setQuickMinutes] = useState('45');

  const relativeLabel = getRelativeLabel(selectedDate);
  const longDate = formatLongDate(selectedDate);

  // Daily progress based on all tasks scheduled for the selected date (or filtered subject)
  const totalCount = allDayTasks.length;
  const doneCount = allDayTasks.filter((t) => t.completed).length;
  const percentage =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  const totalEstimatedMinutes = allDayTasks.reduce(
    (sum, t) => sum + t.estimatedMinutes,
    0
  );
  const totalSpentSeconds = allDayTasks.reduce((sum, t) => {
    const base = Math.max(0, Math.floor(t.spentSeconds ?? 0));
    const live = activeTimer?.taskId === t.id ? timerElapsedSeconds : 0;
    return sum + base + live;
  }, 0);

  const effectiveQuickSubject =
    (quickSubjectId && subjectsById.has(quickSubjectId) ? quickSubjectId : '') ||
    selectedSubject?.id ||
    subjects[0]?.id ||
    '';

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    onQuickAdd({
      title: trimmed,
      subjectId: effectiveQuickSubject,
      priority: quickPriority,
      estimatedMinutes: Math.max(5, Math.min(720, parseInt(quickMinutes, 10) || 30)),
    });
    setQuickTitle('');
  };

  const isGlobalSearch = searchScope === 'todos' && searchQuery.trim().length > 0;

  const hasActiveFilters =
    statusFilter !== 'todas' ||
    searchQuery.trim().length > 0 ||
    selectedSubject !== null;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-5">
      {/* Day Heading & Daily Progress */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
              {relativeLabel ? relativeLabel : longDate}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {relativeLabel ? longDate : 'Rotina de estudos'}
              {selectedSubject && (
                <>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="text-slate-700 dark:text-slate-200 font-medium">
                    {selectedSubject.name}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-baseline gap-2 text-sm tabular-nums">
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              {doneCount} de {totalCount}
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              concluídas
            </span>
            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-[#3B5BDB] dark:text-[#7B96FF]">
              {percentage}%
            </span>
          </div>
        </div>

        {/* Slim Progress Bar */}
        <div className="space-y-2">
          <div className="h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ease-out ${
                totalCount > 0 && doneCount === totalCount
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : 'bg-[#3B5BDB] dark:bg-[#6382FF]'
              }`}
              style={{ width: `${percentage}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              {totalCount === 0
                ? 'Nenhuma sessão planejada para este dia'
                : doneCount === totalCount
                  ? 'Meta diária concluída'
                  : `${totalCount - doneCount} tarefa${totalCount - doneCount === 1 ? '' : 's'} pendente${totalCount - doneCount === 1 ? '' : 's'}`}
            </span>
            <span className="font-mono">
              {formatSpentSeconds(totalSpentSeconds)} gastos · {formatDuration(totalEstimatedMinutes)} est.
            </span>
          </div>
        </div>
      </section>

      {/* Quick Add Inline Bar */}
      <form
        onSubmit={handleQuickSubmit}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-2.5 sm:p-3 focus-within:border-[#3B5BDB]/60 dark:focus-within:border-[#6382FF]/60 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <Plus className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Adicionar tarefa rápida de estudo e pressionar Enter..."
            className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none py-1"
          />
          <button
            type="submit"
            disabled={!quickTitle.trim()}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#3B5BDB] hover:bg-[#2F4BC4] dark:bg-[#6382FF] dark:hover:bg-[#7B96FF] text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            Adicionar
          </button>
        </div>

        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Matéria"
            value={effectiveQuickSubject}
            onChange={(e) => setQuickSubjectId(e.target.value)}
            className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Prioridade"
            value={quickPriority}
            onChange={(e) => setQuickPriority(e.target.value as Priority)}
            className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30"
          >
            <option value="baixa">Prioridade baixa</option>
            <option value="media">Prioridade média</option>
            <option value="alta">Prioridade alta</option>
          </select>

          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60">
            <input
              type="number"
              min={5}
              max={720}
              step={5}
              aria-label="Tempo estimado em minutos"
              value={quickMinutes}
              onChange={(e) => setQuickMinutes(e.target.value)}
              className="w-10 bg-transparent font-mono tabular-nums text-slate-700 dark:text-slate-200 focus:outline-none text-right"
            />
            <span className="text-slate-500 dark:text-slate-400">min est.</span>
          </div>

          <button
            type="button"
            onClick={onOpenNewTaskModal}
            className="ml-auto text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 transition-colors whitespace-nowrap"
          >
            Formulário completo
          </button>
        </div>
      </form>

      {/* Dedicated Title Search Bar + Scope Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Pesquisar tarefa por título..."
            aria-label="Pesquisar tarefa por título"
            className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 dark:focus:ring-[#6382FF]/40"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpar pesquisa"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/70 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => onSearchScopeChange('dia')}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              searchScope === 'dia'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Neste dia
          </button>
          <button
            type="button"
            onClick={() => onSearchScopeChange('todos')}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              searchScope === 'todos'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Todos os dias
          </button>
        </div>
      </div>

      {/* Status, Subject Filter & Sort Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/70">
          {(
            [
              { id: 'todas', label: 'Todas' },
              { id: 'pendentes', label: 'Pendentes' },
              { id: 'concluidas', label: 'Concluídas' },
            ] as { id: TaskStatusFilter; label: string }[]
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onStatusFilterChange(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por matéria"
            value={selectedSubjectId}
            onChange={(e) => onSubjectFilterChange(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30"
          >
            <option value="all">Todas as matérias</option>
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenNewSubject}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs font-medium text-[#3B5BDB] dark:text-[#7B96FF] hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova matéria</span>
          </button>

          <select
            aria-label="Ordenar tarefas"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30"
          >
            <option value="ordem">Ordem padrão</option>
            <option value="prioridade">Prioridade</option>
            <option value="tempo">Tempo gasto</option>
            <option value="materia">Matéria</option>
          </select>
        </div>
      </div>

      {/* Global Search feedback line */}
      {isGlobalSearch && (
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Mostrando {visibleTasks.length} resultado{visibleTasks.length === 1 ? '' : 's'} em todos os dias para &ldquo;{searchQuery.trim()}&rdquo;
        </p>
      )}

      {/* Task List */}
      {visibleTasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700/80 px-6 py-12 text-center">
          <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {totalCount === 0 && !isGlobalSearch
              ? 'Nenhuma tarefa cadastrada para este dia'
              : 'Nenhuma tarefa encontrada'}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            {totalCount === 0 && !isGlobalSearch
              ? 'Use a barra rápida acima ou crie uma sessão completa com anotações e anexos.'
              : 'Tente pesquisar outro título, mudar para "Todos os dias" ou limpar os filtros.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-2">
            {hasActiveFilters && (totalCount > 0 || isGlobalSearch) && (
              <button
                type="button"
                onClick={onClearFilters}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Limpar filtros
              </button>
            )}
            <button
              type="button"
              onClick={onOpenNewTaskModal}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#3B5BDB] hover:bg-[#2F4BC4] dark:bg-[#6382FF] dark:hover:bg-[#7B96FF] text-white transition-colors"
            >
              Criar primeira tarefa
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-200/80 dark:divide-slate-800/80 overflow-hidden">
          {visibleTasks.map((task) => {
            const subject = subjectsById.get(task.subjectId);
            const priority = PRIORITY_META[task.priority];
            const isSelected = task.id === selectedTaskId;
            const isRunning = activeTimer?.taskId === task.id;
            const baseSpentSec = Math.max(0, Math.floor(task.spentSeconds ?? 0));
            const displaySpentSec = baseSpentSec + (isRunning ? timerElapsedSeconds : 0);
            const hasNotes = task.notes.trim().length > 0;
            const attCount = task.attachments.length;

            return (
              <div
                key={task.id}
                onClick={() => onSelectTask(task.id)}
                className={`group relative flex items-start gap-3.5 px-4 sm:px-5 py-3.5 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#EEF2FF]/75 dark:bg-[#6382FF]/10'
                    : isRunning
                      ? 'bg-[#EEF2FF]/45 dark:bg-[#6382FF]/8'
                      : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/40'
                }`}
              >
                {/* Checkbox */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleTask(task.id);
                  }}
                  aria-label={
                    task.completed
                      ? `Marcar "${task.title}" como pendente`
                      : `Marcar "${task.title}" como concluída`
                  }
                  className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B5BDB]/50 ${
                    task.completed
                      ? 'bg-emerald-600 border-emerald-600 dark:bg-emerald-500 dark:border-emerald-500 text-white'
                      : 'border-slate-300 dark:border-slate-600 hover:border-[#3B5BDB] dark:hover:border-[#6382FF] bg-white dark:bg-slate-900'
                  }`}
                >
                  {task.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                </button>

                {/* Main Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <p
                      className={`text-[14px] leading-snug font-medium transition-colors break-words ${
                        task.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {task.title}
                    </p>
                  </div>

                  {/* Clean unboxed metadata separated by typographic dots */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    {isGlobalSearch && (
                      <>
                        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {getRelativeLabel(task.date) ?? formatShortDate(task.date)}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                      </>
                    )}

                    <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-medium">
                      <span
                        className="w-2 h-2 rounded-[2px] shrink-0"
                        style={{ backgroundColor: subject?.color ?? '#64748B' }}
                      />
                      <span>{subject?.name ?? 'Sem matéria'}</span>
                    </span>

                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>

                    <span className={`inline-flex items-center gap-1 ${priority.textClass}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${priority.dotClass}`} />
                      <span>{priority.label}</span>
                    </span>

                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>

                    <span
                      className={`font-mono tabular-nums ${
                        isRunning
                          ? 'text-[#3B5BDB] dark:text-[#7B96FF] font-semibold'
                          : ''
                      }`}
                    >
                      {isRunning
                        ? formatClock(displaySpentSec)
                        : displaySpentSec > 0
                          ? `${formatSpentSeconds(displaySpentSec)} / ${formatDuration(task.estimatedMinutes)}`
                          : `${formatDuration(task.estimatedMinutes)} est.`}
                    </span>

                    {hasNotes && (
                      <>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <FileText className="w-3 h-3" />
                          <span>Nota</span>
                        </span>
                      </>
                    )}

                    {attCount > 0 && (
                      <>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Paperclip className="w-3 h-3" />
                          <span>
                            {attCount} anexo{attCount === 1 ? '' : 's'}
                          </span>
                        </span>
                      </>
                    )}

                    {task.tags.length > 0 && (
                      <>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {task.tags.join(', ')}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline Timer + Row Actions */}
                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => (isRunning ? onStopTimer() : onStartTimer(task.id))}
                    title={isRunning ? 'Parar e salvar tempo' : 'Iniciar cronômetro'}
                    aria-label={isRunning ? 'Parar e salvar tempo' : 'Iniciar cronômetro'}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                      isRunning
                        ? 'bg-red-600 hover:bg-red-700 text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-[#3B5BDB] dark:hover:text-[#7B96FF] hover:bg-slate-200/70 dark:hover:bg-slate-700/70 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                    }`}
                  >
                    {isRunning ? (
                      <>
                        <Square className="w-2.5 h-2.5 fill-current" />
                        <span className="font-mono tabular-nums">{formatClock(timerElapsedSeconds)}</span>
                      </>
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                    {!task.completed && (
                      <button
                        type="button"
                        onClick={() => onPostponeTask(task)}
                        title="Adiar para amanhã"
                        aria-label="Adiar para amanhã"
                        className="p-1.5 rounded-md text-slate-400 hover:text-[#3B5BDB] dark:hover:text-[#7B96FF] hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      title="Editar tarefa"
                      aria-label="Editar tarefa"
                      className="hidden sm:inline-flex p-1.5 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateTask(task)}
                      title="Duplicar tarefa"
                      aria-label="Duplicar tarefa"
                      className="hidden sm:inline-flex p-1.5 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task)}
                      title="Excluir tarefa"
                      aria-label="Excluir tarefa"
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
