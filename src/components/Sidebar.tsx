import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Download,
  HardDrive,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { StudyTask, Subject } from '../types/study';
import {
  WEEKDAYS_SHORT_PT,
  addDays,
  formatDuration,
  formatMonthYear,
  getCalendarDays,
  getLast7DaysKeys,
  getTodayKey,
  parseDateKey,
} from '../utils/dateUtils';

interface SidebarProps {
  activeView: 'tarefas' | 'relatorios';
  onSelectView: (view: 'tarefas' | 'relatorios') => void;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  subjects: Subject[];
  selectedSubjectId: string | 'all';
  onSelectSubject: (subjectId: string | 'all') => void;
  tasks: StudyTask[];
  onOpenNewSubject: () => void;
  onEditSubject: (subject: Subject) => void;
  onDeleteSubject: (subject: Subject) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onResetSeed: () => void;
  userEmail?: string | null;
  userName?: string | null;
  syncStatus?: 'cloud' | 'syncing' | 'local';
  onSignOut?: () => void;
  onOpenAuth?: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeView,
  onSelectView,
  selectedDate,
  onSelectDate,
  subjects,
  selectedSubjectId,
  onSelectSubject,
  tasks,
  onOpenNewSubject,
  onEditSubject,
  onDeleteSubject,
  onExportBackup,
  onImportBackup,
  onResetSeed,
  userEmail,
  userName,
  syncStatus = 'local',
  onSignOut,
  onOpenAuth,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const today = getTodayKey();
  const yesterday = addDays(today, -1);
  const tomorrow = addDays(today, 1);

  const selectedParsed = parseDateKey(selectedDate);
  const [viewYear, setViewYear] = useState(selectedParsed.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedParsed.getMonth());
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const calendarCells = useMemo(
    () => getCalendarDays(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  // Task counts by date for calendar dots
  const tasksByDate = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const t of tasks) {
      const entry = map.get(t.date) ?? { total: 0, done: 0 };
      entry.total += 1;
      if (t.completed) entry.done += 1;
      map.set(t.date, entry);
    }
    return map;
  }, [tasks]);

  // Task counts by subject for the selected date
  const dayCountsBySubject = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const t of tasks) {
      if (t.date !== selectedDate) continue;
      const entry = map.get(t.subjectId) ?? { total: 0, done: 0 };
      entry.total += 1;
      if (t.completed) entry.done += 1;
      map.set(t.subjectId, entry);
    }
    return map;
  }, [tasks, selectedDate]);

  const dayTotalCount = useMemo(
    () => tasks.filter((t) => t.date === selectedDate).length,
    [tasks, selectedDate]
  );

  // 7-day rolling progress overview anchored at today
  const weeklyStats = useMemo(() => {
    const keys = getLast7DaysKeys(today);
    const bars = keys.map((key) => {
      const dayTasks = tasks.filter((t) => t.date === key);
      const done = dayTasks.filter((t) => t.completed).length;
      const total = dayTasks.length;
      const seconds = dayTasks.reduce(
        (acc, t) => acc + Math.max(0, Math.floor(t.spentSeconds ?? 0)),
        0
      );
      const minutes = Math.floor(seconds / 60);
      const d = parseDateKey(key);
      return {
        key,
        label: WEEKDAYS_SHORT_PT[d.getDay()],
        done,
        total,
        minutes,
      };
    });
    const completedCount = bars.reduce((a, b) => a + b.done, 0);
    const totalCount = bars.reduce((a, b) => a + b.total, 0);
    const minutesDone = bars.reduce((a, b) => a + b.minutes, 0);
    const maxTotal = Math.max(1, ...bars.map((b) => b.total));
    return { bars, completedCount, totalCount, minutesDone, maxTotal };
  }, [tasks, today]);

  const handleJumpDate = (dateKey: string) => {
    onSelectDate(dateKey);
    const parsed = parseDateKey(dateKey);
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
    onCloseMobile();
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportBackup(file);
    }
    e.target.value = '';
  };

  const quickDays = [
    { label: 'Ontem', key: yesterday },
    { label: 'Hoje', key: today },
    { label: 'Amanhã', key: tomorrow },
  ];

  const content = (
    <aside className="flex flex-col h-full w-[272px] bg-[#FFFFFF] dark:bg-[#0F1522] border-r border-slate-200 dark:border-slate-800/80 select-none">
      {/* Brand header */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <span className="font-display text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
          Caderno
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar menu"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
        {/* Primary View Switch */}
        <nav aria-label="Seções" className="space-y-0.5">
          <button
            type="button"
            onClick={() => {
              onSelectView('tarefas');
              onCloseMobile();
            }}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors ${
              activeView === 'tarefas'
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <CheckSquare className="w-4 h-4 shrink-0" />
            <span>Tarefas diárias</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectView('relatorios');
              onCloseMobile();
            }}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors ${
              activeView === 'relatorios'
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span>Relatórios e gráficos</span>
          </button>
        </nav>

        {/* Quick day buttons */}
        <div>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/70">
            {quickDays.map((item) => {
              const isActive = selectedDate === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleJumpDate(item.key)}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Native date picker shortcut */}
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <label
              htmlFor="sidebar-date-input"
              className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap"
            >
              Ir para data
            </label>
            <input
              id="sidebar-date-input"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) handleJumpDate(e.target.value);
              }}
              className="text-xs font-mono tabular-nums px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 dark:focus:ring-[#6382FF]/40"
            />
          </div>
        </div>

        {/* Mini monthly calendar */}
        <div>
          <div className="flex items-center justify-between mb-2.5 px-1">
            <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
              {formatMonthYear(viewYear, viewMonth)}
            </span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Mês anterior"
                className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Próximo mês"
                className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-y-0.5 text-center mb-1">
            {WEEKDAYS_SHORT_PT.map((wd, i) => (
              <span
                key={i}
                className="text-[11px] font-medium text-slate-400 dark:text-slate-500 py-1"
              >
                {wd}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-0.5">
            {calendarCells.map((cell) => {
              const info = tasksByDate.get(cell.dateKey);
              const isSelected = cell.dateKey === selectedDate;
              const isToday = cell.dateKey === today;
              const allDone = info && info.total > 0 && info.done === info.total;
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => handleJumpDate(cell.dateKey)}
                  className={`relative h-8 w-full flex flex-col items-center justify-center rounded-md text-xs font-mono tabular-nums transition-colors ${
                    isSelected
                      ? 'bg-[#3B5BDB] dark:bg-[#6382FF] text-white font-semibold'
                      : isToday
                        ? 'bg-slate-100 dark:bg-slate-800 text-[#3B5BDB] dark:text-[#7B96FF] font-semibold hover:bg-slate-200/70 dark:hover:bg-slate-700/70'
                        : cell.inMonth
                          ? 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          : 'text-slate-300 dark:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <span>{cell.day}</span>
                  {info && info.total > 0 && (
                    <span
                      className={`mt-0.5 w-1 h-1 rounded-full ${
                        isSelected
                          ? 'bg-white/90'
                          : allDone
                            ? 'bg-emerald-500 dark:bg-emerald-400'
                            : 'bg-[#3B5BDB]/65 dark:bg-[#6382FF]/80'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hairline divider */}
        <div className="border-t border-slate-200/80 dark:border-slate-800/80" />

        {/* Subjects filter */}
        <div>
          <div className="flex items-center justify-between mb-2 px-1">
            <h2 className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
              Matérias
            </h2>
            <button
              type="button"
              onClick={onOpenNewSubject}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#3B5BDB] dark:text-[#7B96FF] hover:opacity-80 transition-opacity whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nova</span>
            </button>
          </div>

          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectSubject('all');
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-[13px] transition-colors ${
                selectedSubjectId === 'all'
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <span className="truncate">Todas as matérias</span>
              <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                {dayTotalCount}
              </span>
            </button>

            {subjects.map((subject) => {
              const counts = dayCountsBySubject.get(subject.id);
              const isActive = selectedSubjectId === subject.id;
              return (
                <div
                  key={subject.id}
                  className={`group flex items-center justify-between rounded-md px-2.5 py-1.5 transition-colors ${
                    isActive
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSubject(subject.id);
                      onCloseMobile();
                    }}
                    className="flex-1 flex items-center gap-2.5 min-w-0 text-left text-[13px]"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                      style={{ backgroundColor: subject.color }}
                    />
                    <span className="truncate">{subject.name}</span>
                  </button>

                  <div className="flex items-center gap-1 shrink-0 ml-2">
                    <div className="hidden group-hover:flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onEditSubject(subject)}
                        aria-label={`Editar ${subject.name}`}
                        className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSubject(subject)}
                        aria-label={`Excluir ${subject.name}`}
                        className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500 min-w-[20px] text-right">
                      {counts ? `${counts.done}/${counts.total}` : '0'}
                    </span>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={onOpenNewSubject}
              className="w-full mt-1 flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#3B5BDB] dark:hover:text-[#7B96FF] hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nova matéria</span>
            </button>
          </div>
        </div>

        {/* Hairline divider */}
        <div className="border-t border-slate-200/80 dark:border-slate-800/80" />

        {/* Weekly progress overview */}
        <div className="px-1">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
              Últimos 7 dias
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
              {formatDuration(weeklyStats.minutesDone)}
            </span>
          </div>

          <div className="flex items-end justify-between gap-1.5 h-16">
            {weeklyStats.bars.map((bar) => {
              const totalPct = Math.round((bar.total / weeklyStats.maxTotal) * 100);
              const donePct =
                bar.total > 0 ? Math.round((bar.done / bar.total) * 100) : 0;
              const isSelected = bar.key === selectedDate;
              return (
                <button
                  key={bar.key}
                  type="button"
                  onClick={() => handleJumpDate(bar.key)}
                  title={`${bar.done} de ${bar.total} concluídas (${formatDuration(bar.minutes)})`}
                  className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group"
                >
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[18px] rounded-[3px] overflow-hidden flex flex-col justify-end transition-colors ${
                        bar.total === 0
                          ? 'bg-slate-100 dark:bg-slate-800/70'
                          : 'bg-slate-200/90 dark:bg-slate-700/80'
                      }`}
                      style={{ height: bar.total === 0 ? '6px' : `${Math.max(18, totalPct)}%` }}
                    >
                      {bar.done > 0 && (
                        <div
                          className={`w-full rounded-[3px] ${
                            isSelected
                              ? 'bg-[#3B5BDB] dark:bg-[#6382FF]'
                              : 'bg-[#3B5BDB]/75 dark:bg-[#6382FF]/75 group-hover:bg-[#3B5BDB] dark:group-hover:bg-[#6382FF]'
                          }`}
                          style={{ height: `${donePct}%` }}
                        />
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-medium ${
                      isSelected
                        ? 'text-[#3B5BDB] dark:text-[#7B96FF] font-semibold'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {bar.label}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {weeklyStats.completedCount} de {weeklyStats.totalCount} tarefas concluídas na semana
          </p>
        </div>
      </div>

      {/* Footer account & backup actions */}
      <div className="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800/80 shrink-0 space-y-2.5">
        {userEmail ? (
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Cloud
                  className={`w-3.5 h-3.5 shrink-0 ${
                    syncStatus === 'syncing'
                      ? 'text-amber-500 animate-pulse'
                      : 'text-emerald-500'
                  }`}
                />
                <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                  {userName || userEmail}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {syncStatus === 'syncing' ? 'Sincronizando...' : userEmail}
              </p>
            </div>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                title="Sair da conta"
                aria-label="Sair da conta"
                className="p-1.5 rounded-md text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-white dark:hover:bg-slate-900 transition-colors shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left"
            >
              <div className="flex items-center gap-2 min-w-0">
                <HardDrive className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                    Modo local
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    Entrar para salvar na nuvem
                  </p>
                </div>
              </div>
              <LogIn className="w-3.5 h-3.5 text-[#3B5BDB] dark:text-[#7B96FF] shrink-0" />
            </button>
          )
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleFileChange}
          className="hidden"
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Importar</span>
          </button>
        </div>
        <button
          type="button"
          onClick={onResetSeed}
          className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300 transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Restaurar dados de exemplo</span>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block h-full shrink-0">{content}</div>

      {/* Mobile slide-over sidebar */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 dark:bg-black/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full animate-slide-in-left shadow-xl">
            {content}
          </div>
        </div>
      )}
    </>
  );
}
