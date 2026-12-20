import { useState, useMemo } from 'react';
import { Search, RotateCcw } from 'lucide-react';
import { formatRuDate } from '../lib/dates';
import type { Homework, KtpTopic, Lesson, UserRole } from '../types';

interface ArchiveViewProps {
  role: UserRole;
  ktpTopics: KtpTopic[];
  lessons: Lesson[];
  homeworks: Homework[];
  onRestoreTopic: (id: string) => Promise<void>;
  onRestoreLesson: (id: string) => Promise<void>;
  onRestoreHomework: (id: string) => Promise<void>;
}

export function ArchiveView({
  role,
  ktpTopics,
  lessons,
  homeworks,
  onRestoreTopic,
  onRestoreLesson,
  onRestoreHomework,
}: ArchiveViewProps) {
  const [tab, setTab] = useState<'lessons' | 'ktp' | 'homework'>('lessons');
  const [search, setSearch] = useState('');

  const q = search.trim().toLowerCase();

  const archivedLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.status === 'archived' || l.status === 'conducted')
        .filter((l) => !q || l.title.toLowerCase().includes(q) || (l.notes ?? '').toLowerCase().includes(q)),
    [lessons, q],
  );

  const archivedTopics = useMemo(
    () =>
      ktpTopics
        .filter((t) => t.archived)
        .filter((t) => !q || t.title.toLowerCase().includes(q) || (t.unit ?? '').toLowerCase().includes(q)),
    [ktpTopics, q],
  );

  const archivedHomeworks = useMemo(
    () =>
      homeworks
        .filter((h) => h.status === 'archived')
        .filter((h) => !q || h.title.toLowerCase().includes(q) || (h.description ?? '').toLowerCase().includes(q)),
    [homeworks, q],
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Архив материалов</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Пройденные уроки, архивные темы КТП и завершённые домашние задания
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по архиву..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:border-[#467A27] focus:outline-none"
          />
        </div>
      </div>

      <div className="inline-flex items-center p-1 bg-[#E2E8F0]/60 rounded-lg">
        <button
          onClick={() => setTab('lessons')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
            tab === 'lessons'
              ? 'bg-white text-[#0F172A] shadow-sm'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Уроки ({archivedLessons.length})
        </button>
        <button
          onClick={() => setTab('ktp')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
            tab === 'ktp'
              ? 'bg-white text-[#0F172A] shadow-sm'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Темы КТП ({archivedTopics.length})
        </button>
        <button
          onClick={() => setTab('homework')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
            tab === 'homework'
              ? 'bg-white text-[#0F172A] shadow-sm'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Задания ({archivedHomeworks.length})
        </button>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#F1F5F9] overflow-hidden">
        {tab === 'lessons' &&
          (archivedLessons.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#64748B]">
              Пройденных или архивных уроков пока нет.
            </div>
          ) : (
            archivedLessons.map((les) => (
              <div
                key={les.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-[#64748B] tabular-nums mb-1">
                    Урок №{les.lessonNumber} · {formatRuDate(les.date, true)} ·{' '}
                    {les.status === 'conducted' ? 'Проведён' : 'В архиве'}
                  </div>
                  <div className="text-sm font-semibold text-[#0F172A]">{les.title}</div>
                  {les.materials && (
                    <div className="text-xs text-[#475569] mt-0.5">{les.materials}</div>
                  )}
                  {les.notes && <div className="text-xs text-[#64748B] mt-0.5">{les.notes}</div>}
                </div>
                {role === 'teacher' && les.status === 'archived' && (
                  <button
                    onClick={() => onRestoreLesson(les.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#467A27] hover:bg-[#F2F8EC] rounded-lg whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Восстановить
                  </button>
                )}
              </div>
            ))
          ))}

        {tab === 'ktp' &&
          (archivedTopics.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#64748B]">
              Архивных тем КТП пока нет.
            </div>
          ) : (
            archivedTopics.map((topic) => (
              <div
                key={topic.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-[#64748B] tabular-nums mb-1">
                    {topic.unit || 'Без раздела'} · {topic.hours} ч
                  </div>
                  <div className="text-sm font-semibold text-[#0F172A]">{topic.title}</div>
                  {topic.materials && (
                    <div className="text-xs text-[#64748B] mt-0.5">{topic.materials}</div>
                  )}
                </div>
                {role === 'teacher' && (
                  <button
                    onClick={() => onRestoreTopic(topic.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#467A27] hover:bg-[#F2F8EC] rounded-lg whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Вернуть в КТП
                  </button>
                )}
              </div>
            ))
          ))}

        {tab === 'homework' &&
          (archivedHomeworks.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#64748B]">
              Архивных домашних заданий пока нет.
            </div>
          ) : (
            archivedHomeworks.map((hw) => (
              <div
                key={hw.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-[#64748B] tabular-nums mb-1">
                    Срок: {formatRuDate(hw.dueDate, true)}
                  </div>
                  <div className="text-sm font-semibold text-[#0F172A]">{hw.title}</div>
                  {hw.description && (
                    <div className="text-xs text-[#64748B] mt-0.5 line-clamp-2">
                      {hw.description}
                    </div>
                  )}
                </div>
                {role === 'teacher' && (
                  <button
                    onClick={() => onRestoreHomework(hw.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#467A27] hover:bg-[#F2F8EC] rounded-lg whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Восстановить
                  </button>
                )}
              </div>
            ))
          ))}
      </div>
    </div>
  );
}
