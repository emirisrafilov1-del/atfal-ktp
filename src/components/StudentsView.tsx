import React, { useState } from 'react';
import {
  Plus,
  Copy,
  Check,
  Trash2,
  MessageSquare,
  Settings,
  UserPlus,
  LogIn,
} from 'lucide-react';
import { getScheduleWeekdayLabel } from '../lib/dates';
import type {
  AttendanceRecord,
  ClassMember,
  ClassRoom,
  Homework,
  Student,
  Submission,
  UserMembership,
  UserRole,
} from '../types';

interface StudentsViewProps {
  role: UserRole;
  memberships: UserMembership[];
  activeClass: ClassRoom | null;
  members: ClassMember[];
  students: Student[];
  attendance: AttendanceRecord[];
  homeworks: Homework[];
  submissions: Submission[];
  onSelectClass: (classId: string) => void;
  onOpenCreateClass: () => void;
  onOpenEditClass: () => void;
  onOpenJoinClass: () => void;
  onAddStudent: (name: string, note: string) => Promise<void>;
  onDeleteStudent: (studentId: string) => Promise<void>;
  onMessageStudent: (studentId: string) => void;
}

export function StudentsView({
  role,
  memberships,
  activeClass,
  members,
  students,
  attendance,
  homeworks,
  submissions,
  onSelectClass,
  onOpenCreateClass,
  onOpenEditClass,
  onOpenJoinClass,
  onAddStudent,
  onDeleteStudent,
  onMessageStudent,
}: StudentsViewProps) {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    try {
      await onAddStudent(name.trim(), note.trim());
      setName('');
      setNote('');
    } finally {
      setAdding(false);
    }
  };

  const copyCode = async (code: string, id: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Classes Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Классы и ученики
            </h1>
            <p className="text-sm text-[#64748B] mt-1 tabular-nums">
              {memberships.length} классов · Ведите несколько параллелей и предметов из одного кабинета
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onOpenJoinClass}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-lg whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              Войти по коду
            </button>
            <button
              onClick={onOpenCreateClass}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Новый класс
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {memberships.map((m) => {
            const isActive = activeClass?.id === m.classId;
            return (
              <div
                key={m.classId}
                onClick={() => onSelectClass(m.classId)}
                className={`rounded-xl border p-5 cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-[#F2F8EC]/60 border-[#467A27]'
                    : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="text-xs text-[#64748B]">
                      {m.subject} · {m.role === 'teacher' ? 'Учитель' : 'Ученик'}
                    </div>
                    <h3 className="text-base font-semibold text-[#0F172A] mt-0.5">
                      {m.className}
                    </h3>
                  </div>
                  {isActive && role === 'teacher' && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEditClass();
                      }}
                      className="p-1.5 rounded-lg text-[#475569] hover:text-[#467A27] hover:bg-white"
                      title="Настройки класса"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {isActive && activeClass && (
                  <p className="text-xs text-[#64748B] mb-3 tabular-nums">
                    {getScheduleWeekdayLabel(activeClass.scheduleDays)}
                    {activeClass.lessonTime ? ` · ${activeClass.lessonTime}` : ''}
                    {activeClass.room ? ` · ${activeClass.room}` : ''}
                  </p>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0]/80">
                  <span className="text-xs text-[#64748B]">
                    Код: <span className="font-mono text-[#0F172A]">{m.joinCode}</span>
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      copyCode(m.joinCode, m.classId);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#467A27] hover:text-[#38631E]"
                  >
                    {copiedId === m.classId ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Скопировано
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Копировать
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Roster Section */}
      {activeClass && (
        <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Список учеников — {activeClass.name}
              </h2>
              <p className="text-xs text-[#64748B] tabular-nums">
                В журнале: {students.length} · Подключено в онлайн-чат: {members.length}
              </p>
            </div>
          </div>

          {role === 'teacher' && (
            <form
              onSubmit={handleAdd}
              className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
            >
              <div className="md:col-span-5">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Фамилия и имя ученика"
                  maxLength={100}
                  required
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-5">
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Заметка (необязательно)"
                  maxLength={300}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={adding}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg disabled:opacity-50 whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  Добавить
                </button>
              </div>
            </form>
          )}

          {students.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#64748B]">
              Учеников в этом классе пока нет. Добавьте их выше для ведения журнала и индивидуальных заданий.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-left text-xs font-semibold text-[#475569] bg-white">
                    <th className="py-3 px-6 w-12 tabular-nums">№</th>
                    <th className="py-3 px-4 min-w-[200px]">Ученик</th>
                    <th className="py-3 px-4 min-w-[180px]">Заметка</th>
                    <th className="py-3 px-4 text-right w-28">Ср. балл</th>
                    <th className="py-3 px-4 text-right w-24">ДЗ</th>
                    <th className="py-3 px-6 text-right w-32">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {students.map((stu, idx) => {
                    const grades = attendance
                      .filter((a) => a.studentId === stu.id && typeof a.grade === 'number')
                      .map((a) => a.grade as number);
                    const avg =
                      grades.length > 0
                        ? (grades.reduce((s, g) => s + g, 0) / grades.length).toFixed(2)
                        : '—';
                    const activeHws = homeworks.filter((h) => h.status === 'active');
                    const doneHw = activeHws.filter((hw) => {
                      const sub = submissions.find((s) => s.hwId === hw.id && s.studentId === stu.id);
                      return sub && (sub.status === 'submitted' || sub.status === 'checked');
                    }).length;

                    return (
                      <tr key={stu.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-6 font-mono text-xs text-[#64748B] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#0F172A]">{stu.name}</td>
                        <td className="py-3 px-4 text-xs text-[#64748B]">{stu.note || '—'}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                          {avg}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-[#475569] tabular-nums">
                          {doneHw}/{activeHws.length}
                        </td>
                        <td className="py-3 px-6 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => onMessageStudent(stu.id)}
                              className="p-1.5 rounded text-[#467A27] hover:bg-[#F2F8EC]"
                              title="Личное сообщение"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>
                            {role === 'teacher' && (
                              <button
                                onClick={() => onDeleteStudent(stu.id)}
                                className="p-1.5 rounded text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                                title="Удалить из списка"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
