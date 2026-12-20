import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  BookOpen,
  ClipboardPlus,
  Megaphone,
  Loader2,
} from 'lucide-react';
import type { AiKtpDraftItem, ClassRoom, UserRole } from '../types';

export type AiMode = 'homework' | 'ktp' | 'lesson_plan' | 'quiz' | 'announcement';

interface AiAssistantViewProps {
  classRoom: ClassRoom;
  role: UserRole;
  initialMode?: AiMode;
  onSaveKtpDraft: (items: AiKtpDraftItem[]) => Promise<void>;
  onSaveHomeworkDraft: (title: string, description: string) => Promise<void>;
  onPostAnnouncement: (text: string) => Promise<void>;
}

const MODES: { id: AiMode; label: string; desc: string }[] = [
  { id: 'homework', label: 'Домашнее задание', desc: 'Разноуровневые задания и критерии' },
  { id: 'ktp', label: 'Черновик КТП', desc: 'Структурированный план тем для импорта в КТП' },
  { id: 'lesson_plan', label: 'План урока', desc: 'Этапы на 45 минут, вопросы и рефлексия' },
  { id: 'quiz', label: 'Мини-тест', desc: '5 проверочных вопросов с ответами' },
  { id: 'announcement', label: 'Объявление', desc: 'Короткое сообщение для чата класса' },
];

export function AiAssistantView({
  classRoom,
  role,
  initialMode = 'homework',
  onSaveKtpDraft,
  onSaveHomeworkDraft,
  onPostAnnouncement,
}: AiAssistantViewProps) {
  const [mode, setMode] = useState<AiMode>(initialMode);
  const [topic, setTopic] = useState('');
  const [hours, setHours] = useState(6);
  const [difficulty, setDifficulty] = useState('Базовый');
  const [extraNotes, setExtraNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resultText, setResultText] = useState('');
  const [ktpItems, setKtpItems] = useState<AiKtpDraftItem[]>([]);
  const [copied, setCopied] = useState(false);
  const [savingAction, setSavingAction] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setError('Укажите тему или раздел для генерации.');
      return;
    }
    setLoading(true);
    setError('');
    setResultText('');
    setKtpItems([]);
    setSavedNotice('');

    try {
      const response = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          subject: classRoom.subject,
          grade: classRoom.grade,
          topic: topic.trim(),
          hours,
          difficulty,
          extraNotes: extraNotes.trim(),
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        text?: string;
        items?: AiKtpDraftItem[];
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setError(data.error || 'Не удалось выполнить генерацию.');
        return;
      }
      if (mode === 'ktp' && Array.isArray(data.items)) {
        setKtpItems(data.items);
      } else {
        setResultText(data.text ?? '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка соединения с сервером.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      const content =
        mode === 'ktp'
          ? ktpItems.map((i, idx) => `${idx + 1}. ${i.title} (${i.hours} ч) — ${i.unit}`).join('\n')
          : resultText;
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleImportKtp = async () => {
    if (ktpItems.length === 0) return;
    setSavingAction(true);
    try {
      await onSaveKtpDraft(ktpItems);
      setSavedNotice(`Добавлено ${ktpItems.length} тем в КТП класса «${classRoom.name}».`);
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveHw = async () => {
    if (!resultText.trim()) return;
    setSavingAction(true);
    try {
      await onSaveHomeworkDraft(`ДЗ: ${topic.trim()}`.slice(0, 200), resultText.trim());
      setSavedNotice('Домашнее задание добавлено в раздел «Задания».');
    } finally {
      setSavingAction(false);
    }
  };

  const handlePostAnn = async () => {
    if (!resultText.trim()) return;
    setSavingAction(true);
    try {
      await onPostAnnouncement(resultText.trim());
      setSavedNotice('Объявление опубликовано в общем канале класса.');
    } finally {
      setSavingAction(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">ИИ-помощник учителя</h1>
        <p className="text-sm text-[#64748B] mt-1">
          Генерация учебных материалов для класса {classRoom.name} ({classRoom.subject}) с импортом в один клик
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => {
              setMode(m.id);
              setError('');
              setSavedNotice('');
            }}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              mode === m.id
                ? 'bg-[#467A27] text-white border-[#467A27]'
                : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Prompt Form */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4"
        >
          <div className="text-xs text-[#64748B]">
            {MODES.find((m) => m.id === mode)?.desc}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1.5">
              {mode === 'ktp' ? 'Раздел или тема курса *' : 'Тема урока или повод *'}
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={
                mode === 'ktp'
                  ? 'Например, Таджвид (нун сакина), Основы акыды или Русский ОГЭ'
                  : mode === 'announcement'
                    ? 'Перенос урока в Zoom на четверг в 16:00 МСК'
                    : 'Например, Сура Ан-Наба, Акыда или Сжатое изложение'
              }
              maxLength={300}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#467A27] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">Уровень</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-sm bg-white"
              >
                <option value="Базовый">Базовый</option>
                <option value="Профильный">Профильный</option>
                <option value="Углублённый">Углублённый</option>
                <option value="Подготовка к ОГЭ/ЕГЭ">Подготовка к ОГЭ/ЕГЭ</option>
              </select>
            </div>
            {mode === 'ktp' && (
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">
                  Количество тем
                </label>
                <input
                  type="number"
                  min={2}
                  max={15}
                  value={hours}
                  onChange={(e) => setHours(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1.5">
              Дополнительные пожелания
            </label>
            <textarea
              rows={3}
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              maxLength={1000}
              placeholder="Учебник, акцент на практику, время выполнения..."
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
            />
          </div>

          {error && (
            <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#467A27] hover:bg-[#38631E] disabled:opacity-60 rounded-lg transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Подготовка материала...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Сгенерировать
              </>
            )}
          </button>
        </form>

        {/* Output Panel */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl overflow-hidden min-h-[340px] flex flex-col">
          <div className="px-6 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">Результат</h2>
            {(resultText || ktpItems.length > 0) && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] border border-[#E2E8F0] rounded-lg"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D]" />
                      Скопировано
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Копировать
                    </>
                  )}
                </button>

                {role === 'teacher' && mode === 'ktp' && ktpItems.length > 0 && (
                  <button
                    onClick={handleImportKtp}
                    disabled={savingAction}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg disabled:opacity-50"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Добавить в КТП
                  </button>
                )}
                {role === 'teacher' && mode === 'homework' && resultText && (
                  <button
                    onClick={handleSaveHw}
                    disabled={savingAction}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg disabled:opacity-50"
                  >
                    <ClipboardPlus className="w-3.5 h-3.5" />
                    Выдать как ДЗ
                  </button>
                )}
                {role === 'teacher' && mode === 'announcement' && resultText && (
                  <button
                    onClick={handlePostAnn}
                    disabled={savingAction}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg disabled:opacity-50"
                  >
                    <Megaphone className="w-3.5 h-3.5" />
                    В объявления
                  </button>
                )}
              </div>
            )}
          </div>

          {savedNotice && (
            <div className="px-6 py-2.5 bg-[#F0FDF4] border-b border-[#BBF7D0] text-xs font-medium text-[#15803D]">
              {savedNotice}
            </div>
          )}

          <div className="flex-1 p-6">
            {!resultText && ktpItems.length === 0 ? (
              <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center">
                <Sparkles className="w-6 h-6 text-[#CBD5E1] mb-3" />
                <p className="text-sm text-[#64748B] max-w-sm">
                  Заполните тему слева и нажмите «Сгенерировать». Готовый результат можно сразу добавить в КТП, домашние задания или канал объявлений.
                </p>
              </div>
            ) : mode === 'ktp' && ktpItems.length > 0 ? (
              <div className="divide-y divide-[#F1F5F9]">
                {ktpItems.map((item, idx) => (
                  <div key={idx} className="py-3 first:pt-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] tabular-nums mb-0.5">
                      <span>
                        {idx + 1}. {item.unit} · {item.lessonType}
                      </span>
                      <span className="font-mono font-medium text-[#0F172A]">{item.hours} ч</span>
                    </div>
                    <div className="text-sm font-semibold text-[#0F172A]">{item.title}</div>
                    <div className="text-xs text-[#475569] mt-0.5">{item.objective}</div>
                    {item.materials && (
                      <div className="text-xs text-[#64748B] mt-0.5">{item.materials}</div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-[#0F172A] leading-relaxed whitespace-pre-line">
                {resultText}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
