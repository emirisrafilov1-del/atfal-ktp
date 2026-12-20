import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Plus,
  Archive,
  Trash2,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import {
  formatMonthTitle,
  formatRuDate,
  formatRuWeekday,
  getMonthGrid,
  todayIso,
  WEEKDAYS_SHORT,
} from '../lib/dates';
import type {
  ClassRoom,
  Homework,
  Lesson,
  LessonStatus,
  UserRole,
} from '../types';

interface CalendarViewProps {
  classRoom: ClassRoom;
  role: UserRole;
  lessons: Lesson[];
  homeworks: Homework[];
  onUpdateLesson: (id: string, data: Partial<Lesson>) => Promise<void>;
  onAddLesson: (data: {
    title: string;
    date: string;
    time: string;
    unit: string;
    lessonType: string;
    objective: string;
    materials: string;
  }) => Promise<void>;
  onDeleteLesson: (id: string) => Promise<void>;
  onAddHomeworkForLesson: (data: {
    lessonId: string;
    title: string;
    description: string;
    dueDate: string;
  }) => Promise<void>;
  onGoToKtp: () => void;
}

const STATUS_LABEL: Record<LessonStatus, string> = {
  planned: 'Запланирован',
  conducted: 'Проведён',
  cancelled: 'Отменён',
  archived: 'В архиве',
};

const STATUS_CLASS: Record<LessonStatus, string> = {
  planned: 'text-[#475569]',
  conducted: 'text-[#15803D]',
  cancelled: 'text-[#B91C1C]',
  archived: 'text-[#64748B]',
};

export function CalendarView({
  classRoom,
  role,
  lessons,
  homeworks,
  onUpdateLesson,
  onAddLesson,
  onDeleteLesson,
  onAddHomeworkForLesson,
  onGoToKtp,
}: CalendarViewProps) {
  const [viewMode, setViewMode] = useState<'list' | 'month'>('month');
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [showNewLesson, setShowNewLesson] = useState(false);

  // Drawer form state
  const [editNotes, setEditNotes] = useState('');
  const [editMaterials, setEditMaterials] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editStatus, setEditStatus] = useState<LessonStatus>('planned');
  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwDue, setHwDue] = useState(todayIso());
  const [saving, setSaving] = useState(false);

  // New lesson form
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(todayIso());
  const [newTime, setNewTime] = useState(classRoom.lessonTime ?? '09:30');

  const activeLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.status !== 'archived')
        .sort((a, b) => a.date.localeCompare(b.date) || a.lessonNumber - b.lessonNumber),
    [lessons],
  );

  const lessonsByDate = useMemo(() => {
    const map = new Map<string, Lesson[]>();
    activeLessons.forEach((l) => {
      const list = map.get(l.date) ?? [];
      list.push(l);
      map.set(l.date, list);
    });
    return map;
  }, [activeLessons]);

  const monthCells = useMemo(() => getMonthGrid(year, month), [year, month]);
  const today = todayIso();

  const openLesson = (lesson: Lesson) => {
    setSelectedLesson(lesson);
    setEditNotes(lesson.notes ?? '');
    setEditMaterials(lesson.materials ?? '');
    setEditDate(lesson.date);
    setEditTime(lesson.time ?? classRoom.lessonTime ?? '09:30');
    setEditStatus(lesson.status);
    setHwTitle('');
    setHwDesc('');
    setHwDue(lesson.date);
  };

  const handleSaveDrawer = async () => {
    if (!selectedLesson) return;
    setSaving(true);
    try {
      await onUpdateLesson(selectedLesson.id, {
        notes: editNotes,
        materials: editMaterials,
        date: editDate,
        time: editTime,
        status: editStatus,
      });
      setSelectedLesson({
        ...selectedLesson,
        notes: editNotes,
        materials: editMaterials,
        date: editDate,
        time: editTime,
        status: editStatus,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateLinkedHw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLesson || !hwTitle.trim()) return;
    setSaving(true);
    try {
      await onAddHomeworkForLesson({
        lessonId: selectedLesson.id,
        title: hwTitle.trim(),
        description: hwDesc.trim(),
        dueDate: hwDue,
      });
      setHwTitle('');
      setHwDesc('');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateManualLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await onAddLesson({
      title: newTitle.trim(),
      date: newDate,
      time: newTime,
      unit: '',
      lessonType: 'Изучение нового',
      objective: '',
      materials: '',
    });
    setNewTitle('');
    setShowNewLesson(false);
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
  };

  const linkedHomeworks = selectedLesson
    ? homeworks.filter((h) => h.lessonId === selectedLesson.id)
    : [];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Умный календарь уроков
          </h1>
          <p className="text-sm text-[#64748B] mt-1 tabular-nums">
            {activeLessons.length} уроков в расписании · Нажмите на карточку, чтобы открыть материалы и домашнее задание
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 bg-[#E2E8F0]/60 rounded-lg">
            <button
              onClick={() => setViewMode('month')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'month'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Месяц
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Список карточек
            </button>
          </div>

          {role === 'teacher' && (
            <button
              onClick={() => setShowNewLesson((prev) => !prev)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Добавить урок
            </button>
          )}
        </div>
      </div>

      {role === 'teacher' && showNewLesson && (
        <form
          onSubmit={handleCreateManualLesson}
          className="bg-white border border-[#E2E8F0] rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-6">
            <label className="block text-xs font-medium text-[#475569] mb-1">Тема урока</label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Дополнительный урок или консультация"
              required
              maxLength={200}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#467A27] focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-[#475569] mb-1">Дата</label>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums focus:border-[#467A27] focus:outline-none"
            />
          </div>
          <div className="md:col-span-3 flex gap-2">
            <input
              type="text"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              placeholder="09:30"
              maxLength={20}
              className="w-24 rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-sm tabular-nums"
            />
            <button
              type="submit"
              className="flex-1 px-4 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg whitespace-nowrap"
            >
              Создать
            </button>
          </div>
        </form>
      )}

      {activeLessons.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-[#0F172A] mb-1">Уроки ещё не сформированы</p>
          <p className="text-xs text-[#64748B] mb-5">
            Составьте КТП и нажмите «Сформировать календарь» — карточки уроков появятся здесь автоматически.
          </p>
          <button
            onClick={onGoToKtp}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg"
          >
            <BookOpen className="w-4 h-4" />
            Перейти в КТП
          </button>
        </div>
      ) : viewMode === 'month' ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
            <h2 className="text-base font-semibold text-[#0F172A]">
              {formatMonthTitle(year, month)}
            </h2>
            <div className="flex items-center gap-1">
              <button
                onClick={() => shiftMonth(-1)}
                className="p-2 rounded-lg text-[#475569] hover:bg-[#F1F5F9]"
                aria-label="Предыдущий месяц"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  const d = new Date();
                  setYear(d.getFullYear());
                  setMonth(d.getMonth());
                }}
                className="px-3 py-1.5 text-xs font-medium text-[#475569] hover:bg-[#F1F5F9] rounded-lg"
              >
                Сегодня
              </button>
              <button
                onClick={() => shiftMonth(1)}
                className="p-2 rounded-lg text-[#475569] hover:bg-[#F1F5F9]"
                aria-label="Следующий месяц"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-[#E2E8F0] bg-[#F8FAFC]">
            {WEEKDAYS_SHORT.map((d) => (
              <div
                key={d.value}
                className="py-2 px-2 text-center text-xs font-medium text-[#64748B]"
              >
                {d.label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-[#F1F5F9]">
            {monthCells.map((iso, idx) => {
              const dayLessons = iso ? lessonsByDate.get(iso) ?? [] : [];
              const dayNum = iso ? Number(iso.split('-')[2]) : null;
              const isToday = iso === today;
              return (
                <div
                  key={idx}
                  className={`min-h-[96px] sm:min-h-[112px] p-1.5 sm:p-2 ${
                    iso ? 'bg-white' : 'bg-[#F8FAFC]/60'
                  }`}
                >
                  {dayNum && (
                    <div
                      className={`text-xs font-mono tabular-nums mb-1 inline-flex items-center justify-center w-6 h-6 rounded-md ${
                        isToday
                          ? 'bg-[#467A27] text-white font-semibold'
                          : 'text-[#64748B]'
                      }`}
                    >
                      {dayNum}
                    </div>
                  )}
                  <div className="space-y-1">
                    {dayLessons.map((les) => {
                      const hasHw = homeworks.some((h) => h.lessonId === les.id);
                      return (
                        <button
                          key={les.id}
                          onClick={() => openLesson(les)}
                          className={`w-full text-left rounded-md px-1.5 py-1 text-[11px] leading-snug border transition-colors ${
                            les.status === 'conducted'
                              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#14532D]'
                              : les.status === 'cancelled'
                                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D] line-through'
                                : 'bg-[#F2F8EC] border-[#C5DCA8] text-[#2C4F17] hover:bg-[#E4F0D8]'
                          }`}
                        >
                          <div className="font-semibold line-clamp-2">{les.title}</div>
                          <div className="text-[10px] opacity-80 tabular-nums mt-0.5 hidden sm:block">
                            №{les.lessonNumber}
                            {les.time ? ` · ${les.time}` : ''}
                            {hasHw ? ' · ДЗ' : ''}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#F1F5F9] overflow-hidden">
          {activeLessons.map((les) => {
            const hwCount = homeworks.filter((h) => h.lessonId === les.id).length;
            return (
              <div
                key={les.id}
                onClick={() => openLesson(les)}
                className="px-6 py-4 hover:bg-[#F8FAFC] transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] mb-1 tabular-nums">
                    <span className="font-mono text-[#0F172A]">Урок №{les.lessonNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {formatRuDate(les.date)} ({formatRuWeekday(les.date)})
                    </span>
                    {les.time && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{les.time}</span>
                      </>
                    )}
                    {les.unit && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{les.unit}</span>
                      </>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-[#0F172A]">{les.title}</div>
                  {les.objective && (
                    <div className="text-xs text-[#64748B] mt-0.5">{les.objective}</div>
                  )}
                </div>
                <div className="flex items-center gap-4 text-xs shrink-0 tabular-nums">
                  {hwCount > 0 && <span className="text-[#467A27] font-medium">ДЗ: {hwCount}</span>}
                  <span className={`font-medium ${STATUS_CLASS[les.status]}`}>
                    {STATUS_LABEL[les.status]}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lesson Card Drawer */}
      {selectedLesson && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
          <div className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-[#64748B] tabular-nums mb-1">
                  Карточка урока №{selectedLesson.lessonNumber} · {selectedLesson.lessonType || 'Урок'}
                </div>
                <h2 className="text-lg font-bold text-[#0F172A] leading-snug">
                  {selectedLesson.title}
                </h2>
              </div>
              <button
                onClick={() => setSelectedLesson(null)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
                aria-label="Закрыть карточку"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {selectedLesson.objective && (
                <div>
                  <div className="text-xs font-medium text-[#64748B] mb-1">Цель урока</div>
                  <p className="text-sm text-[#0F172A] leading-relaxed">
                    {selectedLesson.objective}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Дата</label>
                  <input
                    type="date"
                    value={editDate}
                    disabled={role !== 'teacher'}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Время</label>
                  <input
                    type="text"
                    value={editTime}
                    disabled={role !== 'teacher'}
                    onChange={(e) => setEditTime(e.target.value)}
                    maxLength={20}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums disabled:bg-[#F8FAFC]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">Статус урока</label>
                <select
                  value={editStatus}
                  disabled={role !== 'teacher'}
                  onChange={(e) => setEditStatus(e.target.value as LessonStatus)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white disabled:bg-[#F8FAFC]"
                >
                  <option value="planned">Запланирован</option>
                  <option value="conducted">Проведён</option>
                  <option value="cancelled">Отменён</option>
                  <option value="archived">В архиве</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  Материалы и параграфы
                </label>
                <textarea
                  rows={3}
                  value={editMaterials}
                  disabled={role !== 'teacher'}
                  onChange={(e) => setEditMaterials(e.target.value)}
                  maxLength={1000}
                  placeholder="Ссылки, номера задач, параграф учебника..."
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm leading-relaxed disabled:bg-[#F8FAFC]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  Заметки учителя
                </label>
                <textarea
                  rows={3}
                  value={editNotes}
                  disabled={role !== 'teacher'}
                  onChange={(e) => setEditNotes(e.target.value)}
                  maxLength={2000}
                  placeholder="Ход урока, что успели разобрать, на что обратить внимание..."
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm leading-relaxed disabled:bg-[#F8FAFC]"
                />
              </div>

              {role === 'teacher' && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    onClick={handleSaveDrawer}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {saving ? 'Сохранение...' : 'Сохранить карточку'}
                  </button>
                  <button
                    onClick={async () => {
                      await onUpdateLesson(selectedLesson.id, { status: 'archived' });
                      setSelectedLesson(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#475569] hover:bg-[#F1F5F9] rounded-lg"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    В архив
                  </button>
                  <button
                    onClick={async () => {
                      await onDeleteLesson(selectedLesson.id);
                      setSelectedLesson(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Удалить
                  </button>
                </div>
              )}

              {/* Linked Homework */}
              <div className="pt-5 border-t border-[#E2E8F0] space-y-3">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Домашнее задание к этому уроку ({linkedHomeworks.length})
                </h3>
                {linkedHomeworks.length > 0 && (
                  <ul className="space-y-2">
                    {linkedHomeworks.map((hw) => (
                      <li
                        key={hw.id}
                        className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
                      >
                        <div className="text-sm font-medium text-[#0F172A]">{hw.title}</div>
                        <div className="text-xs text-[#64748B] tabular-nums mt-0.5">
                          Срок: {formatRuDate(hw.dueDate)}
                        </div>
                        {hw.description && (
                          <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                            {hw.description}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {role === 'teacher' && (
                  <form onSubmit={handleCreateLinkedHw} className="space-y-2.5 pt-2">
                    <input
                      type="text"
                      value={hwTitle}
                      onChange={(e) => setHwTitle(e.target.value)}
                      placeholder="Добавить ДЗ (например, §8, №161–164)"
                      maxLength={200}
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={2}
                      value={hwDesc}
                      onChange={(e) => setHwDesc(e.target.value)}
                      placeholder="Описание или комментарий для учеников"
                      maxLength={3000}
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        value={hwDue}
                        onChange={(e) => setHwDue(e.target.value)}
                        className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs tabular-nums"
                      />
                      <button
                        type="submit"
                        disabled={!hwTitle.trim() || saving}
                        className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#467A27] hover:bg-[#38631E] disabled:opacity-50 rounded-lg whitespace-nowrap"
                      >
                        Выдать ДЗ всему классу
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
