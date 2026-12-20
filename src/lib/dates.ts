import type { KtpTopic } from '../types';

export const WEEKDAYS_SHORT: { value: number; label: string }[] = [
  { value: 1, label: 'Пн' },
  { value: 2, label: 'Вт' },
  { value: 3, label: 'Ср' },
  { value: 4, label: 'Чт' },
  { value: 5, label: 'Пт' },
  { value: 6, label: 'Сб' },
  { value: 7, label: 'Вс' },
];

export const WEEKDAYS_FULL = [
  'Воскресенье',
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
];

const MONTHS_GENITIVE = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const MONTHS_NOMINATIVE = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function todayIso(): string {
  return toIsoDate(new Date());
}

export function formatRuDate(iso: string, includeYear = false): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = parseIsoDate(iso);
  const base = `${d.getDate()} ${MONTHS_GENITIVE[d.getMonth()]}`;
  return includeYear ? `${base} ${d.getFullYear()}` : base;
}

export function formatRuDateShort(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [, m, d] = iso.split('-');
  return `${d}.${m}`;
}

export function formatRuWeekday(iso: string): string {
  const d = parseIsoDate(iso);
  return WEEKDAYS_FULL[d.getDay()];
}

export function formatMonthTitle(year: number, monthIndex: number): string {
  return `${MONTHS_NOMINATIVE[monthIndex]} ${year}`;
}

export function getMonthGrid(year: number, monthIndex: number): (string | null)[] {
  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const jsWeekday = firstDay.getDay(); // 0=Sun..6=Sat
  const leadingEmpty = jsWeekday === 0 ? 6 : jsWeekday - 1; // Mon-first

  const cells: (string | null)[] = [];
  for (let i = 0; i < leadingEmpty; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(toIsoDate(new Date(year, monthIndex, day)));
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export function getScheduleWeekdayLabel(days: number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  return sorted
    .map((v) => WEEKDAYS_SHORT.find((w) => w.value === v)?.label ?? '')
    .filter(Boolean)
    .join(', ');
}

export interface GeneratedLessonDraft {
  topicId: string;
  title: string;
  unit: string;
  date: string;
  time: string;
  lessonNumber: number;
  lessonType: string;
  objective: string;
  materials: string;
}

/**
 * Automatically distributes active KTP topics across the class's schedule days starting from startDate.
 * Multi-hour topics expand into sequential lesson cards ("Тема (урок 1 из 2)", etc.).
 */
export function generateLessonsFromKtp(
  topics: KtpTopic[],
  scheduleDays: number[],
  startDateIso: string,
  lessonTime: string,
): GeneratedLessonDraft[] {
  const activeTopics = [...topics]
    .filter((t) => !t.archived)
    .sort((a, b) => a.order - b.order);

  if (activeTopics.length === 0) return [];

  const validDays =
    scheduleDays.length > 0
      ? new Set(scheduleDays.filter((d) => d >= 1 && d <= 7))
      : new Set([1, 3, 5]);

  const cursor = parseIsoDate(startDateIso || todayIso());
  const nextScheduleDate = (): string => {
    for (let guard = 0; guard < 400; guard++) {
      const isoWeekday = cursor.getDay() === 0 ? 7 : cursor.getDay();
      if (validDays.has(isoWeekday)) {
        const result = toIsoDate(cursor);
        cursor.setDate(cursor.getDate() + 1);
        return result;
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    return toIsoDate(cursor);
  };

  const drafts: GeneratedLessonDraft[] = [];
  let lessonNumber = 1;

  for (const topic of activeTopics) {
    const count = Math.min(Math.max(Math.round(topic.hours) || 1, 1), 10);
    for (let i = 0; i < count; i++) {
      const date = nextScheduleDate();
      const suffix = count > 1 ? ` (урок ${i + 1} из ${count})` : '';
      drafts.push({
        topicId: topic.id,
        title: `${topic.title}${suffix}`.slice(0, 200),
        unit: topic.unit ?? '',
        date,
        time: lessonTime,
        lessonNumber,
        lessonType: topic.lessonType ?? 'Изучение нового',
        objective: topic.objective ?? '',
        materials: topic.materials ?? '',
      });
      lessonNumber++;
    }
  }

  return drafts;
}

export function generateJoinCode(grade: string, subject: string): string {
  const map: Record<string, string> = {
    А: 'A', Б: 'B', В: 'V', Г: 'G', Д: 'D', Е: 'E', Ё: 'E', Ж: 'Z', З: 'Z',
    И: 'I', Й: 'Y', К: 'K', Л: 'L', М: 'M', Н: 'N', О: 'O', П: 'P', Р: 'R',
    С: 'S', Т: 'T', У: 'U', Ф: 'F', Х: 'H', Ц: 'C', Ч: 'C', Ш: 'S', Щ: 'S',
    Ы: 'Y', Э: 'E', Ю: 'U', Я: 'A',
  };
  const translit = (str: string) =>
    str
      .toUpperCase()
      .split('')
      .map((ch) => map[ch] ?? ch)
      .join('')
      .replace(/[^A-Z0-9]/g, '');

  const subPrefix = translit(subject).slice(0, 3) || 'CLS';
  const gradePrefix = translit(grade).slice(0, 2) || '7A';
  const randomDigits = Math.floor(100 + Math.random() * 899);
  return `${subPrefix}-${gradePrefix}${randomDigits}`.slice(0, 16);
}

export function formatChatTime(ts: { toDate?: () => Date } | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') return 'сейчас';
  const d = ts.toDate();
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

export function formatChatDate(ts: { toDate?: () => Date } | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') return '';
  const d = ts.toDate();
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}
