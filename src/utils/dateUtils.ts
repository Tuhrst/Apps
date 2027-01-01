const MONTHS_PT = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

const MONTHS_SHORT_PT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];

const WEEKDAYS_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

export const WEEKDAYS_SHORT_PT = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function addDays(dateKey: string, delta: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + delta);
  return toDateKey(date);
}

export function getRelativeLabel(dateKey: string): string | null {
  const today = getTodayKey();
  if (dateKey === today) return 'Hoje';
  if (dateKey === addDays(today, -1)) return 'Ontem';
  if (dateKey === addDays(today, 1)) return 'Amanhã';
  return null;
}

export function formatLongDate(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const weekday = WEEKDAYS_PT[date.getDay()];
  const day = date.getDate();
  const month = MONTHS_PT[date.getMonth()];
  return `${weekday}, ${day} de ${month}`;
}

export function formatShortDate(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return `${date.getDate()} de ${MONTHS_SHORT_PT[date.getMonth()]}`;
}

export function formatMonthYear(year: number, monthIndex: number): string {
  const month = MONTHS_PT[monthIndex];
  return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${year}`;
}

export function getCalendarDays(
  year: number,
  monthIndex: number
): { dateKey: string; day: number; inMonth: boolean }[] {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0);
  const startWeekday = firstOfMonth.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, monthIndex, 0).getDate();

  const cells: { dateKey: string; day: number; inMonth: boolean }[] = [];

  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = daysInPrevMonth - i;
    const prevDate = new Date(year, monthIndex - 1, d, 12, 0, 0);
    cells.push({ dateKey: toDateKey(prevDate), day: d, inMonth: false });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const curDate = new Date(year, monthIndex, d, 12, 0, 0);
    cells.push({ dateKey: toDateKey(curDate), day: d, inMonth: true });
  }

  const remainder = cells.length % 7;
  if (remainder > 0) {
    const needed = 7 - remainder;
    for (let d = 1; d <= needed; d++) {
      const nextDate = new Date(year, monthIndex + 1, d, 12, 0, 0);
      cells.push({ dateKey: toDateKey(nextDate), day: d, inMonth: false });
    }
  }

  return cells;
}

export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe} min`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatSpentSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe === 0) return '0 min';
  if (safe < 60) return `${safe}s`;
  const minutes = Math.floor(safe / 60);
  return formatDuration(minutes);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb < 10 ? kb.toFixed(1).replace('.', ',') : Math.round(kb)} KB`;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1).replace('.', ',')} MB`;
}

export function getLast7DaysKeys(anchorDateKey: string): string[] {
  const keys: string[] = [];
  for (let i = 6; i >= 0; i--) {
    keys.push(addDays(anchorDateKey, -i));
  }
  return keys;
}

const WEEKDAYS_ABBR_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function getWeekdayAbbr(dateKey: string): string {
  return WEEKDAYS_ABBR_PT[parseDateKey(dateKey).getDay()];
}

/** Retorna os 7 dias (segunda a domingo) da semana que contém dateKey */
export function getWeekKeys(dateKey: string): string[] {
  const d = parseDateKey(dateKey);
  const dayOfWeek = d.getDay(); // 0 = Sun, 1 = Mon...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = addDays(dateKey, diffToMonday);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function formatWeekRange(dateKey: string): string {
  const keys = getWeekKeys(dateKey);
  const start = parseDateKey(keys[0]);
  const end = parseDateKey(keys[6]);
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()}–${end.getDate()} de ${MONTHS_PT[end.getMonth()]} ${end.getFullYear()}`;
  }
  return `${start.getDate()} de ${MONTHS_SHORT_PT[start.getMonth()]} – ${end.getDate()} de ${MONTHS_SHORT_PT[end.getMonth()]} ${end.getFullYear()}`;
}

export function addMonths(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  const target = new Date(d.getFullYear(), d.getMonth() + delta, 1, 12, 0, 0);
  return toDateKey(target);
}

export function getMonthKeys(dateKey: string): string[] {
  const d = parseDateKey(dateKey);
  const year = d.getFullYear();
  const month = d.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, i) =>
    toDateKey(new Date(year, month, i + 1, 12, 0, 0))
  );
}

export function formatHoursShort(minutes: number): string {
  if (minutes <= 0) return '0 min';
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded} min`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}min`;
}

export function formatSignedMinutes(diffMinutes: number): string {
  const rounded = Math.round(diffMinutes);
  if (rounded === 0) return '0 min';
  const abs = Math.abs(rounded);
  const label = formatHoursShort(abs);
  return rounded > 0 ? `+${label}` : `-${label}`;
}
