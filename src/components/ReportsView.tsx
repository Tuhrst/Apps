import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
} from 'lucide-react';
import {
  PRIORITY_META,
  type ActiveTimer,
  type Priority,
  type StudyTask,
  type Subject,
} from '../types/study';
import {
  addDays,
  addMonths,
  formatHoursShort,
  formatLongDate,
  formatMonthYear,
  formatShortDate,
  formatSignedMinutes,
  formatWeekRange,
  getMonthKeys,
  getTodayKey,
  getWeekKeys,
  getWeekdayAbbr,
  parseDateKey,
} from '../utils/dateUtils';

export type ReportPeriod = 'diario' | 'semanal' | 'mensal';

interface ReportsViewProps {
  tasks: StudyTask[];
  subjects: Subject[];
  selectedDate: string;
  selectedSubjectId: string | 'all';
  activeTimer: ActiveTimer | null;
  timerElapsedSeconds: number;
  theme: 'light' | 'dark';
  onSelectDate: (dateKey: string) => void;
  onSelectSubject: (subjectId: string | 'all') => void;
  onOpenTask: (task: StudyTask) => void;
  onExportCsv: (rows: ReportTaskRow[], periodLabel: string) => void;
}

export interface ReportTaskRow {
  task: StudyTask;
  subjectName: string;
  subjectColor: string;
  estimatedMinutes: number;
  actualMinutes: number;
  diffMinutes: number;
}

function getTaskActualMinutes(
  task: StudyTask,
  activeTimer: ActiveTimer | null,
  timerElapsedSeconds: number
): number {
  const baseSec = Math.max(0, Math.floor(task.spentSeconds ?? 0));
  const liveSec = activeTimer?.taskId === task.id ? timerElapsedSeconds : 0;
  return (baseSec + liveSec) / 60;
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
  payload?: {
    fullLabel?: string;
    diff?: number;
  };
}

function TimeTooltip({
  active,
  payload,
  label,
  isDark,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
  isDark: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const fullLabel = payload[0]?.payload?.fullLabel || label;
  const estItem = payload.find((p) => p.dataKey === 'estimado');
  const realItem = payload.find((p) => p.dataKey === 'real');
  const diffItem = payload.find((p) => p.dataKey === 'diff');

  return (
    <div
      className={`rounded-lg border px-3 py-2 text-xs shadow-lg ${
        isDark
          ? 'bg-[#172033] border-slate-700 text-slate-100'
          : 'bg-white border-slate-200 text-slate-900'
      }`}
    >
      {fullLabel && (
        <p className="font-semibold mb-1.5 max-w-[220px] leading-snug">{fullLabel}</p>
      )}
      <div className="space-y-1 font-mono tabular-nums">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 font-sans text-slate-500 dark:text-slate-400">
              <span
                className="w-2 h-2 rounded-[2px] shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-medium">
              {entry.dataKey === 'diff'
                ? formatSignedMinutes(Number(entry.value ?? 0))
                : formatHoursShort(Number(entry.value ?? 0))}
            </span>
          </div>
        ))}
        {estItem && realItem && !diffItem && (
          <div className="pt-1 mt-1 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4">
            <span className="font-sans text-slate-500 dark:text-slate-400">Diferença</span>
            <span
              className={`font-semibold ${
                Number(realItem.value ?? 0) - Number(estItem.value ?? 0) > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {formatSignedMinutes(
                Number(realItem.value ?? 0) - Number(estItem.value ?? 0)
              )}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function ReportsView({
  tasks,
  subjects,
  selectedDate,
  selectedSubjectId,
  activeTimer,
  timerElapsedSeconds,
  theme,
  onSelectDate,
  onSelectSubject,
  onOpenTask,
  onExportCsv,
}: ReportsViewProps) {
  const [period, setPeriod] = useState<ReportPeriod>('semanal');
  const [grouping, setGrouping] = useState<'primary' | 'secondary'>('primary');

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#1F2937' : '#E2E8F0';
  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const estimatedBarColor = isDark ? '#475569' : '#CBD5E1';
  const actualBarColor = isDark ? '#6382FF' : '#3B5BDB';

  const subjectsById = useMemo(() => {
    const map = new Map<string, Subject>();
    for (const s of subjects) map.set(s.id, s);
    return map;
  }, [subjects]);

  // Period date keys & label
  const { dateKeys, periodLabel, periodShortTitle } = useMemo(() => {
    if (period === 'diario') {
      return {
        dateKeys: [selectedDate],
        periodLabel: formatLongDate(selectedDate),
        periodShortTitle: `Relatório diário`,
      };
    }
    if (period === 'semanal') {
      return {
        dateKeys: getWeekKeys(selectedDate),
        periodLabel: formatWeekRange(selectedDate),
        periodShortTitle: `Relatório semanal`,
      };
    }
    const parsed = parseDateKey(selectedDate);
    return {
      dateKeys: getMonthKeys(selectedDate),
      periodLabel: formatMonthYear(parsed.getFullYear(), parsed.getMonth()),
      periodShortTitle: `Relatório mensal`,
    };
  }, [period, selectedDate]);

  const dateKeySet = useMemo(() => new Set(dateKeys), [dateKeys]);

  // Filtered tasks inside period
  const periodRows = useMemo<ReportTaskRow[]>(() => {
    return tasks
      .filter((t) => {
        if (!dateKeySet.has(t.date)) return false;
        if (selectedSubjectId !== 'all' && t.subjectId !== selectedSubjectId) {
          return false;
        }
        return true;
      })
      .map((t) => {
        const sub = subjectsById.get(t.subjectId);
        const estimatedMinutes = t.estimatedMinutes;
        const actualMinutes = getTaskActualMinutes(
          t,
          activeTimer,
          timerElapsedSeconds
        );
        return {
          task: t,
          subjectName: sub?.name ?? 'Sem matéria',
          subjectColor: sub?.color ?? '#64748B',
          estimatedMinutes,
          actualMinutes,
          diffMinutes: actualMinutes - estimatedMinutes,
        };
      })
      .sort((a, b) => b.task.date.localeCompare(a.task.date));
  }, [
    tasks,
    dateKeySet,
    selectedSubjectId,
    subjectsById,
    activeTimer,
    timerElapsedSeconds,
  ]);

  // Summary KPIs
  const summary = useMemo(() => {
    const totalEst = periodRows.reduce((s, r) => s + r.estimatedMinutes, 0);
    const totalReal = periodRows.reduce((s, r) => s + r.actualMinutes, 0);
    const completed = periodRows.filter((r) => r.task.completed).length;
    const totalTasks = periodRows.length;
    const completionPct =
      totalTasks > 0 ? Math.round((completed / totalTasks) * 100) : 0;
    const ratioPct = totalEst > 0 ? Math.round((totalReal / totalEst) * 100) : 0;
    const diff = totalReal - totalEst;
    const activeDays = new Set(
      periodRows.filter((r) => r.actualMinutes > 0).map((r) => r.task.date)
    ).size;
    const avgPerDay = activeDays > 0 ? totalReal / activeDays : 0;

    return {
      totalEst,
      totalReal,
      completed,
      totalTasks,
      completionPct,
      ratioPct,
      diff,
      activeDays,
      avgPerDay,
    };
  }, [periodRows]);

  // Main Comparison Bar Chart data
  const comparisonData = useMemo(() => {
    if (period === 'diario') {
      if (grouping === 'secondary') {
        // Por matéria
        const map = new Map<string, { name: string; fullLabel: string; estimado: number; real: number }>();
        for (const r of periodRows) {
          const cur = map.get(r.task.subjectId) ?? {
            name: r.subjectName,
            fullLabel: r.subjectName,
            estimado: 0,
            real: 0,
          };
          cur.estimado += r.estimatedMinutes;
          cur.real += r.actualMinutes;
          map.set(r.task.subjectId, cur);
        }
        return Array.from(map.values()).map((d) => ({
          ...d,
          estimado: Math.round(d.estimado),
          real: Math.round(d.real),
          diff: Math.round(d.real - d.estimado),
        }));
      }
      // Por tarefa
      return periodRows.map((r) => ({
        name:
          r.task.title.length > 20
            ? `${r.task.title.slice(0, 18)}…`
            : r.task.title,
        fullLabel: r.task.title,
        estimado: Math.round(r.estimatedMinutes),
        real: Math.round(r.actualMinutes),
        diff: Math.round(r.diffMinutes),
      }));
    }

    if (period === 'semanal') {
      if (grouping === 'secondary') {
        // Por matéria
        const map = new Map<string, { name: string; fullLabel: string; estimado: number; real: number }>();
        for (const r of periodRows) {
          const cur = map.get(r.task.subjectId) ?? {
            name: r.subjectName,
            fullLabel: r.subjectName,
            estimado: 0,
            real: 0,
          };
          cur.estimado += r.estimatedMinutes;
          cur.real += r.actualMinutes;
          map.set(r.task.subjectId, cur);
        }
        return Array.from(map.values()).map((d) => ({
          ...d,
          estimado: Math.round(d.estimado),
          real: Math.round(d.real),
          diff: Math.round(d.real - d.estimado),
        }));
      }
      // Por dia da semana
      return dateKeys.map((key) => {
        const dayRows = periodRows.filter((r) => r.task.date === key);
        const est = dayRows.reduce((s, r) => s + r.estimatedMinutes, 0);
        const real = dayRows.reduce((s, r) => s + r.actualMinutes, 0);
        return {
          name: `${getWeekdayAbbr(key)} ${parseDateKey(key).getDate()}`,
          fullLabel: formatLongDate(key),
          estimado: Math.round(est),
          real: Math.round(real),
          diff: Math.round(real - est),
        };
      });
    }

    // Mensal
    if (grouping === 'secondary') {
      // Por semana do mês
      const chunks: string[][] = [];
      for (let i = 0; i < dateKeys.length; i += 7) {
        chunks.push(dateKeys.slice(i, i + 7));
      }
      return chunks.map((chunk, idx) => {
        const set = new Set(chunk);
        const rows = periodRows.filter((r) => set.has(r.task.date));
        const est = rows.reduce((s, r) => s + r.estimatedMinutes, 0);
        const real = rows.reduce((s, r) => s + r.actualMinutes, 0);
        const startDay = parseDateKey(chunk[0]).getDate();
        const endDay = parseDateKey(chunk[chunk.length - 1]).getDate();
        return {
          name: `Sem ${idx + 1}`,
          fullLabel: `Semana ${idx + 1} (dias ${startDay}–${endDay})`,
          estimado: Math.round(est),
          real: Math.round(real),
          diff: Math.round(real - est),
        };
      });
    }

    // Por dia do mês
    return dateKeys.map((key) => {
      const dayRows = periodRows.filter((r) => r.task.date === key);
      const est = dayRows.reduce((s, r) => s + r.estimatedMinutes, 0);
      const real = dayRows.reduce((s, r) => s + r.actualMinutes, 0);
      return {
        name: String(parseDateKey(key).getDate()),
        fullLabel: formatLongDate(key),
        estimado: Math.round(est),
        real: Math.round(real),
        diff: Math.round(real - est),
      };
    });
  }, [period, grouping, dateKeys, periodRows]);

  // Subject breakdown (Horizontal Bar + Donut + Completion bars)
  const subjectBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        color: string;
        estimado: number;
        real: number;
        total: number;
        done: number;
      }
    >();
    for (const r of periodRows) {
      const cur = map.get(r.task.subjectId) ?? {
        id: r.task.subjectId,
        name: r.subjectName,
        color: r.subjectColor,
        estimado: 0,
        real: 0,
        total: 0,
        done: 0,
      };
      cur.estimado += r.estimatedMinutes;
      cur.real += r.actualMinutes;
      cur.total += 1;
      if (r.task.completed) cur.done += 1;
      map.set(r.task.subjectId, cur);
    }
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        estimado: Math.round(item.estimado),
        real: Math.round(item.real),
        diff: Math.round(item.real - item.estimado),
        completionPct: item.total > 0 ? Math.round((item.done / item.total) * 100) : 0,
      }))
      .sort((a, b) => b.real - a.real || b.estimado - a.estimado);
  }, [periodRows]);

  const pieData = useMemo(
    () => subjectBreakdown.filter((s) => s.real > 0),
    [subjectBreakdown]
  );

  // Cumulative Area Chart (Estimado vs Real pace)
  const cumulativeData = useMemo(() => {
    let accEst = 0;
    let accReal = 0;

    if (period === 'diario') {
      return periodRows.map((r, i) => {
        accEst += r.estimatedMinutes;
        accReal += r.actualMinutes;
        return {
          name: `T${i + 1}`,
          fullLabel: r.task.title,
          estimado: Math.round(accEst),
          real: Math.round(accReal),
        };
      });
    }

    return dateKeys.map((key) => {
      const dayRows = periodRows.filter((r) => r.task.date === key);
      accEst += dayRows.reduce((s, r) => s + r.estimatedMinutes, 0);
      accReal += dayRows.reduce((s, r) => s + r.actualMinutes, 0);
      return {
        name:
          period === 'semanal'
            ? getWeekdayAbbr(key)
            : String(parseDateKey(key).getDate()),
        fullLabel: formatShortDate(key),
        estimado: Math.round(accEst),
        real: Math.round(accReal),
      };
    });
  }, [period, dateKeys, periodRows]);

  // Priority breakdown Bar Chart
  const priorityData = useMemo(() => {
    const order: Priority[] = ['alta', 'media', 'baixa'];
    return order.map((p) => {
      const rows = periodRows.filter((r) => r.task.priority === p);
      const est = rows.reduce((s, r) => s + r.estimatedMinutes, 0);
      const real = rows.reduce((s, r) => s + r.actualMinutes, 0);
      return {
        name: PRIORITY_META[p].label,
        fullLabel: `Prioridade ${PRIORITY_META[p].label.toLowerCase()}`,
        estimado: Math.round(est),
        real: Math.round(real),
        diff: Math.round(real - est),
      };
    });
  }, [periodRows]);

  // Deviation chart data (Real - Estimado)
  const deviationData = useMemo(() => {
    return comparisonData.filter((d) => d.estimado > 0 || d.real > 0);
  }, [comparisonData]);

  const handleStep = (delta: number) => {
    if (period === 'diario') {
      onSelectDate(addDays(selectedDate, delta));
    } else if (period === 'semanal') {
      onSelectDate(addDays(selectedDate, delta * 7));
    } else {
      onSelectDate(addMonths(selectedDate, delta));
    }
  };

  const primaryGroupLabel =
    period === 'diario' ? 'Por tarefa' : 'Por dia';
  const secondaryGroupLabel =
    period === 'mensal' ? 'Por semana' : 'Por matéria';

  const statusText =
    summary.totalEst === 0
      ? 'Sem estimativa'
      : summary.diff > 10
        ? `${formatSignedMinutes(summary.diff)} acima do previsto`
        : summary.diff < -10
          ? `${formatSignedMinutes(summary.diff)} abaixo do previsto`
          : 'Alinhado ao previsto';

  return (
    <div className="print-container max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
      {/* Header & Controls */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
            {periodShortTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {periodLabel}
            {selectedSubjectId !== 'all' && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="text-slate-700 dark:text-slate-200 font-medium">
                  {subjectsById.get(selectedSubjectId)?.name}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {/* Period Segmented Switch */}
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/70">
            {(
              [
                { id: 'diario', label: 'Diário' },
                { id: 'semanal', label: 'Semanal' },
                { id: 'mensal', label: 'Mensal' },
              ] as { id: ReportPeriod; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setPeriod(opt.id);
                  setGrouping('primary');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  period === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Prev / Today / Next */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="Período anterior"
              className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(getTodayKey())}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 border-x border-slate-200 dark:border-slate-800 transition-colors whitespace-nowrap"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="Próximo período"
              className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Subject Filter */}
          <select
            aria-label="Filtrar relatório por matéria"
            value={selectedSubjectId}
            onChange={(e) => onSelectSubject(e.target.value)}
            className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30"
          >
            <option value="all">Todas as matérias</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          {/* Export CSV & Print */}
          <button
            type="button"
            onClick={() => onExportCsv(periodRows, periodLabel)}
            disabled={periodRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir</span>
          </button>
        </div>
      </section>

      {/* KPI Strip (Single-elevation, hairline divided) */}
      <section className="print-avoid-break grid grid-cols-2 lg:grid-cols-4 gap-px rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-200/80 dark:bg-slate-800/80 overflow-hidden">
        <div className="p-4 sm:p-5 bg-white dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tempo real estudado
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
            {formatHoursShort(summary.totalReal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.activeDays > 0
              ? `Média de ${formatHoursShort(summary.avgPerDay)} / dia ativo`
              : 'Nenhum tempo registrado'}
          </p>
        </div>

        <div className="p-4 sm:p-5 bg-white dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tempo estimado
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
            {formatHoursShort(summary.totalEst)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.totalTasks} tarefa{summary.totalTasks === 1 ? '' : 's'} planejada{summary.totalTasks === 1 ? '' : 's'}
          </p>
        </div>

        <div className="p-4 sm:p-5 bg-white dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Real vs. estimado
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums tracking-tight text-[#3B5BDB] dark:text-[#7B96FF]">
            {summary.totalEst > 0 ? `${summary.ratioPct}%` : '—'}
          </p>
          <p
            className={`mt-1 text-xs font-medium ${
              summary.diff > 10
                ? 'text-amber-600 dark:text-amber-400'
                : summary.diff < -10
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {statusText}
          </p>
        </div>

        <div className="p-4 sm:p-5 bg-white dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tarefas concluídas
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
            {summary.completed}/{summary.totalTasks}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.completionPct}% de conclusão no período
          </p>
        </div>
      </section>

      {periodRows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700/80 px-6 py-16 text-center">
          <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Sem dados de estudo neste período
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Adicione tarefas ou use o cronômetro no período selecionado para visualizar os gráficos comparativos de tempo real versus tempo estimado.
          </p>
        </div>
      ) : (
        <>
          {/* Dashboard 1: Main Grouped Bar Chart — Real vs Estimado */}
          <section className="print-avoid-break rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Tempo real vs. tempo estimado
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Comparação em minutos entre o planejado e o tempo efetivamente estudado
                </p>
              </div>

              <div className="no-print inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/70 self-start">
                <button
                  type="button"
                  onClick={() => setGrouping('primary')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    grouping === 'primary'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {primaryGroupLabel}
                </button>
                <button
                  type="button"
                  onClick={() => setGrouping('secondary')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    grouping === 'secondary'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {secondaryGroupLabel}
                </button>
              </div>
            </div>

            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparisonData}
                  margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  barGap={4}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: gridColor }}
                    interval={period === 'mensal' && grouping === 'primary' ? 1 : 0}
                  />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `${v}m`}
                    width={46}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)' }}
                    content={<TimeTooltip isDark={isDark} />}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
                    iconType="square"
                    iconSize={8}
                  />
                  <Bar
                    dataKey="estimado"
                    name="Estimado"
                    fill={estimatedBarColor}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={36}
                  />
                  <Bar
                    dataKey="real"
                    name="Tempo real"
                    fill={actualBarColor}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Dashboard 2 & 3: Subject Horizontal Bars + Donut Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Horizontal Bar Chart by Subject */}
            <section className="print-avoid-break lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 flex flex-col">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Comparativo por matéria
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Onde você dedicou mais horas frente ao tempo planejado
                </p>
              </div>

              <div
                className="flex-1 min-h-[260px] w-full"
                style={{ minHeight: Math.max(240, subjectBreakdown.length * 46) }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={subjectBreakdown.map((s) => ({
                      ...s,
                      fullLabel: s.name,
                    }))}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                    barGap={3}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fill: axisColor, fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: gridColor }}
                      tickFormatter={(v) => `${v}m`}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      tick={{ fill: axisColor, fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                      width={96}
                    />
                    <Tooltip
                      cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)' }}
                      content={<TimeTooltip isDark={isDark} />}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                      iconType="square"
                      iconSize={8}
                    />
                    <Bar
                      dataKey="estimado"
                      name="Estimado"
                      fill={estimatedBarColor}
                      radius={[0, 4, 4, 0]}
                      barSize={12}
                    />
                    <Bar
                      dataKey="real"
                      name="Tempo real"
                      fill={actualBarColor}
                      radius={[0, 4, 4, 0]}
                      barSize={12}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Donut Chart — Distribution */}
            <section className="print-avoid-break lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 flex flex-col">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Distribuição das horas reais
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Proporção do tempo dedicado em cada matéria
                </p>
              </div>

              {pieData.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500 py-10">
                  Registre tempo gasto para exibir a distribuição.
                </div>
              ) : (
                <div className="flex-1 flex flex-col justify-between gap-4">
                  <div className="h-[190px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="real"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={80}
                          paddingAngle={2}
                          stroke="none"
                        >
                          {pieData.map((entry) => (
                            <Cell key={entry.id} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val: unknown) => [formatHoursShort(Number(val ?? 0)), 'Tempo real']}
                          contentStyle={{
                            backgroundColor: isDark ? '#172033' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                            borderRadius: '8px',
                            fontSize: '12px',
                            color: isDark ? '#F1F5F9' : '#0F172A',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                    {pieData.map((item) => {
                      const pct =
                        summary.totalReal > 0
                          ? Math.round((item.real / summary.totalReal) * 100)
                          : 0;
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="inline-flex items-center gap-2 min-w-0 text-slate-700 dark:text-slate-200">
                            <span
                              className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="truncate">{item.name}</span>
                          </span>
                          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                            {formatHoursShort(item.real)} · {pct}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Dashboard 4 & 5: Cumulative Pace Area Chart + Deviation & Priority */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Cumulative Area Chart */}
            <section className="print-avoid-break lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Evolução acumulada de horas
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Ritmo real acumulado comparado à meta estimada ao longo do período
                </p>
              </div>

              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={cumulativeData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="realAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={actualBarColor} stopOpacity={0.25} />
                        <stop offset="95%" stopColor={actualBarColor} stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: axisColor, fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: gridColor }}
                    />
                    <YAxis
                      tick={{ fill: axisColor, fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${v}m`}
                      width={46}
                    />
                    <Tooltip content={<TimeTooltip isDark={isDark} />} />
                    <Legend
                      wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                      iconType="line"
                    />
                    <Area
                      type="monotone"
                      dataKey="estimado"
                      name="Estimado acumulado"
                      stroke={isDark ? '#64748B' : '#94A3B8'}
                      strokeWidth={1.75}
                      strokeDasharray="4 4"
                      fill="transparent"
                    />
                    <Area
                      type="monotone"
                      dataKey="real"
                      name="Real acumulado"
                      stroke={actualBarColor}
                      strokeWidth={2}
                      fill="url(#realAreaGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Priority Bar Chart */}
            <section className="print-avoid-break lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Tempo por prioridade
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Comparativo entre tarefas de prioridade alta, média e baixa
                </p>
              </div>

              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={priorityData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                    barGap={4}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: axisColor, fontSize: 12 }}
                      tickLine={false}
                      axisLine={{ stroke: gridColor }}
                    />
                    <YAxis
                      tick={{ fill: axisColor, fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${v}m`}
                      width={44}
                    />
                    <Tooltip
                      cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)' }}
                      content={<TimeTooltip isDark={isDark} />}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                      iconType="square"
                      iconSize={8}
                    />
                    <Bar
                      dataKey="estimado"
                      name="Estimado"
                      fill={estimatedBarColor}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                    />
                    <Bar
                      dataKey="real"
                      name="Tempo real"
                      fill={actualBarColor}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Dashboard 6: Deviation Bar Chart (Real - Estimado) + Subject Completion */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <section className="print-avoid-break lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Desvio do planejamento (Real − Estimado)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Valores positivos indicam mais tempo que o previsto; negativos, menos tempo
                </p>
              </div>

              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={deviationData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: axisColor, fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: gridColor }}
                    />
                    <YAxis
                      tick={{ fill: axisColor, fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${v > 0 ? '+' : ''}${v}m`}
                      width={48}
                    />
                    <ReferenceLine y={0} stroke={isDark ? '#475569' : '#94A3B8'} />
                    <Tooltip
                      cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)' }}
                      content={<TimeTooltip isDark={isDark} />}
                    />
                    <Bar dataKey="diff" name="Diferença" radius={[3, 3, 3, 3]} maxBarSize={32}>
                      {deviationData.map((entry, idx) => (
                        <Cell
                          key={idx}
                          fill={
                            entry.diff > 0
                              ? isDark
                                ? '#F59E0B'
                                : '#D97706'
                              : isDark
                                ? '#10B981'
                                : '#059669'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Subject Completion Rate */}
            <section className="print-avoid-break lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Conclusão por matéria
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Percentual de tarefas finalizadas no período
                </p>
              </div>

              <div className="space-y-3.5">
                {subjectBreakdown.map((sub) => (
                  <div key={sub.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="inline-flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                          style={{ backgroundColor: sub.color }}
                        />
                        <span className="truncate">{sub.name}</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {sub.done}/{sub.total} · {sub.completionPct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${sub.completionPct}%`,
                          backgroundColor: sub.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Detailed Session Table */}
          <section className="print-avoid-break rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Detalhamento das sessões
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {periodRows.length} registro{periodRows.length === 1 ? '' : 's'} neste período · clique em uma linha para abrir a tarefa
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-800/80 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                    <th className="py-2.5 px-4 font-medium whitespace-nowrap">Data</th>
                    <th className="py-2.5 px-4 font-medium">Tarefa</th>
                    <th className="py-2.5 px-4 font-medium whitespace-nowrap">Matéria</th>
                    <th className="py-2.5 px-4 font-medium whitespace-nowrap">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right whitespace-nowrap">Estimado</th>
                    <th className="py-2.5 px-4 font-medium text-right whitespace-nowrap">Real</th>
                    <th className="py-2.5 px-4 font-medium text-right whitespace-nowrap">Diferença</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                  {periodRows.map((row) => (
                    <tr
                      key={row.task.id}
                      onClick={() => onOpenTask(row.task)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatShortDate(row.task.date)}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 max-w-[280px] truncate">
                        {row.task.title}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-[2px] shrink-0"
                            style={{ backgroundColor: row.subjectColor }}
                          />
                          {row.subjectName}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-slate-600 dark:text-slate-400">
                        {row.task.completed ? 'Concluída' : 'Pendente'}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatHoursShort(row.estimatedMinutes)}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-right font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatHoursShort(row.actualMinutes)}
                      </td>
                      <td
                        className={`py-2.5 px-4 font-mono tabular-nums text-right font-medium whitespace-nowrap ${
                          row.diffMinutes > 0.5
                            ? 'text-amber-600 dark:text-amber-400'
                            : row.diffMinutes < -0.5
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {formatSignedMinutes(row.diffMinutes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
