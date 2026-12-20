import { useState, useMemo } from 'react';
import { Download } from 'lucide-react';
import { formatRuDateShort } from '../lib/dates';
import type {
  AttendanceRecord,
  AttendanceStatus,
  ClassRoom,
  Homework,
  Lesson,
  Student,
  Submission,
  UserRole,
} from '../types';

interface JournalViewProps {
  classRoom: ClassRoom;
  role: UserRole;
  students: Student[];
  lessons: Lesson[];
  attendance: AttendanceRecord[];
  homeworks: Homework[];
  submissions: Submission[];
  onUpsertAttendance: (data: {
    lessonId: string;
    studentId: string;
    present: AttendanceStatus;
    grade?: number;
  }) => Promise<void>;
  onGoToStudents: () => void;
}

const PRESENCE_LABEL: Record<AttendanceStatus, string> = {
  present: 'П',
  absent: 'Н',
  late: 'О',
  excused: 'Б',
};

const PRESENCE_TITLE: Record<AttendanceStatus, string> = {
  present: 'Присутствовал',
  absent: 'Отсутствовал',
  late: 'Опоздал',
  excused: 'Болезнь / ув. причина',
};

const PRESENCE_CLASS: Record<AttendanceStatus, string> = {
  present: 'text-[#15803D]',
  absent: 'text-[#B91C1C] font-semibold',
  late: 'text-[#B45309] font-semibold',
  excused: 'text-[#475569]',
};

export function JournalView({
  classRoom,
  role,
  students,
  lessons,
  attendance,
  homeworks,
  submissions,
  onUpsertAttendance,
  onGoToStudents,
}: JournalViewProps) {
  const [editingCell, setEditingCell] = useState<{
    lessonId: string;
    studentId: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const journalLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.status !== 'archived' && l.status !== 'cancelled')
        .sort((a, b) => a.date.localeCompare(b.date) || a.lessonNumber - b.lessonNumber)
        .slice(0, 14),
    [lessons],
  );

  const attMap = useMemo(() => {
    const m = new Map<string, AttendanceRecord>();
    attendance.forEach((a) => m.set(`${a.lessonId}_${a.studentId}`, a));
    return m;
  }, [attendance]);

  const handleSetCell = async (
    lessonId: string,
    studentId: string,
    present: AttendanceStatus,
    grade?: number,
  ) => {
    setSaving(true);
    try {
      await onUpsertAttendance({ lessonId, studentId, present, grade });
      setEditingCell(null);
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const headers = [
      'Ученик',
      ...journalLessons.map((l) => `${formatRuDateShort(l.date)} (${l.lessonNumber})`),
      'Средний балл',
      'Посещаемость %',
      'Сдано ДЗ',
    ];
    const rows = students.map((stu) => {
      const cells = journalLessons.map((les) => {
        const rec = attMap.get(`${les.id}_${stu.id}`);
        if (!rec) return '';
        return rec.grade ? `${rec.grade}` : PRESENCE_LABEL[rec.present];
      });
      const stuGrades = attendance
        .filter((a) => a.studentId === stu.id && typeof a.grade === 'number')
        .map((a) => a.grade as number);
      const avg =
        stuGrades.length > 0
          ? (stuGrades.reduce((s, g) => s + g, 0) / stuGrades.length).toFixed(2)
          : '';
      const stuAtt = attendance.filter((a) => a.studentId === stu.id);
      const presentCount = stuAtt.filter(
        (a) => a.present === 'present' || a.present === 'late',
      ).length;
      const attPct = stuAtt.length > 0 ? Math.round((presentCount / stuAtt.length) * 100) : '';
      const doneHw = submissions.filter(
        (s) => s.studentId === stu.id && (s.status === 'submitted' || s.status === 'checked'),
      ).length;
      return [stu.name, ...cells, avg, attPct, `${doneHw}/${homeworks.length}`];
    });
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zhurnal-${classRoom.joinCode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Журнал класса</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Оценки, посещаемость (П — присутствовал, Н — не был, О — опоздал, Б — болезнь) и выполнение ДЗ
          </p>
        </div>

        <button
          onClick={exportCsv}
          disabled={students.length === 0}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-lg disabled:opacity-50 whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Скачать CSV
        </button>
      </div>

      {students.length === 0 || journalLessons.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-[#0F172A] mb-1">
            Для заполнения журнала нужны ученики и уроки
          </p>
          <p className="text-xs text-[#64748B] mb-5">
            Добавьте учеников в разделе «Классы и ученики» и сформируйте календарь из КТП.
          </p>
          <button
            onClick={onGoToStudents}
            className="px-4 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg"
          >
            Добавить учеников
          </button>
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                  <th className="py-3 px-4 text-left sticky left-0 bg-[#F8FAFC] min-w-[200px] border-r border-[#E2E8F0] z-10">
                    Ученик
                  </th>
                  {journalLessons.map((les) => (
                    <th
                      key={les.id}
                      className="py-2.5 px-2 text-center min-w-[58px] border-r border-[#F1F5F9] font-mono tabular-nums"
                      title={les.title}
                    >
                      <div className="text-[#0F172A]">{formatRuDateShort(les.date)}</div>
                      <div className="text-[10px] font-normal text-[#64748B]">№{les.lessonNumber}</div>
                    </th>
                  ))}
                  <th className="py-3 px-3 text-right min-w-[82px]">Ср. балл</th>
                  <th className="py-3 px-3 text-right min-w-[78px]">Посещ.</th>
                  <th className="py-3 px-3 text-right min-w-[72px]">ДЗ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {students.map((stu) => {
                  const stuGrades = attendance
                    .filter((a) => a.studentId === stu.id && typeof a.grade === 'number')
                    .map((a) => a.grade as number);
                  const avg =
                    stuGrades.length > 0
                      ? (stuGrades.reduce((s, g) => s + g, 0) / stuGrades.length).toFixed(2)
                      : '—';
                  const stuAtt = attendance.filter((a) => a.studentId === stu.id);
                  const presentCount = stuAtt.filter(
                    (a) => a.present === 'present' || a.present === 'late',
                  ).length;
                  const attPct =
                    stuAtt.length > 0 ? `${Math.round((presentCount / stuAtt.length) * 100)}%` : '—';

                  const activeHws = homeworks.filter((h) => h.status === 'active');
                  const doneCount = activeHws.filter((hw) => {
                    const sub = submissions.find((s) => s.hwId === hw.id && s.studentId === stu.id);
                    return sub && (sub.status === 'submitted' || sub.status === 'checked');
                  }).length;

                  return (
                    <tr key={stu.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 px-4 font-medium text-[#0F172A] sticky left-0 bg-white border-r border-[#E2E8F0]">
                        {stu.name}
                      </td>
                      {journalLessons.map((les) => {
                        const rec = attMap.get(`${les.id}_${stu.id}`);
                        const isOpen =
                          editingCell?.lessonId === les.id && editingCell?.studentId === stu.id;
                        return (
                          <td
                            key={les.id}
                            className="p-1 text-center border-r border-[#F1F5F9] relative"
                          >
                            <button
                              type="button"
                              disabled={role !== 'teacher'}
                              onClick={() =>
                                setEditingCell(
                                  isOpen ? null : { lessonId: les.id, studentId: stu.id },
                                )
                              }
                              title={
                                rec
                                  ? `${PRESENCE_TITLE[rec.present]}${rec.grade ? `, оценка ${rec.grade}` : ''}`
                                  : 'Нажмите, чтобы поставить оценку или отметку'
                              }
                              className={`w-full h-9 rounded-md font-mono text-xs tabular-nums transition-colors ${
                                role === 'teacher' ? 'hover:bg-[#F2F8EC]' : 'cursor-default'
                              }`}
                            >
                              {rec?.grade ? (
                                <span
                                  className={`font-semibold ${
                                    rec.grade >= 4
                                      ? 'text-[#15803D]'
                                      : rec.grade === 3
                                        ? 'text-[#B45309]'
                                        : 'text-[#B91C1C]'
                                  }`}
                                >
                                  {rec.grade}
                                  {rec.present !== 'present' && (
                                    <span className="text-[10px] opacity-80 ml-0.5">
                                      {PRESENCE_LABEL[rec.present]}
                                    </span>
                                  )}
                                </span>
                              ) : rec ? (
                                <span className={PRESENCE_CLASS[rec.present]}>
                                  {PRESENCE_LABEL[rec.present]}
                                </span>
                              ) : (
                                <span className="text-[#CBD5E1]">·</span>
                              )}
                            </button>

                            {isOpen && role === 'teacher' && (
                              <div className="absolute z-30 left-1/2 -translate-x-1/2 top-11 w-48 bg-white border border-[#CBD5E1] rounded-lg shadow-lg p-2 space-y-2 text-left">
                                <div className="text-[11px] font-medium text-[#64748B]">
                                  Оценка
                                </div>
                                <div className="grid grid-cols-4 gap-1">
                                  {[5, 4, 3, 2].map((g) => (
                                    <button
                                      key={g}
                                      disabled={saving}
                                      onClick={() =>
                                        handleSetCell(
                                          les.id,
                                          stu.id,
                                          rec?.present ?? 'present',
                                          g,
                                        )
                                      }
                                      className="h-7 rounded border border-[#CBD5E1] text-xs font-mono font-semibold hover:bg-[#F2F8EC] hover:border-[#467A27]"
                                    >
                                      {g}
                                    </button>
                                  ))}
                                </div>
                                <div className="text-[11px] font-medium text-[#64748B] pt-1">
                                  Посещаемость
                                </div>
                                <div className="grid grid-cols-4 gap-1">
                                  {(['present', 'absent', 'late', 'excused'] as AttendanceStatus[]).map(
                                    (st) => (
                                      <button
                                        key={st}
                                        disabled={saving}
                                        onClick={() =>
                                          handleSetCell(les.id, stu.id, st, rec?.grade)
                                        }
                                        title={PRESENCE_TITLE[st]}
                                        className="h-7 rounded border border-[#CBD5E1] text-xs font-mono font-medium hover:bg-[#F1F5F9]"
                                      >
                                        {PRESENCE_LABEL[st]}
                                      </button>
                                    ),
                                  )}
                                </div>
                              </div>
                            )}
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-3 text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                        {avg}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-[#475569] tabular-nums">
                        {attPct}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-[#475569] tabular-nums">
                        {doneCount}/{activeHws.length}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
