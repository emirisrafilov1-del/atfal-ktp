import React, { useState } from 'react';
import {
  Plus,
  Archive,
  Trash2,
  X,
  Send,
  Sparkles,
  Check,
} from 'lucide-react';
import { formatRuDate, todayIso } from '../lib/dates';
import type {
  Homework,
  HomeworkTargetType,
  Lesson,
  Student,
  Submission,
  SubmissionStatus,
  UserRole,
} from '../types';

interface HomeworkViewProps {
  role: UserRole;
  activeStudentId: string;
  students: Student[];
  lessons: Lesson[];
  homeworks: Homework[];
  submissions: Submission[];
  onAddHomework: (data: {
    lessonId?: string;
    title: string;
    description: string;
    dueDate: string;
    targetType: HomeworkTargetType;
    targetStudentIds: string[];
  }) => Promise<void>;
  onUpdateHomework: (id: string, data: Partial<Homework>) => Promise<void>;
  onDeleteHomework: (id: string) => Promise<void>;
  onUpsertSubmission: (data: {
    hwId: string;
    studentId: string;
    status: SubmissionStatus;
    answerText?: string;
    teacherComment?: string;
    grade?: number;
  }) => Promise<void>;
  onGoToAiHomework: () => void;
}

const SUB_STATUS_LABEL: Record<SubmissionStatus, string> = {
  assigned: 'Не сдано',
  submitted: 'На проверке',
  checked: 'Проверено',
  revision: 'На доработке',
};

const SUB_STATUS_COLOR: Record<SubmissionStatus, string> = {
  assigned: 'text-[#64748B]',
  submitted: 'text-[#B45309]',
  checked: 'text-[#15803D]',
  revision: 'text-[#B91C1C]',
};

export function HomeworkView({
  role,
  activeStudentId,
  students,
  lessons,
  homeworks,
  submissions,
  onAddHomework,
  onUpdateHomework,
  onDeleteHomework,
  onUpsertSubmission,
  onGoToAiHomework,
}: HomeworkViewProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(todayIso());
  const [lessonId, setLessonId] = useState('');
  const [targetType, setTargetType] = useState<HomeworkTargetType>('class');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  const [reviewHw, setReviewHw] = useState<Homework | null>(null);
  const [studentAnswerDraft, setStudentAnswerDraft] = useState<Record<string, string>>({});
  const [teacherCommentDraft, setTeacherCommentDraft] = useState<Record<string, string>>({});
  const [savingSub, setSavingSub] = useState<string | null>(null);

  const today = todayIso();
  const activeHomeworks = homeworks.filter((h) => h.status === 'active');

  const visibleHomeworks =
    role === 'student' && activeStudentId
      ? activeHomeworks.filter(
          (hw) => hw.targetType === 'class' || hw.targetStudentIds.includes(activeStudentId),
        )
      : activeHomeworks;

  const toggleTargetStudent = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      await onAddHomework({
        lessonId: lessonId || undefined,
        title: title.trim(),
        description: description.trim(),
        dueDate,
        targetType,
        targetStudentIds: targetType === 'selected' ? selectedIds : [],
      });
      setTitle('');
      setDescription('');
      setLessonId('');
      setTargetType('class');
      setSelectedIds([]);
      setShowCreate(false);
    } finally {
      setCreating(false);
    }
  };

  const findSubmission = (hwId: string, studentId: string): Submission | undefined =>
    submissions.find((s) => s.hwId === hwId && s.studentId === studentId);

  const handleStudentSubmit = async (hw: Homework) => {
    if (!activeStudentId) return;
    setSavingSub(hw.id);
    try {
      const answer = studentAnswerDraft[hw.id] ?? findSubmission(hw.id, activeStudentId)?.answerText ?? '';
      await onUpsertSubmission({
        hwId: hw.id,
        studentId: activeStudentId,
        status: 'submitted',
        answerText: answer,
      });
    } finally {
      setSavingSub(null);
    }
  };

  const handleTeacherGrade = async (
    hwId: string,
    studentId: string,
    status: SubmissionStatus,
    grade?: number,
  ) => {
    const key = `${hwId}_${studentId}`;
    setSavingSub(key);
    try {
      await onUpsertSubmission({
        hwId,
        studentId,
        status,
        grade,
        teacherComment:
          teacherCommentDraft[key] ?? findSubmission(hwId, studentId)?.teacherComment ?? '',
      });
    } finally {
      setSavingSub(null);
    }
  };

  const getLessonTitle = (id?: string) => {
    if (!id) return null;
    const found = lessons.find((l) => l.id === id);
    return found ? `Урок №${found.lessonNumber}: ${found.title}` : null;
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {role === 'teacher' ? 'Домашние задания' : 'Мои домашние задания'}
          </h1>
          <p className="text-sm text-[#64748B] mt-1 tabular-nums">
            {visibleHomeworks.length} активных заданий
            {role === 'teacher'
              ? ' · Выдача всему классу или выбранным ученикам'
              : ' · Отправьте ответ прямо из карточки задания'}
          </p>
        </div>

        {role === 'teacher' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onGoToAiHomework}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-lg whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#467A27]" />
              Создать с ИИ
            </button>
            <button
              onClick={() => setShowCreate((prev) => !prev)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Выдать задание
            </button>
          </div>
        )}
      </div>

      {/* Create Form */}
      {role === 'teacher' && showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4"
        >
          <h2 className="text-sm font-semibold text-[#0F172A]">Новое домашнее задание</h2>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-6">
              <label className="block text-xs font-medium text-[#475569] mb-1">Заголовок *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Например, §8, №160–164 (письменно)"
                maxLength={200}
                required
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#475569] mb-1">Срок сдачи</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Привязать к уроку
              </label>
              <select
                value={lessonId}
                onChange={(e) => setLessonId(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-sm bg-white"
              >
                <option value="">Без привязки</option>
                {lessons
                  .filter((l) => l.status !== 'archived')
                  .map((l) => (
                    <option key={l.id} value={l.id}>
                      №{l.lessonNumber} · {l.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1">
              Описание и критерии
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Подробные указания для учеников..."
              maxLength={3000}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm leading-relaxed"
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[#475569]">Кому выдать</div>
            <div className="flex items-center gap-4 text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  checked={targetType === 'class'}
                  onChange={() => setTargetType('class')}
                  className="accent-[#467A27]"
                />
                <span>Всему классу</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  checked={targetType === 'selected'}
                  onChange={() => setTargetType('selected')}
                  className="accent-[#467A27]"
                />
                <span>Выбранным ученикам</span>
              </label>
            </div>

            {targetType === 'selected' && (
              <div className="flex flex-wrap gap-2 pt-2">
                {students.length === 0 ? (
                  <p className="text-xs text-[#64748B]">Сначала добавьте учеников в разделе «Классы и ученики».</p>
                ) : (
                  students.map((stu) => {
                    const active = selectedIds.includes(stu.id);
                    return (
                      <button
                        key={stu.id}
                        type="button"
                        onClick={() => toggleTargetStudent(stu.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                          active
                            ? 'bg-[#F2F8EC] border-[#467A27] text-[#467A27]'
                            : 'bg-white border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {stu.name}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#F1F5F9]">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9] rounded-lg"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={creating || (targetType === 'selected' && selectedIds.length === 0)}
              className="px-4 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg disabled:opacity-50"
            >
              {creating ? 'Публикация...' : 'Опубликовать задание'}
            </button>
          </div>
        </form>
      )}

      {/* Homework List */}
      {visibleHomeworks.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-[#0F172A] mb-1">Активных заданий пока нет</p>
          <p className="text-xs text-[#64748B]">
            {role === 'teacher'
              ? 'Выдайте новое задание вручную или сгенерируйте его через ИИ-помощника.'
              : 'Когда учитель опубликует домашнее задание, оно появится здесь.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleHomeworks.map((hw) => {
            const overdue = hw.dueDate < today;
            const lessonLabel = getLessonTitle(hw.lessonId);
            const recipients =
              hw.targetType === 'class'
                ? students
                : students.filter((s) => hw.targetStudentIds.includes(s.id));
            const submittedCount = recipients.filter((s) => {
              const sub = findSubmission(hw.id, s.id);
              return sub && (sub.status === 'submitted' || sub.status === 'checked');
            }).length;

            const studentSub = activeStudentId ? findSubmission(hw.id, activeStudentId) : undefined;
            const draftVal = studentAnswerDraft[hw.id] ?? studentSub?.answerText ?? '';

            return (
              <article
                key={hw.id}
                className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] tabular-nums">
                      <span className={overdue ? 'text-[#B91C1C] font-medium' : ''}>
                        Срок: {formatRuDate(hw.dueDate)}
                        {overdue ? ' · просрочено' : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {hw.targetType === 'class'
                          ? 'Всему классу'
                          : `Индивидуально (${hw.targetStudentIds.length})`}
                      </span>
                      {lessonLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#475569]">{lessonLabel}</span>
                        </>
                      )}
                    </div>
                    <h2 className="text-base font-semibold text-[#0F172A]">{hw.title}</h2>
                  </div>

                  {role === 'teacher' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => setReviewHw(hw)}
                        className="px-3.5 py-1.5 text-xs font-medium text-[#467A27] bg-[#F2F8EC] hover:bg-[#E4F0D8] rounded-lg transition-colors whitespace-nowrap tabular-nums"
                      >
                        Проверка ({submittedCount}/{recipients.length})
                      </button>
                      <button
                        onClick={() => onUpdateHomework(hw.id, { status: 'archived' })}
                        className="p-1.5 rounded-lg text-[#64748B] hover:text-[#B45309] hover:bg-[#FFFBEB]"
                        title="В архив"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDeleteHomework(hw.id)}
                        className="p-1.5 rounded-lg text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                        title="Удалить"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {hw.description && (
                  <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line">
                    {hw.description}
                  </p>
                )}

                {role === 'student' && (
                  <div className="pt-4 border-t border-[#F1F5F9] space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={`font-medium ${
                          SUB_STATUS_COLOR[studentSub?.status ?? 'assigned']
                        }`}
                      >
                        Статус: {SUB_STATUS_LABEL[studentSub?.status ?? 'assigned']}
                      </span>
                      {typeof studentSub?.grade === 'number' && (
                        <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                          Оценка: {studentSub.grade}
                        </span>
                      )}
                    </div>

                    {studentSub?.teacherComment && (
                      <div className="text-xs text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2">
                        <span className="font-medium text-[#0F172A]">Комментарий учителя: </span>
                        {studentSub.teacherComment}
                      </div>
                    )}

                    <textarea
                      rows={2}
                      value={draftVal}
                      onChange={(e) =>
                        setStudentAnswerDraft((prev) => ({ ...prev, [hw.id]: e.target.value }))
                      }
                      maxLength={2000}
                      placeholder="Напишите ответ, ссылку на решение или отметку о выполнении..."
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                    <div className="flex justify-end">
                      <button
                        onClick={() => handleStudentSubmit(hw)}
                        disabled={savingSub === hw.id || !activeStudentId}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {savingSub === hw.id
                          ? 'Отправка...'
                          : studentSub?.status === 'submitted'
                            ? 'Обновить ответ'
                            : 'Сдать задание'}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Teacher Review Drawer */}
      {reviewHw && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
          <div className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-[#64748B] tabular-nums mb-1">
                  Проверка работ · Срок {formatRuDate(reviewHw.dueDate)}
                </div>
                <h2 className="text-lg font-bold text-[#0F172A]">{reviewHw.title}</h2>
              </div>
              <button
                onClick={() => setReviewHw(null)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9]">
              {(reviewHw.targetType === 'class'
                ? students
                : students.filter((s) => reviewHw.targetStudentIds.includes(s.id))
              ).map((stu) => {
                const sub = findSubmission(reviewHw.id, stu.id);
                const key = `${reviewHw.id}_${stu.id}`;
                const commentVal = teacherCommentDraft[key] ?? sub?.teacherComment ?? '';

                return (
                  <div key={stu.id} className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[#0F172A]">{stu.name}</div>
                        <div
                          className={`text-xs font-medium ${
                            SUB_STATUS_COLOR[sub?.status ?? 'assigned']
                          }`}
                        >
                          {SUB_STATUS_LABEL[sub?.status ?? 'assigned']}
                          {typeof sub?.grade === 'number' ? ` · Оценка ${sub.grade}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        {[5, 4, 3, 2].map((g) => (
                          <button
                            key={g}
                            disabled={savingSub === key}
                            onClick={() => handleTeacherGrade(reviewHw.id, stu.id, 'checked', g)}
                            className={`w-8 h-8 rounded-md text-xs font-mono font-semibold border transition-colors tabular-nums ${
                              sub?.grade === g
                                ? 'bg-[#467A27] text-white border-[#467A27]'
                                : 'bg-white text-[#0F172A] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                            }`}
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>

                    {sub?.answerText && (
                      <div className="text-xs text-[#334155] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 whitespace-pre-line">
                        {sub.answerText}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={commentVal}
                        onChange={(e) =>
                          setTeacherCommentDraft((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        maxLength={1000}
                        placeholder="Комментарий ученику..."
                        className="flex-1 rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs"
                      />
                      <button
                        disabled={savingSub === key}
                        onClick={() =>
                          handleTeacherGrade(reviewHw.id, stu.id, 'checked', sub?.grade)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#15803D] bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#BBF7D0] rounded-lg whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Зачесть
                      </button>
                      <button
                        disabled={savingSub === key}
                        onClick={() =>
                          handleTeacherGrade(reviewHw.id, stu.id, 'revision', sub?.grade)
                        }
                        className="px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded-lg whitespace-nowrap"
                      >
                        Доработать
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
