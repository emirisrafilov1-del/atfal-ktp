import React, { useState, useEffect } from 'react';
import { X, Users } from 'lucide-react';
import { WEEKDAYS_SHORT, todayIso } from '../lib/dates';
import type { ClassRoom } from '../types';

interface ClassModalProps {
  open: boolean;
  editingClass: ClassRoom | null;
  onClose: () => void;
  onSave: (data: {
    name: string;
    subject: string;
    grade: string;
    academicYear: string;
    description: string;
    scheduleDays: number[];
    startDate: string;
    lessonTime: string;
    room: string;
  }) => Promise<void>;
}

export function ClassModal({ open, editingClass, onClose, onSave }: ClassModalProps) {
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [academicYear, setAcademicYear] = useState('2026–2027');
  const [description, setDescription] = useState('');
  const [scheduleDays, setScheduleDays] = useState<number[]>([1, 3, 5]);
  const [startDate, setStartDate] = useState(todayIso());
  const [lessonTime, setLessonTime] = useState('09:30');
  const [room, setRoom] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingClass) {
      setName(editingClass.name);
      setSubject(editingClass.subject);
      setGrade(editingClass.grade);
      setAcademicYear(editingClass.academicYear ?? '2026–2027');
      setDescription(editingClass.description ?? '');
      setScheduleDays(editingClass.scheduleDays ?? [1, 3, 5]);
      setStartDate(editingClass.startDate ?? todayIso());
      setLessonTime(editingClass.lessonTime ?? '09:30');
      setRoom(editingClass.room ?? '');
    } else {
      setName('');
      setSubject('');
      setGrade('');
      setAcademicYear('2026–2027');
      setDescription('');
      setScheduleDays([1, 3, 5]);
      setStartDate(todayIso());
      setLessonTime('09:30');
      setRoom('');
    }
    setError('');
  }, [open, editingClass]);

  if (!open) return null;

  const toggleDay = (day: number) => {
    setScheduleDays((prev) =>
      prev.includes(day)
        ? prev.length > 1
          ? prev.filter((d) => d !== day)
          : prev
        : [...prev, day].sort((a, b) => a - b),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !grade.trim()) {
      setError('Укажите предмет и название класса.');
      return;
    }
    const finalName = name.trim() || `${grade.trim()} — ${subject.trim()}`;
    setSaving(true);
    setError('');
    try {
      await onSave({
        name: finalName,
        subject: subject.trim(),
        grade: grade.trim(),
        academicYear: academicYear.trim(),
        description: description.trim(),
        scheduleDays,
        startDate,
        lessonTime: lessonTime.trim(),
        room: room.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить класс.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-xl bg-white border border-[#E2E8F0] shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
          <h2 className="text-lg font-semibold text-[#0F172A]">
            {editingClass ? 'Настройки класса' : 'Новый учебный класс'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
            aria-label="Закрыть"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">
                Класс / группа *
              </label>
              <input
                type="text"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                placeholder="Например, 11–13 лет или 9 класс"
                maxLength={40}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#467A27] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">
                Предмет *
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Таджвид / Акыда / Русский язык / ИИ"
                maxLength={100}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#467A27] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1.5">
              Отображаемое название (необязательно)
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={grade && subject ? `${grade} — ${subject}` : 'Автоматически из класса и предмета'}
              maxLength={100}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#467A27] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#475569] mb-2">
              Дни уроков по расписанию (для автосборки календаря из КТП)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS_SHORT.map((day) => {
                const active = scheduleDays.includes(day.value);
                return (
                  <button
                    key={day.value}
                    type="button"
                    onClick={() => toggleDay(day.value)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#467A27] text-white border-[#467A27]'
                        : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">
                Дата начала
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] tabular-nums focus:border-[#467A27] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">
                Время урока
              </label>
              <input
                type="text"
                value={lessonTime}
                onChange={(e) => setLessonTime(e.target.value)}
                placeholder="14:00 МСК"
                maxLength={20}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] tabular-nums focus:border-[#467A27] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">
                Формат / платформа
              </label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="Zoom"
                maxLength={40}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#467A27] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">
                Учебный год
              </label>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                maxLength={30}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] tabular-nums focus:border-[#467A27] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">
                Краткое описание
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Цель курса или профиль"
                maxLength={500}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#467A27] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              {saving ? 'Сохранение...' : editingClass ? 'Сохранить изменения' : 'Создать класс'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface JoinClassModalProps {
  open: boolean;
  defaultName: string;
  onClose: () => void;
  onJoin: (code: string, name: string) => Promise<void>;
}

export function JoinClassModal({ open, defaultName, onClose, onJoin }: JoinClassModalProps) {
  const [code, setCode] = useState('');
  const [displayName, setDisplayName] = useState(defaultName);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setCode('');
      setDisplayName(defaultName);
      setError('');
    }
  }, [open, defaultName]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setError('Введите код класса, полученный от учителя.');
      return;
    }
    if (!displayName.trim()) {
      setError('Укажите ваше имя для чата и журнала.');
      return;
    }
    setJoining(true);
    setError('');
    try {
      await onJoin(code.trim().toUpperCase(), displayName.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось подключиться к классу.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-xl bg-white border border-[#E2E8F0] shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#467A27]" />
            <h2 className="text-lg font-semibold text-[#0F172A]">Войти в класс по коду</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
            aria-label="Закрыть"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-sm text-[#475569] leading-relaxed">
            Введите код, который дал учитель, чтобы открыть расписание, задания и чат класса. Вход выполняется через Firebase Anonymous Auth.
          </p>
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1.5">
              Код класса
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Например, TJW482"
              maxLength={20}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm font-mono text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#467A27] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1.5">
              Ваше имя и фамилия
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Например, Амина Хасанова"
              maxLength={80}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#467A27] focus:outline-none"
            />
          </div>
          {error && (
            <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg transition-colors"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={joining}
              className="px-4 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              {joining ? 'Подключение...' : 'Присоединиться'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
