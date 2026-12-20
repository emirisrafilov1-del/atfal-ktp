import { ArrowRight, BookOpen, Calendar, ClipboardCheck, Copy, Check, Plus, Send, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { formatRuDate, formatRuWeekday, getScheduleWeekdayLabel, todayIso } from '../lib/dates';
import { SCHOOL_BRAND } from '../lib/brand';
import type {
  AttendanceRecord,
  ClassRoom,
  Homework,
  KtpTopic,
  Lesson,
  NavSection,
  Student,
  UserRole,
} from '../types';

interface OverviewViewProps {
  classRoom: ClassRoom | null;
  role: UserRole;
  students: Student[];
  ktpTopics: KtpTopic[];
  lessons: Lesson[];
  homeworks: Homework[];
  attendance: AttendanceRecord[];
  onNavigate: (section: NavSection) => void;
  onOpenCreateClass: () => void;
  onOpenJoinClass: () => void;
  onSeedDemo: () => Promise<void>;
  seeding: boolean;
}

const BANNER_URL = '/src/assets/images/classroom_workspace_banner_1797794475959.jpg';

export function OverviewView({
  classRoom,
  role,
  students,
  ktpTopics,
  lessons,
  homeworks,
  attendance,
  onNavigate,
  onOpenCreateClass,
  onOpenJoinClass,
  onSeedDemo,
  seeding,
}: OverviewViewProps) {
  const [copiedCode, setCopiedCode] = useState(false);

  if (!classRoom) {
    return (
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
            <div className="flex items-center gap-3 mb-4">
              <img
                src={SCHOOL_BRAND.logoUrl}
                alt={SCHOOL_BRAND.name}
                className="w-12 h-12 rounded-full object-cover border border-[#E2E8E3] bg-white shrink-0"
              />
              <div>
                <div className="text-sm font-bold text-[#0F172A]">{SCHOOL_BRAND.name}</div>
                <a
                  href={SCHOOL_BRAND.telegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#467A27] hover:underline"
                >
                  <Send className="w-3 h-3" />
                  {SCHOOL_BRAND.telegramHandle}
                </a>
              </div>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] text-balance leading-[1.15] mb-4">
              Составьте КТП один раз — календарь и задания соберутся сами
            </h1>
            <p className="text-sm sm:text-base text-[#475569] leading-relaxed max-w-xl mb-8">
              Платформа {SCHOOL_BRAND.name} («{SCHOOL_BRAND.appSubtitle}») объединяет календарно-тематическое планирование, расписание уроков, выдачу домашних заданий, электронный журнал, архив, ИИ-помощника и чат классов.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={onOpenCreateClass}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Создать первый класс
              </button>
              <button
                onClick={onSeedDemo}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {seeding ? 'Загрузка примеров...' : 'Загрузить пример (2 класса)'}
              </button>
              <button
                onClick={onOpenJoinClass}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] transition-colors whitespace-nowrap"
              >
                Войти по коду ученика
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 relative min-h-[240px] bg-gradient-to-br from-[#F2F8EC] to-[#E2E8F0]">
            <img
              src={BANNER_URL}
              alt="Рабочий стол учителя с тетрадью и учебниками"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:absolute lg:inset-0"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { step: '01', title: 'КТП класса', desc: 'Учитель добавляет темы, разделы и количество часов.' },
            { step: '02', title: 'Умный календарь', desc: 'Темы автоматически распределяются по дням расписания.' },
            { step: '03', title: 'Карточка урока и ДЗ', desc: 'К каждому уроку прикрепляются материалы и домашние задания.' },
            { step: '04', title: 'Кабинет ученика и чат', desc: 'Ученики видят задания и общаются с учителем в реальном времени.' },
          ].map((item) => (
            <div key={item.step} className="bg-white border border-[#E2E8F0] rounded-xl p-5">
              <div className="font-mono text-xs font-medium text-[#467A27] tabular-nums mb-2">
                {item.step}
              </div>
              <h3 className="text-sm font-semibold text-[#0F172A] mb-1">{item.title}</h3>
              <p className="text-xs text-[#64748B] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const today = todayIso();
  const activeTopics = ktpTopics.filter((t) => !t.archived);
  const totalHours = activeTopics.reduce((sum, t) => sum + (t.hours || 0), 0);
  const activeLessons = lessons.filter((l) => l.status !== 'archived');
  const conductedLessons = lessons.filter((l) => l.status === 'conducted');
  const upcomingLessons = activeLessons
    .filter((l) => l.status === 'planned' && l.date >= today)
    .slice(0, 4);
  const fallbackUpcoming = upcomingLessons.length > 0 ? upcomingLessons : activeLessons.slice(0, 4);
  const activeHomeworks = homeworks.filter((h) => h.status === 'active').slice(0, 4);

  const grades = attendance.filter((a) => typeof a.grade === 'number').map((a) => a.grade as number);
  const avgGrade =
    grades.length > 0 ? (grades.reduce((s, g) => s + g, 0) / grades.length).toFixed(2) : '—';

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(classRoom.joinCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] mb-2">
              <span className="font-medium text-[#0F172A]">{SCHOOL_BRAND.name}</span>
              <span aria-hidden="true">·</span>
              <span>{classRoom.subject}</span>
              <span aria-hidden="true">·</span>
              <span>{classRoom.academicYear || '2026–2027'}</span>
              <span aria-hidden="true">·</span>
              <span>{getScheduleWeekdayLabel(classRoom.scheduleDays)}</span>
              {classRoom.lessonTime && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{classRoom.lessonTime}</span>
                </>
              )}
              {classRoom.room && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{classRoom.room}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <a
                href={SCHOOL_BRAND.telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#467A27] hover:underline font-medium"
              >
                <Send className="w-3 h-3" />
                {SCHOOL_BRAND.telegramHandle}
              </a>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] mb-2">
              {classRoom.name}
            </h1>
            {classRoom.description && (
              <p className="text-sm text-[#475569] max-w-2xl leading-relaxed">
                {classRoom.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-6 pt-5 border-t border-[#F1F5F9]">
            {role === 'teacher' ? (
              <>
                <button
                  onClick={() => onNavigate('ktp')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg transition-colors whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4" />
                  Открыть КТП
                </button>
                <button
                  onClick={() => onNavigate('ai')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0F172A] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-[#467A27]" />
                  ИИ-помощник
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => onNavigate('homework')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg transition-colors whitespace-nowrap"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  Мои задания
                </button>
                <button
                  onClick={() => onNavigate('calendar')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0F172A] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Calendar className="w-4 h-4 text-[#467A27]" />
                  Расписание
                </button>
              </>
            )}

            <button
              onClick={copyCode}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] border border-[#E2E8F0] rounded-lg transition-colors ml-auto whitespace-nowrap"
              title="Скопировать код для входа учеников в чат и класс"
            >
              <span className="font-mono text-[#0F172A]">{classRoom.joinCode}</span>
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-[#15803D]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedCode ? 'Скопировано' : 'Код класса'}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 relative min-h-[180px] bg-gradient-to-br from-[#F2F8EC] to-[#E2E8F0] border-t lg:border-t-0 lg:border-l border-[#E2E8F0]">
          <img
            src={BANNER_URL}
            alt="Рабочий стол учителя"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover lg:absolute lg:inset-0"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="text-xs text-[#64748B] mb-1">Тем / часов в КТП</div>
          <div className="text-2xl font-bold text-[#0F172A] tabular-nums">
            {activeTopics.length} <span className="text-sm font-medium text-[#64748B]">/ {totalHours} ч</span>
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="text-xs text-[#64748B] mb-1">Проведено уроков</div>
          <div className="text-2xl font-bold text-[#0F172A] tabular-nums">
            {conductedLessons.length}{' '}
            <span className="text-sm font-medium text-[#64748B]">из {activeLessons.length}</span>
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="text-xs text-[#64748B] mb-1">Учеников в классе</div>
          <div className="text-2xl font-bold text-[#0F172A] tabular-nums">{students.length}</div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="text-xs text-[#64748B] mb-1">Средний балл класса</div>
          <div className="text-2xl font-bold text-[#0F172A] tabular-nums">{avgGrade}</div>
        </div>
      </div>

      {/* Workflow Ribbon */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {[
            { num: '1', label: 'Составить КТП', sub: `${activeTopics.length} тем`, target: 'ktp' as NavSection },
            { num: '2', label: 'Календарь уроков', sub: `${activeLessons.length} уроков`, target: 'calendar' as NavSection },
            { num: '3', label: 'Домашнее задание', sub: `${homeworks.filter((h) => h.status === 'active').length} активных`, target: 'homework' as NavSection },
            { num: '4', label: 'Чат с учениками', sub: 'Firebase Anonymous', target: 'chat' as NavSection },
          ].map((step, idx, arr) => (
            <div key={step.num} className="flex items-center gap-3 flex-1">
              <button
                onClick={() => onNavigate(step.target)}
                className="flex items-center gap-3 text-left group w-full rounded-lg p-2 -m-2 hover:bg-[#F8FAFC] transition-colors"
              >
                <span className="w-7 h-7 rounded-lg bg-[#F2F8EC] text-[#467A27] text-xs font-semibold font-mono flex items-center justify-center shrink-0 tabular-nums">
                  {step.num}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[#0F172A] group-hover:text-[#467A27] transition-colors truncate">
                    {step.label}
                  </span>
                  <span className="block text-xs text-[#64748B] tabular-nums truncate">
                    {step.sub}
                  </span>
                </span>
              </button>
              {idx < arr.length - 1 && (
                <ArrowRight className="w-4 h-4 text-[#CBD5E1] hidden md:block shrink-0" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Two-Column Schedule & Homework */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
            <h2 className="text-base font-semibold text-[#0F172A]">Ближайшие уроки</h2>
            <button
              onClick={() => onNavigate('calendar')}
              className="text-xs font-medium text-[#467A27] hover:text-[#38631E] whitespace-nowrap"
            >
              Весь календарь
            </button>
          </div>
          {fallbackUpcoming.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-[#64748B] mb-3">
                Календарь пока пуст. Добавьте темы в КТП и нажмите «Сформировать календарь».
              </p>
              <button
                onClick={() => onNavigate('ktp')}
                className="text-sm font-medium text-[#467A27] hover:underline"
              >
                Перейти в КТП
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {fallbackUpcoming.map((lesson) => (
                <li
                  key={lesson.id}
                  className="px-6 py-4 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  onClick={() => onNavigate('calendar')}
                >
                  <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1 tabular-nums">
                    <span>Урок №{lesson.lessonNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {formatRuDate(lesson.date)} ({formatRuWeekday(lesson.date)})
                    </span>
                    {lesson.time && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{lesson.time}</span>
                      </>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-[#0F172A] mb-0.5">
                    {lesson.title}
                  </div>
                  <div className="text-xs text-[#64748B]">
                    {lesson.unit || lesson.lessonType || 'Урок по плану'}
                    {' · '}
                    <span
                      className={
                        lesson.status === 'conducted'
                          ? 'text-[#15803D]'
                          : lesson.status === 'cancelled'
                            ? 'text-[#B91C1C]'
                            : 'text-[#475569]'
                      }
                    >
                      {lesson.status === 'conducted'
                        ? 'Проведён'
                        : lesson.status === 'cancelled'
                          ? 'Отменён'
                          : 'Запланирован'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
            <h2 className="text-base font-semibold text-[#0F172A]">Активные домашние задания</h2>
            <button
              onClick={() => onNavigate('homework')}
              className="text-xs font-medium text-[#467A27] hover:text-[#38631E] whitespace-nowrap"
            >
              Все задания
            </button>
          </div>
          {activeHomeworks.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-[#64748B] mb-3">
                Активных домашних заданий пока нет.
              </p>
              {role === 'teacher' && (
                <button
                  onClick={() => onNavigate('homework')}
                  className="text-sm font-medium text-[#467A27] hover:underline"
                >
                  Выдать задание
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {activeHomeworks.map((hw) => {
                const overdue = hw.dueDate < today;
                return (
                  <li
                    key={hw.id}
                    className="px-6 py-4 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    onClick={() => onNavigate('homework')}
                  >
                    <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1 tabular-nums">
                      <span className={overdue ? 'text-[#B91C1C] font-medium' : ''}>
                        Срок: {formatRuDate(hw.dueDate)}
                        {overdue ? ' (просрочено)' : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {hw.targetType === 'class'
                          ? 'Всему классу'
                          : `Индивидуально (${hw.targetStudentIds.length})`}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-[#0F172A] mb-0.5">{hw.title}</div>
                    {hw.description && (
                      <p className="text-xs text-[#64748B] line-clamp-2 leading-relaxed">
                        {hw.description}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
