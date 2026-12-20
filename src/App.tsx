import { useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  LayoutGrid,
  BookOpen,
  Calendar,
  ClipboardCheck,
  Table2,
  Users,
  MessageSquare,
  Sparkles,
  Archive,
  Menu,
  X,
  Plus,
  LogIn,
  ShieldAlert,
  Send,
} from 'lucide-react';
import { SCHOOL_BRAND } from './lib/brand';
import {
  auth,
  FIREBASE_PROJECT_ID,
  signInAnonymousUser,
  signInWithGoogleUser,
} from './lib/firebase';
import {
  ensureUserProfile,
  updateUserProfile,
  subscribeMemberships,
  createClassRoom,
  updateClassRoom,
  joinClassByCode,
  getClassSnapshotData,
  addStudent,
  deleteStudent,
  addKtpTopic,
  addKtpTopicsBatch,
  updateKtpTopic,
  deleteKtpTopic,
  rebuildCalendarFromKtp,
  addSingleLesson,
  updateLesson,
  deleteLesson,
  addHomework,
  updateHomework,
  deleteHomework,
  upsertSubmission,
  upsertAttendance,
  sendChatMessage,
} from './lib/firestoreService';
import { seedDemoClasses } from './lib/demoData';
import { todayIso } from './lib/dates';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ClassModal, JoinClassModal } from './components/ClassModal';
import { OverviewView } from './components/OverviewView';
import { KtpView } from './components/KtpView';
import { CalendarView } from './components/CalendarView';
import { HomeworkView } from './components/HomeworkView';
import { JournalView } from './components/JournalView';
import { StudentsView } from './components/StudentsView';
import { ChatView } from './components/ChatView';
import { AiAssistantView, type AiMode } from './components/AiAssistantView';
import { ArchiveView } from './components/ArchiveView';
import type {
  AiKtpDraftItem,
  AttendanceRecord,
  AttendanceStatus,
  ChatChannel,
  ClassMember,
  ClassRoom,
  Homework,
  HomeworkTargetType,
  KtpTopic,
  Lesson,
  NavSection,
  Student,
  Submission,
  SubmissionStatus,
  UserMembership,
  UserRole,
} from './types';

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Обзор', icon: LayoutGrid },
  { id: 'ktp', label: 'КТП', icon: BookOpen },
  { id: 'calendar', label: 'Календарь', icon: Calendar },
  { id: 'homework', label: 'Задания', icon: ClipboardCheck },
  { id: 'journal', label: 'Журнал', icon: Table2 },
  { id: 'students', label: 'Классы', icon: Users },
  { id: 'chat', label: 'Общение', icon: MessageSquare },
  { id: 'ai', label: 'ИИ-помощник', icon: Sparkles },
  { id: 'archive', label: 'Архив', icon: Archive },
];

const MOBILE_NAV: { id: NavSection; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Обзор', icon: LayoutGrid },
  { id: 'ktp', label: 'КТП', icon: BookOpen },
  { id: 'calendar', label: 'Календарь', icon: Calendar },
  { id: 'homework', label: 'Задания', icon: ClipboardCheck },
  { id: 'chat', label: 'Чат', icon: MessageSquare },
];

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [anonErrorCode, setAnonErrorCode] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [displayName, setDisplayName] = useState<string>(SCHOOL_BRAND.defaultTeacherName);
  const [role, setRole] = useState<UserRole>('teacher');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState<string>(SCHOOL_BRAND.defaultTeacherName);

  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [activeClassId, setActiveClassId] = useState<string | null>(null);
  const [classRoom, setClassRoom] = useState<ClassRoom | null>(null);
  const [members, setMembers] = useState<ClassMember[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [ktpTopics, setKtpTopics] = useState<KtpTopic[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loadingClass, setLoadingClass] = useState(false);

  const [section, setSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [chatInitChannel, setChatInitChannel] = useState<ChatChannel>('announcements');
  const [chatDirectThread, setChatDirectThread] = useState<string | null>(null);
  const [aiInitMode, setAiInitMode] = useState<AiMode>('homework');
  const [activeStudentId, setActiveStudentId] = useState<string>('');
  const [toast, setToast] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3200);
  }, []);

  // Auth listener + automatic anonymous login attempt
  useEffect(() => {
    let attemptedAnon = false;
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        setAuthReady(true);
        setAnonErrorCode(null);
        try {
          const prof = await ensureUserProfile(
            currentUser.uid,
            currentUser.displayName || SCHOOL_BRAND.defaultTeacherName,
            'teacher',
          );
          setDisplayName(prof.displayName);
          setNameDraft(prof.displayName);
          setRole(prof.role);
        } catch (err) {
          console.error('Profile init error:', err);
        }
      } else if (!attemptedAnon) {
        attemptedAnon = true;
        const { user: anonUser, errorCode } = await signInAnonymousUser();
        if (!anonUser) {
          setAnonErrorCode(errorCode);
          setAuthReady(true);
        }
      } else {
        setUser(null);
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Subscribe to user's class memberships
  useEffect(() => {
    if (!authReady || !user?.uid) return;
    const unsub = subscribeMemberships(user.uid, (items) => {
      setMemberships(items);
      setActiveClassId((prev) => {
        if (prev && items.some((m) => m.classId === prev)) return prev;
        return items[0]?.classId ?? null;
      });
    });
    return unsub;
  }, [authReady, user?.uid]);

  const loadClassData = useCallback(async (classId: string) => {
    setLoadingClass(true);
    try {
      const snap = await getClassSnapshotData(classId);
      setClassRoom(snap.classRoom);
      setMembers(snap.members);
      setStudents(snap.students);
      setKtpTopics(snap.ktpTopics);
      setLessons(snap.lessons);
      setHomeworks(snap.homeworks);
      setSubmissions(snap.submissions);
      setAttendance(snap.attendance);
      setActiveStudentId((prev) =>
        prev && snap.students.some((s) => s.id === prev)
          ? prev
          : snap.students[0]?.id ?? '',
      );
    } finally {
      setLoadingClass(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user?.uid || !activeClassId) {
      setClassRoom(null);
      return;
    }
    void loadClassData(activeClassId);
  }, [authReady, user?.uid, activeClassId, loadClassData]);

  const isClassOwner = Boolean(classRoom && user && classRoom.ownerId === user.uid);

  const handleRetryAnonymous = async () => {
    setAuthBusy(true);
    try {
      const { errorCode } = await signInAnonymousUser();
      setAnonErrorCode(errorCode);
      if (errorCode) {
        showToast('Включите Anonymous в Firebase Console → Authentication.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      const { errorCode } = await signInWithGoogleUser();
      if (errorCode) {
        showToast(`Не удалось войти через Google (${errorCode}).`);
      } else {
        setAnonErrorCode(null);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveName = async () => {
    if (!user || !nameDraft.trim()) return;
    const clean = nameDraft.trim().slice(0, 80);
    setDisplayName(clean);
    setEditingName(false);
    await updateUserProfile(user.uid, { displayName: clean, role });
    showToast('Имя обновлено.');
  };

  const handleSwitchRole = async (nextRole: UserRole) => {
    setRole(nextRole);
    if (user) {
      await updateUserProfile(user.uid, { displayName, role: nextRole });
    }
  };

  const handleSaveClass = async (data: {
    name: string;
    subject: string;
    grade: string;
    academicYear: string;
    description: string;
    scheduleDays: number[];
    startDate: string;
    lessonTime: string;
    room: string;
  }) => {
    if (editingClass) {
      await updateClassRoom(editingClass.id, data);
      await loadClassData(editingClass.id);
      showToast('Настройки класса сохранены.');
    } else {
      const created = await createClassRoom({
        ...data,
        teacherDisplayName: displayName,
      });
      setActiveClassId(created.id);
      showToast(`Класс «${created.name}» создан.`);
    }
    setEditingClass(null);
  };

  const handleJoinClass = async (code: string, studentName: string) => {
    const res = await joinClassByCode(code, studentName);
    if (!res) {
      throw new Error('Класс с таким кодом не найден.');
    }
    setDisplayName(studentName);
    setActiveClassId(res.classId);
    setRole('student');
    setSection('chat');
    showToast(`Вы подключились к классу «${res.className}».`);
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const firstId = await seedDemoClasses(displayName);
      setActiveClassId(firstId);
      showToast('Загружены 3 курса Atfal’ School: Тасхих, ИИ в образовании и Русский ОГЭ.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Не удалось загрузить пример.');
    } finally {
      setSeeding(false);
    }
  };

  // --- КТП ---
  const handleAddKtpTopic = async (data: {
    title: string;
    unit: string;
    hours: number;
    lessonType: string;
    objective: string;
    materials: string;
  }) => {
    if (!classRoom) return;
    const maxOrder = ktpTopics.reduce((m, t) => Math.max(m, t.order), 0);
    const created = await addKtpTopic(classRoom.id, { ...data, order: maxOrder + 1 });
    setKtpTopics((prev) => [...prev, created]);
    showToast('Тема добавлена в КТП.');
  };

  const handleUpdateKtpTopic = async (id: string, data: Partial<KtpTopic>) => {
    if (!classRoom) return;
    await updateKtpTopic(classRoom.id, id, data);
    setKtpTopics((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...data } : t)).sort((a, b) => a.order - b.order),
    );
  };

  const handleDeleteKtpTopic = async (id: string) => {
    if (!classRoom) return;
    await deleteKtpTopic(classRoom.id, id);
    setKtpTopics((prev) => prev.filter((t) => t.id !== id));
    showToast('Тема удалена из КТП.');
  };

  const handleGenerateCalendar = async (replacePlannedOnly: boolean) => {
    if (!classRoom) return;
    const nextLessons = await rebuildCalendarFromKtp(
      classRoom,
      ktpTopics,
      lessons,
      replacePlannedOnly,
    );
    setLessons(nextLessons);
    showToast('Календарь уроков сформирован из КТП.');
    setSection('calendar');
  };

  // --- Lessons ---
  const handleAddLesson = async (data: {
    title: string;
    date: string;
    time: string;
    unit: string;
    lessonType: string;
    objective: string;
    materials: string;
  }) => {
    if (!classRoom) return;
    const created = await addSingleLesson(classRoom.id, {
      ...data,
      lessonNumber: lessons.length + 1,
    });
    setLessons((prev) =>
      [...prev, created].sort((a, b) => a.date.localeCompare(b.date) || a.lessonNumber - b.lessonNumber),
    );
    showToast('Урок добавлен в календарь.');
  };

  const handleUpdateLesson = async (id: string, data: Partial<Lesson>) => {
    if (!classRoom) return;
    await updateLesson(classRoom.id, id, data);
    setLessons((prev) =>
      prev
        .map((l) => (l.id === id ? { ...l, ...data } : l))
        .sort((a, b) => a.date.localeCompare(b.date) || a.lessonNumber - b.lessonNumber),
    );
    showToast('Карточка урока обновлена.');
  };

  const handleDeleteLesson = async (id: string) => {
    if (!classRoom) return;
    await deleteLesson(classRoom.id, id);
    setLessons((prev) => prev.filter((l) => l.id !== id));
    showToast('Урок удалён.');
  };

  // --- Homework ---
  const handleAddHomework = async (data: {
    lessonId?: string;
    title: string;
    description: string;
    dueDate: string;
    targetType: HomeworkTargetType;
    targetStudentIds: string[];
  }) => {
    if (!classRoom) return;
    const created = await addHomework(classRoom.id, data);
    setHomeworks((prev) => [created, ...prev]);
    showToast('Домашнее задание опубликовано.');
  };

  const handleUpdateHomework = async (id: string, data: Partial<Homework>) => {
    if (!classRoom) return;
    await updateHomework(classRoom.id, id, data);
    setHomeworks((prev) => prev.map((h) => (h.id === id ? { ...h, ...data } : h)));
  };

  const handleDeleteHomework = async (id: string) => {
    if (!classRoom) return;
    await deleteHomework(classRoom.id, id);
    setHomeworks((prev) => prev.filter((h) => h.id !== id));
    showToast('Задание удалено.');
  };

  const handleUpsertSubmission = async (data: {
    hwId: string;
    studentId: string;
    status: SubmissionStatus;
    answerText?: string;
    teacherComment?: string;
    grade?: number;
  }) => {
    if (!classRoom) return;
    const saved = await upsertSubmission(classRoom.id, data, role === 'teacher' && isClassOwner);
    setSubmissions((prev) => {
      const idx = prev.findIndex((s) => s.hwId === data.hwId && s.studentId === data.studentId);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...saved };
        return copy;
      }
      return [...prev, saved];
    });
    showToast(role === 'student' ? 'Ответ отправлен учителю.' : 'Оценка сохранена.');
  };

  // --- Attendance ---
  const handleUpsertAttendance = async (data: {
    lessonId: string;
    studentId: string;
    present: AttendanceStatus;
    grade?: number;
  }) => {
    if (!classRoom) return;
    const saved = await upsertAttendance(classRoom.id, data);
    setAttendance((prev) => {
      const idx = prev.findIndex(
        (a) => a.lessonId === data.lessonId && a.studentId === data.studentId,
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...saved };
        return copy;
      }
      return [...prev, saved];
    });
  };

  // --- Students ---
  const handleAddStudent = async (name: string, note: string) => {
    if (!classRoom) return;
    const maxOrder = students.reduce((m, s) => Math.max(m, s.order), 0);
    const created = await addStudent(classRoom.id, { name, note, order: maxOrder + 1 });
    setStudents((prev) => [...prev, created]);
    if (!activeStudentId) setActiveStudentId(created.id);
    showToast('Ученик добавлен в журнал.');
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (!classRoom) return;
    await deleteStudent(classRoom.id, studentId);
    setStudents((prev) => prev.filter((s) => s.id !== studentId));
    showToast('Ученик удалён из списка.');
  };

  // --- AI Imports ---
  const handleSaveAiKtp = async (items: AiKtpDraftItem[]) => {
    if (!classRoom) return;
    const maxOrder = ktpTopics.reduce((m, t) => Math.max(m, t.order), 0);
    const created = await addKtpTopicsBatch(classRoom.id, items, maxOrder + 1);
    setKtpTopics((prev) => [...prev, ...created]);
    showToast(`Добавлено ${created.length} тем в КТП.`);
  };

  const handleSaveAiHw = async (title: string, description: string) => {
    await handleAddHomework({
      title,
      description,
      dueDate: todayIso(),
      targetType: 'class',
      targetStudentIds: [],
    });
  };

  const handlePostAiAnnouncement = async (text: string) => {
    if (!classRoom) return;
    await sendChatMessage(classRoom.id, {
      channel: 'announcements',
      threadId: 'all',
      senderName: displayName,
      senderRole: 'teacher',
      text,
    });
    showToast('Объявление опубликовано в канале класса.');
  };

  // Loading auth screen
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAFCF7] flex items-center justify-center p-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <img
            src={SCHOOL_BRAND.logoUrl}
            alt={SCHOOL_BRAND.name}
            className="w-20 h-20 rounded-full object-cover border border-[#E2E8E3] bg-white"
          />
          <div className="text-2xl font-bold tracking-tight text-[#0F172A]">{SCHOOL_BRAND.name}</div>
          <p className="text-sm text-[#64748B]">Подключение к Firebase...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated gate (e.g. if Anonymous Auth is disabled in Firebase Console)
  if (!user) {
    const anonDisabled =
      anonErrorCode?.includes('operation-not-allowed') ||
      anonErrorCode?.includes('admin-restricted-operation');
    return (
      <div className="min-h-screen bg-[#FAFCF7] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-[#E2E8E3] rounded-xl p-8 space-y-5">
          <div className="flex items-center gap-4">
            <img
              src={SCHOOL_BRAND.logoUrl}
              alt={SCHOOL_BRAND.name}
              className="w-16 h-16 rounded-full object-cover border border-[#E2E8E3] shrink-0 bg-white"
            />
            <div>
              <div className="text-2xl font-bold tracking-tight text-[#0F172A]">{SCHOOL_BRAND.name}</div>
              <p className="text-xs text-[#64748B] mt-0.5">
                {SCHOOL_BRAND.appSubtitle} · Учебный процесс и чат классов
              </p>
            </div>
          </div>
          <p className="text-sm text-[#475569] leading-relaxed">
            Единая система для ведения классов, КТП, расписания, домашних заданий, журнала и чата в реальном времени.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={SCHOOL_BRAND.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#467A27] hover:text-[#38631E] hover:underline"
            >
              <Send className="w-3.5 h-3.5" />
              Telegram: {SCHOOL_BRAND.telegramHandle}
            </a>
            <span className="text-[#CBD6C3]" aria-hidden="true">·</span>
            <a
              href={SCHOOL_BRAND.reviewsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-[#435445] hover:text-[#467A27] hover:underline"
            >
              Отзывы о школе
            </a>
          </div>

          {anonDisabled && (
            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-4 space-y-2 text-xs text-[#92400E] leading-relaxed">
              <div className="flex items-center gap-2 font-semibold text-[#78350F]">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                Нужно включить Anonymous Auth в Firebase Console
              </div>
              <ol className="list-decimal list-inside space-y-1">
                <li>
                  Откройте проект <span className="font-mono">{FIREBASE_PROJECT_ID}</span> в Firebase Console.
                </li>
                <li>Перейдите в Authentication → Sign-in method.</li>
                <li>Выберите <strong>Anonymous</strong>, включите переключатель и нажмите Save.</li>
                <li>Вернитесь сюда и нажмите «Войти анонимно» (или войдите через Google прямо сейчас).</li>
              </ol>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleRetryAnonymous}
              disabled={authBusy}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#467A27] hover:bg-[#38631E] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              Войти анонимно (чат)
            </button>
            <button
              onClick={handleGoogleSignIn}
              disabled={authBusy}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0F172A] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              Войти через Google
            </button>
          </div>
        </div>
      </div>
    );
  }

  const requiresClass = section !== 'overview' && section !== 'students';

  return (
    <div className="min-h-screen bg-[#FAFCF7] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-[256px] shrink-0 bg-white border-r border-[#E2E8E3] sticky top-0 h-screen">
        <div className="px-4 py-4 border-b border-[#E2E8E3] flex items-center gap-3">
          <img
            src={SCHOOL_BRAND.logoUrl}
            alt={SCHOOL_BRAND.name}
            className="w-11 h-11 rounded-full object-cover border border-[#E2E8E3] shrink-0 bg-white"
          />
          <div className="min-w-0">
            <div className="text-base font-extrabold tracking-tight text-[#0F172A] truncate">
              {SCHOOL_BRAND.name}
            </div>
            <div className="text-xs text-[#64748B] truncate">{SCHOOL_BRAND.appSubtitle}</div>
          </div>
        </div>

        {/* Class Switcher */}
        <div className="px-4 py-4 border-b border-[#E2E8F0] space-y-2.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Активный класс</span>
            <button
              onClick={() => {
                setEditingClass(null);
                setClassModalOpen(true);
              }}
              className="text-[#467A27] hover:text-[#38631E] inline-flex items-center gap-0.5 font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              Новый
            </button>
          </div>
          {memberships.length > 0 ? (
            <select
              value={activeClassId ?? ''}
              onChange={(e) => setActiveClassId(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-2 text-sm font-medium text-[#0F172A] focus:border-[#467A27] focus:outline-none"
            >
              {memberships.map((m) => (
                <option key={m.classId} value={m.classId}>
                  {m.className}
                </option>
              ))}
            </select>
          ) : (
            <div className="text-xs text-[#64748B]">Пока нет классов</div>
          )}

          {/* Role Toggle */}
          <div className="grid grid-cols-2 p-0.5 bg-[#F1F5F9] rounded-lg text-xs">
            <button
              onClick={() => handleSwitchRole('teacher')}
              className={`py-1.5 rounded-md font-medium transition-colors ${
                role === 'teacher'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Учитель
            </button>
            <button
              onClick={() => handleSwitchRole('student')}
              className={`py-1.5 rounded-md font-medium transition-colors ${
                role === 'student'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Ученик
            </button>
          </div>

          {role === 'student' && students.length > 0 && (
            <select
              value={activeStudentId}
              onChange={(e) => setActiveStudentId(e.target.value)}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#475569]"
              aria-label="Предпросмотр от лица ученика"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  Кабинет: {s.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Nav Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#F2F8EC] text-[#467A27]'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Telegram Channel Link */}
        <a
          href={SCHOOL_BRAND.telegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mx-3 mb-2 flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#475569] hover:text-[#467A27] hover:bg-[#F2F8EC] transition-colors"
        >
          <Send className="w-3.5 h-3.5 shrink-0 text-[#467A27]" />
          <span className="truncate">Telegram · {SCHOOL_BRAND.telegramHandle}</span>
        </a>

        {/* Profile Footer */}
        <div className="px-4 py-3.5 border-t border-[#E2E8E3] flex items-center gap-3">
          <img
            src={SCHOOL_BRAND.logoUrl}
            alt={displayName}
            className="w-9 h-9 rounded-full object-cover border border-[#E2E9DD] bg-white shrink-0"
          />
          <div className="min-w-0 flex-1">
            {editingName ? (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSaveName();
                  }}
                  onBlur={() => void handleSaveName()}
                  autoFocus
                  maxLength={80}
                  className="w-full text-xs border border-[#CBD5CD] rounded px-1.5 py-1"
                />
              </div>
            ) : (
              <button
                onClick={() => {
                  setNameDraft(displayName);
                  setEditingName(true);
                }}
                className="block text-left text-xs font-semibold text-[#0F172A] hover:text-[#467A27] truncate w-full"
                title="Нажмите, чтобы изменить имя для чата"
              >
                {displayName}
              </button>
            )}
            <div className="text-[11px] text-[#64748B] truncate">
              {user.isAnonymous ? 'Firebase Anonymous' : user.email || 'Google Auth'}
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-[#E2E8E3] px-4 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={SCHOOL_BRAND.logoUrl}
            alt={SCHOOL_BRAND.name}
            className="w-8 h-8 rounded-full object-cover border border-[#E2E8E3] shrink-0 bg-white"
          />
          <span className="text-sm font-extrabold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
            {SCHOOL_BRAND.name}
          </span>
          {memberships.length > 0 && (
            <select
              value={activeClassId ?? ''}
              onChange={(e) => setActiveClassId(e.target.value)}
              className="text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-2 py-1 max-w-[160px] truncate"
            >
              {memberships.map((m) => (
                <option key={m.classId} value={m.classId}>
                  {m.className}
                </option>
              ))}
            </select>
          )}
        </div>
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="p-2 rounded-lg text-[#475569] hover:bg-[#F1F5F9]"
          aria-label="Открыть меню"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-xl flex flex-col">
            <div className="px-4 py-4 border-b border-[#E2E8E3] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={SCHOOL_BRAND.logoUrl}
                  alt={SCHOOL_BRAND.name}
                  className="w-9 h-9 rounded-full object-cover border border-[#E2E8E3] shrink-0 bg-white"
                />
                <span className="text-base font-extrabold text-[#0F172A] truncate">
                  {SCHOOL_BRAND.name}
                </span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-[#64748B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 border-b border-[#E2E8F0] space-y-2">
              <div className="grid grid-cols-2 p-0.5 bg-[#F1F5F9] rounded-lg text-xs">
                <button
                  onClick={() => handleSwitchRole('teacher')}
                  className={`py-1.5 rounded-md font-medium ${
                    role === 'teacher' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]'
                  }`}
                >
                  Учитель
                </button>
                <button
                  onClick={() => handleSwitchRole('student')}
                  className={`py-1.5 rounded-md font-medium ${
                    role === 'student' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]'
                  }`}
                >
                  Ученик
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setEditingClass(null);
                    setClassModalOpen(true);
                  }}
                  className="flex-1 py-1.5 text-xs font-medium text-white bg-[#467A27] rounded-lg"
                >
                  + Класс
                </button>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setJoinModalOpen(true);
                  }}
                  className="flex-1 py-1.5 text-xs font-medium text-[#0F172A] border border-[#CBD5E1] rounded-lg"
                >
                  По коду
                </button>
              </div>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active ? 'bg-[#F2F8EC] text-[#467A27]' : 'text-[#475569]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-[#E2E8E3]">
              <a
                href={SCHOOL_BRAND.telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#467A27] hover:bg-[#F2F8EC]"
              >
                <Send className="w-3.5 h-3.5" />
                Telegram · {SCHOOL_BRAND.telegramHandle}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-6 pb-24 lg:pb-10">
        {loadingClass && !classRoom ? (
          <div className="max-w-4xl mx-auto py-16 text-center text-sm text-[#64748B]">
            Загрузка данных класса...
          </div>
        ) : requiresClass && !classRoom ? (
          <div className="max-w-md mx-auto py-16 text-center bg-white border border-[#E2E8F0] rounded-xl p-8 space-y-4">
            <p className="text-base font-semibold text-[#0F172A]">Сначала выберите или создайте класс</p>
            <p className="text-sm text-[#64748B]">
              Все темы КТП, уроки, задания и чат привязаны к конкретному классу.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                onClick={() => {
                  setEditingClass(null);
                  setClassModalOpen(true);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-[#467A27] hover:bg-[#38631E] rounded-lg"
              >
                Создать класс
              </button>
              <button
                onClick={handleSeedDemo}
                disabled={seeding}
                className="px-4 py-2 text-sm font-medium text-[#0F172A] border border-[#CBD5E1] rounded-lg"
              >
                {seeding ? 'Загрузка...' : 'Загрузить пример'}
              </button>
            </div>
          </div>
        ) : section === 'overview' ? (
          <OverviewView
            classRoom={classRoom}
            role={role}
            students={students}
            ktpTopics={ktpTopics}
            lessons={lessons}
            homeworks={homeworks}
            attendance={attendance}
            onNavigate={setSection}
            onOpenCreateClass={() => {
              setEditingClass(null);
              setClassModalOpen(true);
            }}
            onOpenJoinClass={() => setJoinModalOpen(true)}
            onSeedDemo={handleSeedDemo}
            seeding={seeding}
          />
        ) : section === 'ktp' && classRoom ? (
          <KtpView
            classRoom={classRoom}
            role={role}
            topics={ktpTopics}
            onAddTopic={handleAddKtpTopic}
            onUpdateTopic={handleUpdateKtpTopic}
            onDeleteTopic={handleDeleteKtpTopic}
            onGenerateCalendar={handleGenerateCalendar}
            onGoToAiKtp={() => {
              setAiInitMode('ktp');
              setSection('ai');
            }}
          />
        ) : section === 'calendar' && classRoom ? (
          <CalendarView
            classRoom={classRoom}
            role={role}
            lessons={lessons}
            homeworks={homeworks}
            onUpdateLesson={handleUpdateLesson}
            onAddLesson={handleAddLesson}
            onDeleteLesson={handleDeleteLesson}
            onAddHomeworkForLesson={(hw) =>
              handleAddHomework({
                lessonId: hw.lessonId,
                title: hw.title,
                description: hw.description,
                dueDate: hw.dueDate,
                targetType: 'class',
                targetStudentIds: [],
              })
            }
            onGoToKtp={() => setSection('ktp')}
          />
        ) : section === 'homework' && classRoom ? (
          <HomeworkView
            role={role}
            activeStudentId={activeStudentId}
            students={students}
            lessons={lessons}
            homeworks={homeworks}
            submissions={submissions}
            onAddHomework={handleAddHomework}
            onUpdateHomework={handleUpdateHomework}
            onDeleteHomework={handleDeleteHomework}
            onUpsertSubmission={handleUpsertSubmission}
            onGoToAiHomework={() => {
              setAiInitMode('homework');
              setSection('ai');
            }}
          />
        ) : section === 'journal' && classRoom ? (
          <JournalView
            classRoom={classRoom}
            role={role}
            students={students}
            lessons={lessons}
            attendance={attendance}
            homeworks={homeworks}
            submissions={submissions}
            onUpsertAttendance={handleUpsertAttendance}
            onGoToStudents={() => setSection('students')}
          />
        ) : section === 'students' ? (
          <StudentsView
            role={role}
            memberships={memberships}
            activeClass={classRoom}
            members={members}
            students={students}
            attendance={attendance}
            homeworks={homeworks}
            submissions={submissions}
            onSelectClass={(id) => setActiveClassId(id)}
            onOpenCreateClass={() => {
              setEditingClass(null);
              setClassModalOpen(true);
            }}
            onOpenEditClass={() => {
              if (classRoom) {
                setEditingClass(classRoom);
                setClassModalOpen(true);
              }
            }}
            onOpenJoinClass={() => setJoinModalOpen(true)}
            onAddStudent={handleAddStudent}
            onDeleteStudent={handleDeleteStudent}
            onMessageStudent={(studentId) => {
              setChatInitChannel('direct');
              setChatDirectThread(studentId);
              setSection('chat');
            }}
          />
        ) : section === 'chat' && classRoom ? (
          <ChatView
            classRoom={classRoom}
            uid={user.uid}
            isAnonymous={user.isAnonymous}
            displayName={displayName}
            role={role}
            isClassOwner={isClassOwner}
            students={students}
            members={members}
            initialChannel={chatInitChannel}
            initialDirectThreadId={chatDirectThread}
            onGoToAiAnnouncement={() => {
              setAiInitMode('announcement');
              setSection('ai');
            }}
          />
        ) : section === 'ai' && classRoom ? (
          <AiAssistantView
            classRoom={classRoom}
            role={role}
            initialMode={aiInitMode}
            onSaveKtpDraft={handleSaveAiKtp}
            onSaveHomeworkDraft={handleSaveAiHw}
            onPostAnnouncement={handlePostAiAnnouncement}
          />
        ) : section === 'archive' && classRoom ? (
          <ArchiveView
            role={role}
            ktpTopics={ktpTopics}
            lessons={lessons}
            homeworks={homeworks}
            onRestoreTopic={(id) => handleUpdateKtpTopic(id, { archived: false })}
            onRestoreLesson={(id) => handleUpdateLesson(id, { status: 'planned' })}
            onRestoreHomework={(id) => handleUpdateHomework(id, { status: 'active' })}
          />
        ) : null}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-[#E2E8F0] grid grid-cols-5 h-16">
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setSection(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? 'text-[#467A27]' : 'text-[#64748B]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <ClassModal
        open={classModalOpen}
        editingClass={editingClass}
        onClose={() => {
          setClassModalOpen(false);
          setEditingClass(null);
        }}
        onSave={handleSaveClass}
      />

      <JoinClassModal
        open={joinModalOpen}
        defaultName={displayName}
        onClose={() => setJoinModalOpen(false)}
        onJoin={handleJoinClass}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-6 z-50 bg-[#0F172A] text-white text-sm font-medium px-4 py-2.5 rounded-lg shadow-lg max-w-sm">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
