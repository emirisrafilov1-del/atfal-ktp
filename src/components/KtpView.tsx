import React, { useState } from 'react';
import {
  Plus,
  CalendarPlus,
  ArrowUp,
  ArrowDown,
  Trash2,
  Archive,
  Pencil,
  Check,
  X,
  Sparkles,
} from 'lucide-react';
import { getScheduleWeekdayLabel, formatRuDate } from '../lib/dates';
import type { ClassRoom, KtpTopic, UserRole } from '../types';

interface KtpViewProps {
  classRoom: ClassRoom;
  role: UserRole;
  topics: KtpTopic[];
  onAddTopic: (data: {
    title: string;
    unit: string;
    hours: number;
    lessonType: string;
    objective: string;
    materials: string;
  }) => Promise<void>;
  onUpdateTopic: (id: string, data: Partial<KtpTopic>) => Promise<void>;
  onDeleteTopic: (id: string) => Promise<void>;
  onGenerateCalendar: (replacePlannedOnly: boolean) => Promise<void>;
  onGoToAiKtp: () => void;
}

const LESSON_TYPES = [
  'Изучение нового',
  'Практикум',
  'Повторение',
  'Контрольная',
  'Лабораторная',
];

export function KtpView({
  classRoom,
  role,
  topics,
  onAddTopic,
  onUpdateTopic,
  onDeleteTopic,
  onGenerateCalendar,
  onGoToAiKtp,
}: KtpViewProps) {
  const [title, setTitle] = useState('');
  const [unit, setUnit] = useState('');
  const [hours, setHours] = useState(1);
  const [lessonType, setLessonType] = useState('Изучение нового');
  const [objective, setObjective] = useState('');
  const [materials, setMaterials] = useState('');
  const [adding, setAdding] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string;
    unit: string;
    hours: number;
    lessonType: string;
    materials: string;
    objective: string;
  }>({ title: '', unit: '', hours: 1, lessonType: 'Изучение нового', materials: '', objective: '' });

  const activeTopics = [...topics]
    .filter((t) => !t.archived)
    .sort((a, b) => a.order - b.order);
  const totalHours = activeTopics.reduce((sum, t) => sum + (t.hours || 0), 0);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setAdding(true);
    try {
      await onAddTopic({
        title: title.trim(),
        unit: unit.trim(),
        hours: Math.min(Math.max(Number(hours) || 1, 1), 20),
        lessonType,
        objective: objective.trim(),
        materials: materials.trim(),
      });
      setTitle('');
      setUnit('');
      setHours(1);
      setObjective('');
      setMaterials('');
      setShowAddForm(false);
    } finally {
      setAdding(false);
    }
  };

  const handleStartEdit = (topic: KtpTopic) => {
    setEditingId(topic.id);
    setEditDraft({
      title: topic.title,
      unit: topic.unit ?? '',
      hours: topic.hours,
      lessonType: topic.lessonType ?? 'Изучение нового',
      materials: topic.materials ?? '',
      objective: topic.objective ?? '',
    });
  };

  const handleSaveEdit = async (topicId: string) => {
    if (!editDraft.title.trim()) return;
    await onUpdateTopic(topicId, {
      title: editDraft.title.trim(),
      unit: editDraft.unit.trim(),
      hours: Math.min(Math.max(Number(editDraft.hours) || 1, 1), 20),
      lessonType: editDraft.lessonType,
      materials: editDraft.materials.trim(),
      objective: editDraft.objective.trim(),
    });
    setEditingId(null);
  };

  const moveTopic = async (index: number, dir: -1 | 1) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= activeTopics.length) return;
    const current = activeTopics[index];
    const target = activeTopics[swapIdx];
    await Promise.all([
      onUpdateTopic(current.id, { order: target.order }),
      onUpdateTopic(target.id, { order: current.order }),
    ]);
  };

  const handleBuildCalendar = async () => {
    setGenerating(true);
    try {
      await onGenerateCalendar(true);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Календарно-тематическое планирование
          </h1>
          <p className="text-sm text-[#64748B] mt-1 tabular-nums">
            {activeTopics.length} тем · {totalHours} ч · Расписание:{' '}
            {getScheduleWeekdayLabel(classRoom.scheduleDays)} · Старт{' '}
            {formatRuDate(classRoom.startDate, true)}
          </p>
        </div>

        {role === 'teacher' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onGoToAiKtp}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#0F172A] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#467A27]" />
              Черновик с ИИ
            </button>
            <button
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#0F172A] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Добавить тему
            </button>
            <button
              onClick={handleBuildCalendar}
              disabled={generating || activeTopics.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#467A27] hover:bg-[#38631E] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <CalendarPlus className="w-4 h-4" />
              {generating ? 'Распределение...' : 'Сформировать календарь'}
            </button>
          </div>
        )}
      </div>

      {/* Add Form */}
      {role === 'teacher' && showAddForm && (
        <form
          onSubmit={handleAdd}
          className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Новая тема в КТП</h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-[#64748B] hover:text-[#0F172A]"
            >
              Свернуть
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Название темы *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Например, Правила таджвида или Квадратные уравнения"
                maxLength={200}
                required
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#467A27] focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Раздел / модуль
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="30-й джуз / Акыда / Уравнения"
                maxLength={120}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#467A27] focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Часов
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums focus:border-[#467A27] focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Тип урока
              </label>
              <select
                value={lessonType}
                onChange={(e) => setLessonType(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-sm bg-white focus:border-[#467A27] focus:outline-none"
              >
                {LESSON_TYPES.map((lt) => (
                  <option key={lt} value={lt}>
                    {lt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Цель урока
              </label>
              <input
                type="text"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="Краткий образовательный результат"
                maxLength={500}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#467A27] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Учебник / материалы
              </label>
              <input
                type="text"
                value={materials}
                onChange={(e) => setMaterials(e.target.value)}
                placeholder="Мусхаф / §9, конспект, запись Zoom"
                maxLength={500}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#467A27] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9] rounded-lg"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={adding}
              className="px-4 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg disabled:opacity-60"
            >
              {adding ? 'Сохранение...' : 'Добавить в КТП'}
            </button>
          </div>
        </form>
      )}

      {/* KTP Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        {activeTopics.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#0F172A] mb-1">
              План КТП для класса «{classRoom.name}» пока пуст
            </p>
            <p className="text-xs text-[#64748B] mb-5">
              Добавьте темы вручную или создайте готовый черновик через ИИ-помощника.
            </p>
            {role === 'teacher' && (
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  onClick={() => setShowAddForm(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg"
                >
                  <Plus className="w-4 h-4" />
                  Добавить первую тему
                </button>
                <button
                  onClick={onGoToAiKtp}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-lg"
                >
                  <Sparkles className="w-4 h-4 text-[#467A27]" />
                  Сгенерировать с ИИ
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-left text-xs font-semibold text-[#475569]">
                  <th className="py-3 px-4 w-12 tabular-nums">№</th>
                  <th className="py-3 px-4 min-w-[240px]">Тема и цель урока</th>
                  <th className="py-3 px-4 min-w-[130px]">Раздел</th>
                  <th className="py-3 px-4 min-w-[130px]">Тип урока</th>
                  <th className="py-3 px-4 text-right w-20">Часов</th>
                  <th className="py-3 px-4 min-w-[150px]">Материалы</th>
                  {role === 'teacher' && <th className="py-3 px-4 text-right w-36">Действия</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {activeTopics.map((topic, idx) => {
                  const isEditing = editingId === topic.id;
                  return (
                    <tr key={topic.id} className="hover:bg-[#F8FAFC] align-top">
                      <td className="py-3 px-4 font-mono text-xs text-[#64748B] tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editDraft.title}
                              onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                              className="w-full rounded border border-[#CBD5E1] px-2.5 py-1.5 text-sm"
                            />
                            <input
                              type="text"
                              value={editDraft.objective}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, objective: e.target.value })
                              }
                              placeholder="Цель урока"
                              className="w-full rounded border border-[#CBD5E1] px-2.5 py-1 text-xs"
                            />
                          </div>
                        ) : (
                          <div>
                            <div className="font-medium text-[#0F172A]">{topic.title}</div>
                            {topic.objective && (
                              <div className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                                {topic.objective}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#475569]">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editDraft.unit}
                            onChange={(e) => setEditDraft({ ...editDraft, unit: e.target.value })}
                            className="w-full rounded border border-[#CBD5E1] px-2 py-1 text-xs"
                          />
                        ) : (
                          topic.unit || '—'
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#475569]">
                        {isEditing ? (
                          <select
                            value={editDraft.lessonType}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, lessonType: e.target.value })
                            }
                            className="w-full rounded border border-[#CBD5E1] px-2 py-1 text-xs bg-white"
                          >
                            {LESSON_TYPES.map((lt) => (
                              <option key={lt} value={lt}>
                                {lt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          topic.lessonType || 'Изучение нового'
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-[#0F172A] tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={editDraft.hours}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, hours: Number(e.target.value) })
                            }
                            className="w-16 rounded border border-[#CBD5E1] px-2 py-1 text-xs text-right tabular-nums"
                          />
                        ) : (
                          `${topic.hours} ч`
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#64748B]">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editDraft.materials}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, materials: e.target.value })
                            }
                            className="w-full rounded border border-[#CBD5E1] px-2 py-1 text-xs"
                          />
                        ) : (
                          topic.materials || '—'
                        )}
                      </td>
                      {role === 'teacher' && (
                        <td className="py-3 px-4 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => handleSaveEdit(topic.id)}
                                className="p-1.5 rounded text-[#15803D] hover:bg-[#F0FDF4]"
                                title="Сохранить"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="p-1.5 rounded text-[#64748B] hover:bg-[#F1F5F9]"
                                title="Отмена"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                onClick={() => moveTopic(idx, -1)}
                                disabled={idx === 0}
                                className="p-1.5 rounded text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-30"
                                title="Выше"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => moveTopic(idx, 1)}
                                disabled={idx === activeTopics.length - 1}
                                className="p-1.5 rounded text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-30"
                                title="Ниже"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleStartEdit(topic)}
                                className="p-1.5 rounded text-[#64748B] hover:text-[#467A27] hover:bg-[#F2F8EC]"
                                title="Редактировать"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => onUpdateTopic(topic.id, { archived: true })}
                                className="p-1.5 rounded text-[#64748B] hover:text-[#B45309] hover:bg-[#FFFBEB]"
                                title="В архив"
                              >
                                <Archive className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => onDeleteTopic(topic.id)}
                                className="p-1.5 rounded text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                                title="Удалить"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {role === 'teacher' && activeTopics.length > 0 && (
        <p className="text-xs text-[#64748B]">
          Кнопка «Сформировать календарь» автоматически распределит все активные темы по дням расписания ({getScheduleWeekdayLabel(classRoom.scheduleDays)}), начиная с {formatRuDate(classRoom.startDate, true)}. Проведённые уроки сохраняются без изменений.
        </p>
      )}
    </div>
  );
}
