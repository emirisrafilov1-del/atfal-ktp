import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
  limit,
  serverTimestamp,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  auth,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { generateJoinCode, generateLessonsFromKtp, todayIso } from './dates';
import {
  FIELD_LIMITS,
  type AttendanceRecord,
  type AttendanceStatus,
  type ChatChannel,
  type ChatMessage,
  type ClassMember,
  type ClassRoom,
  type Homework,
  type HomeworkStatus,
  type HomeworkTargetType,
  type KtpTopic,
  type Lesson,
  type LessonStatus,
  type Student,
  type Submission,
  type SubmissionStatus,
  type UserMembership,
  type UserProfile,
  type UserRole,
} from '../types';

function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clamp(val: string, max: number): string {
  return val.trim().slice(0, max);
}

// --- User Profile & Memberships ---

export async function ensureUserProfile(
  uid: string,
  defaultName: string,
  defaultRole: UserRole = 'teacher',
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profile: UserProfile = {
      displayName: clamp(defaultName || 'Учитель', FIELD_LIMITS.displayName),
      role: defaultRole,
    };
    await setDoc(doc(db, 'users', uid), {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  data: { displayName: string; role: UserRole },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clamp(data.displayName || 'Пользователь', FIELD_LIMITS.displayName),
      role: data.role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeMemberships(
  uid: string,
  onData: (items: UserMembership[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/memberships`;
  const q = query(
    collection(db, 'users', uid, 'memberships'),
    where('userId', '==', uid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as UserMembership);
      items.sort((a, b) => a.className.localeCompare(b.className, 'ru'));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

// --- Classes CRUD & Join by Code ---

export interface CreateClassInput {
  name: string;
  subject: string;
  grade: string;
  academicYear?: string;
  description?: string;
  scheduleDays: number[];
  startDate: string;
  lessonTime?: string;
  room?: string;
  teacherDisplayName: string;
}

export async function createClassRoom(input: CreateClassInput): Promise<ClassRoom> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Не выполнена авторизация.');

  const classId = makeId('cls');
  const joinCode = generateJoinCode(input.grade, input.subject).toUpperCase();
  const cleanName = clamp(input.name, FIELD_LIMITS.className);
  const cleanSubject = clamp(input.subject, FIELD_LIMITS.subject);
  const cleanGrade = clamp(input.grade, FIELD_LIMITS.grade);
  const cleanDays =
    input.scheduleDays.length > 0
      ? [...new Set(input.scheduleDays.filter((d) => d >= 1 && d <= 7))].sort((a, b) => a - b)
      : [1, 3, 5];

  const payload = {
    name: cleanName,
    subject: cleanSubject,
    grade: cleanGrade,
    academicYear: clamp(input.academicYear ?? '2026–2027', FIELD_LIMITS.academicYear),
    description: clamp(input.description ?? '', FIELD_LIMITS.description),
    joinCode,
    scheduleDays: cleanDays,
    startDate: /^\d{4}-\d{2}-\d{2}$/.test(input.startDate) ? input.startDate : todayIso(),
    lessonTime: clamp(input.lessonTime ?? '09:00', FIELD_LIMITS.lessonTime),
    room: clamp(input.room ?? '', FIELD_LIMITS.room),
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'classes', classId), payload);
    batch.set(doc(db, 'classes', classId, 'members', uid), {
      userId: uid,
      displayName: clamp(input.teacherDisplayName || 'Учитель', FIELD_LIMITS.displayName),
      role: 'teacher',
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'memberships', classId), {
      userId: uid,
      classId,
      className: cleanName,
      subject: cleanSubject,
      grade: cleanGrade,
      joinCode,
      role: 'teacher',
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'classCodes', joinCode), {
      code: joinCode,
      classId,
      className: cleanName,
      subject: cleanSubject,
      grade: cleanGrade,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { id: classId, ...payload, createdAt: undefined, updatedAt: undefined };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `classes/${classId}`);
  }
}

export async function updateClassRoom(
  classId: string,
  updates: {
    name: string;
    subject: string;
    grade: string;
    academicYear?: string;
    description?: string;
    scheduleDays: number[];
    startDate: string;
    lessonTime?: string;
    room?: string;
  },
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const cleanName = clamp(updates.name, FIELD_LIMITS.className);
  const cleanSubject = clamp(updates.subject, FIELD_LIMITS.subject);
  const cleanGrade = clamp(updates.grade, FIELD_LIMITS.grade);
  const cleanDays =
    updates.scheduleDays.length > 0
      ? [...new Set(updates.scheduleDays.filter((d) => d >= 1 && d <= 7))].sort((a, b) => a - b)
      : [1, 3, 5];

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'classes', classId), {
      name: cleanName,
      subject: cleanSubject,
      grade: cleanGrade,
      academicYear: clamp(updates.academicYear ?? '', FIELD_LIMITS.academicYear),
      description: clamp(updates.description ?? '', FIELD_LIMITS.description),
      scheduleDays: cleanDays,
      startDate: /^\d{4}-\d{2}-\d{2}$/.test(updates.startDate) ? updates.startDate : todayIso(),
      lessonTime: clamp(updates.lessonTime ?? '09:00', FIELD_LIMITS.lessonTime),
      room: clamp(updates.room ?? '', FIELD_LIMITS.room),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid, 'memberships', classId), {
      className: cleanName,
      subject: cleanSubject,
      grade: cleanGrade,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `classes/${classId}`);
  }
}

export async function joinClassByCode(
  rawCode: string,
  displayName: string,
): Promise<{ classId: string; className: string } | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Не выполнена авторизация.');

  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (code.length < 3 || code.length > 20) {
    throw new Error('Введите корректный код класса (например, ALG-7A421).');
  }

  try {
    const lookupSnap = await getDoc(doc(db, 'classCodes', code));
    if (!lookupSnap.exists()) {
      return null;
    }
    const info = lookupSnap.data() as {
      classId: string;
      className: string;
      subject: string;
      grade: string;
      ownerId: string;
    };

    const role: UserRole = info.ownerId === uid ? 'teacher' : 'student';
    const batch = writeBatch(db);
    batch.set(doc(db, 'classes', info.classId, 'members', uid), {
      userId: uid,
      displayName: clamp(displayName || 'Ученик', FIELD_LIMITS.displayName),
      role,
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'memberships', info.classId), {
      userId: uid,
      classId: info.classId,
      className: info.className,
      subject: info.subject,
      grade: info.grade,
      joinCode: code,
      role,
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
    return { classId: info.classId, className: info.className };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `classCodes/${code}`);
  }
}

export async function getClassRoom(classId: string): Promise<ClassRoom | null> {
  try {
    const snap = await getDoc(doc(db, 'classes', classId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<ClassRoom, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `classes/${classId}`);
  }
}

export async function getClassSnapshotData(classId: string): Promise<{
  classRoom: ClassRoom | null;
  members: ClassMember[];
  students: Student[];
  ktpTopics: KtpTopic[];
  lessons: Lesson[];
  homeworks: Homework[];
  submissions: Submission[];
  attendance: AttendanceRecord[];
}> {
  try {
    const [clsSnap, memSnap, stuSnap, ktpSnap, lesSnap, hwSnap, subSnap, attSnap] =
      await Promise.all([
        getDoc(doc(db, 'classes', classId)),
        getDocs(query(collection(db, 'classes', classId, 'members'), limit(100))),
        getDocs(query(collection(db, 'classes', classId, 'students'), limit(100))),
        getDocs(query(collection(db, 'classes', classId, 'ktpTopics'), limit(150))),
        getDocs(query(collection(db, 'classes', classId, 'lessons'), limit(200))),
        getDocs(query(collection(db, 'classes', classId, 'homeworks'), limit(150))),
        getDocs(query(collection(db, 'classes', classId, 'submissions'), limit(300))),
        getDocs(query(collection(db, 'classes', classId, 'attendance'), limit(400))),
      ]);

    const classRoom = clsSnap.exists()
      ? ({ id: clsSnap.id, ...(clsSnap.data() as Omit<ClassRoom, 'id'>) } as ClassRoom)
      : null;

    const members = memSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ClassMember, 'id'>),
    }));

    const students = stuSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) }))
      .sort((a, b) => a.order - b.order);

    const ktpTopics = ktpSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<KtpTopic, 'id'>) }))
      .sort((a, b) => a.order - b.order);

    const lessons = lesSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Lesson, 'id'>) }))
      .sort((a, b) => a.date.localeCompare(b.date) || a.lessonNumber - b.lessonNumber);

    const homeworks = hwSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Homework, 'id'>) }))
      .sort((a, b) => b.dueDate.localeCompare(a.dueDate));

    const submissions = subSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Submission, 'id'>),
    }));

    const attendance = attSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AttendanceRecord, 'id'>),
    }));

    return {
      classRoom,
      members,
      students,
      ktpTopics,
      lessons,
      homeworks,
      submissions,
      attendance,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `classes/${classId}`);
  }
}

export async function leaveOrDeleteClass(
  classId: string,
  joinCode: string,
  isOwner: boolean,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'memberships', classId));
    batch.delete(doc(db, 'classes', classId, 'members', uid));
    if (isOwner) {
      batch.delete(doc(db, 'classCodes', joinCode));
      batch.delete(doc(db, 'classes', classId));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `classes/${classId}`);
  }
}

// --- Students ---

export async function addStudent(
  classId: string,
  data: { name: string; note?: string; order: number; linkedUid?: string },
): Promise<Student> {
  const studentId = makeId('stu');
  const cleanName = clamp(data.name, FIELD_LIMITS.studentName);
  const cleanNote = clamp(data.note ?? '', FIELD_LIMITS.studentNote);
  const payload = {
    name: cleanName,
    note: cleanNote,
    ...(data.linkedUid ? { linkedUid: clamp(data.linkedUid, 128) } : {}),
    order: data.order,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'classes', classId, 'students', studentId), payload);
    return { id: studentId, name: cleanName, note: cleanNote, linkedUid: data.linkedUid, order: data.order };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `classes/${classId}/students/${studentId}`);
  }
}

export async function updateStudent(
  classId: string,
  studentId: string,
  data: { name: string; note?: string },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'classes', classId, 'students', studentId), {
      name: clamp(data.name, FIELD_LIMITS.studentName),
      note: clamp(data.note ?? '', FIELD_LIMITS.studentNote),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `classes/${classId}/students/${studentId}`);
  }
}

export async function deleteStudent(classId: string, studentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'classes', classId, 'students', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `classes/${classId}/students/${studentId}`);
  }
}

// --- КТП Topics ---

export async function addKtpTopic(
  classId: string,
  data: {
    title: string;
    unit?: string;
    hours: number;
    lessonType?: string;
    objective?: string;
    materials?: string;
    order: number;
  },
): Promise<KtpTopic> {
  const topicId = makeId('ktp');
  const cleanHours = Math.min(Math.max(Math.round(data.hours) || 1, 1), 20);
  const payload = {
    title: clamp(data.title, FIELD_LIMITS.topicTitle),
    unit: clamp(data.unit ?? '', FIELD_LIMITS.unit),
    hours: cleanHours,
    lessonType: clamp(data.lessonType ?? 'Изучение нового', FIELD_LIMITS.lessonType),
    objective: clamp(data.objective ?? '', FIELD_LIMITS.objective),
    materials: clamp(data.materials ?? '', FIELD_LIMITS.materials),
    order: data.order,
    archived: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'classes', classId, 'ktpTopics', topicId), payload);
    return {
      id: topicId,
      title: payload.title,
      unit: payload.unit,
      hours: payload.hours,
      lessonType: payload.lessonType,
      objective: payload.objective,
      materials: payload.materials,
      order: payload.order,
      archived: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `classes/${classId}/ktpTopics/${topicId}`);
  }
}

export async function addKtpTopicsBatch(
  classId: string,
  items: {
    title: string;
    unit?: string;
    hours: number;
    lessonType?: string;
    objective?: string;
    materials?: string;
  }[],
  startOrder: number,
): Promise<KtpTopic[]> {
  try {
    const batch = writeBatch(db);
    const created: KtpTopic[] = [];
    items.slice(0, 25).forEach((item, idx) => {
      const topicId = makeId('ktp');
      const cleanHours = Math.min(Math.max(Math.round(item.hours) || 1, 1), 20);
      const order = startOrder + idx;
      const payload = {
        title: clamp(item.title || 'Новая тема', FIELD_LIMITS.topicTitle),
        unit: clamp(item.unit ?? '', FIELD_LIMITS.unit),
        hours: cleanHours,
        lessonType: clamp(item.lessonType ?? 'Изучение нового', FIELD_LIMITS.lessonType),
        objective: clamp(item.objective ?? '', FIELD_LIMITS.objective),
        materials: clamp(item.materials ?? '', FIELD_LIMITS.materials),
        order,
        archived: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(doc(db, 'classes', classId, 'ktpTopics', topicId), payload);
      created.push({
        id: topicId,
        title: payload.title,
        unit: payload.unit,
        hours: payload.hours,
        lessonType: payload.lessonType,
        objective: payload.objective,
        materials: payload.materials,
        order,
        archived: false,
      });
    });
    await batch.commit();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `classes/${classId}/ktpTopics`);
  }
}

export async function updateKtpTopic(
  classId: string,
  topicId: string,
  data: Partial<{
    title: string;
    unit: string;
    hours: number;
    lessonType: string;
    objective: string;
    materials: string;
    order: number;
    archived: boolean;
  }>,
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.title !== undefined) clean.title = clamp(data.title, FIELD_LIMITS.topicTitle);
  if (data.unit !== undefined) clean.unit = clamp(data.unit, FIELD_LIMITS.unit);
  if (data.hours !== undefined) clean.hours = Math.min(Math.max(Math.round(data.hours) || 1, 1), 20);
  if (data.lessonType !== undefined) clean.lessonType = clamp(data.lessonType, FIELD_LIMITS.lessonType);
  if (data.objective !== undefined) clean.objective = clamp(data.objective, FIELD_LIMITS.objective);
  if (data.materials !== undefined) clean.materials = clamp(data.materials, FIELD_LIMITS.materials);
  if (data.order !== undefined) clean.order = data.order;
  if (data.archived !== undefined) clean.archived = data.archived;
  try {
    await updateDoc(doc(db, 'classes', classId, 'ktpTopics', topicId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `classes/${classId}/ktpTopics/${topicId}`);
  }
}

export async function deleteKtpTopic(classId: string, topicId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'classes', classId, 'ktpTopics', topicId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `classes/${classId}/ktpTopics/${topicId}`);
  }
}

// --- Lessons (Smart Calendar) ---

export async function rebuildCalendarFromKtp(
  classRoom: ClassRoom,
  topics: KtpTopic[],
  existingLessons: Lesson[],
  replacePlannedOnly = true,
): Promise<Lesson[]> {
  const drafts = generateLessonsFromKtp(
    topics,
    classRoom.scheduleDays,
    classRoom.startDate,
    classRoom.lessonTime ?? '09:00',
  );
  if (drafts.length === 0) return [];

  try {
    const batch = writeBatch(db);
    if (replacePlannedOnly) {
      existingLessons
        .filter((l) => l.status === 'planned')
        .forEach((l) => {
          batch.delete(doc(db, 'classes', classRoom.id, 'lessons', l.id));
        });
    }

    const kept = replacePlannedOnly
      ? existingLessons.filter((l) => l.status !== 'planned')
      : existingLessons;
    const usedNumbers = kept.length;

    const created: Lesson[] = [];
    drafts.forEach((draft, idx) => {
      const lessonId = makeId('les');
      const lessonNumber = usedNumbers + idx + 1;
      const payload = {
        topicId: draft.topicId,
        title: clamp(draft.title, FIELD_LIMITS.topicTitle),
        unit: clamp(draft.unit, FIELD_LIMITS.unit),
        date: draft.date,
        time: clamp(draft.time, FIELD_LIMITS.lessonTime),
        lessonNumber,
        lessonType: clamp(draft.lessonType, FIELD_LIMITS.lessonType),
        objective: clamp(draft.objective, FIELD_LIMITS.objective),
        notes: '',
        materials: clamp(draft.materials, FIELD_LIMITS.lessonMaterials),
        status: 'planned' as LessonStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(doc(db, 'classes', classRoom.id, 'lessons', lessonId), payload);
      created.push({
        id: lessonId,
        topicId: payload.topicId,
        title: payload.title,
        unit: payload.unit,
        date: payload.date,
        time: payload.time,
        lessonNumber,
        lessonType: payload.lessonType,
        objective: payload.objective,
        notes: '',
        materials: payload.materials,
        status: 'planned',
      });
    });

    await batch.commit();
    return [...kept, ...created].sort(
      (a, b) => a.date.localeCompare(b.date) || a.lessonNumber - b.lessonNumber,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `classes/${classRoom.id}/lessons`);
  }
}

export async function addSingleLesson(
  classId: string,
  data: {
    title: string;
    unit?: string;
    date: string;
    time?: string;
    lessonNumber: number;
    lessonType?: string;
    objective?: string;
    notes?: string;
    materials?: string;
  },
): Promise<Lesson> {
  const lessonId = makeId('les');
  const payload = {
    title: clamp(data.title, FIELD_LIMITS.topicTitle),
    unit: clamp(data.unit ?? '', FIELD_LIMITS.unit),
    date: /^\d{4}-\d{2}-\d{2}$/.test(data.date) ? data.date : todayIso(),
    time: clamp(data.time ?? '09:00', FIELD_LIMITS.lessonTime),
    lessonNumber: Math.max(1, Math.min(500, Math.round(data.lessonNumber))),
    lessonType: clamp(data.lessonType ?? 'Изучение нового', FIELD_LIMITS.lessonType),
    objective: clamp(data.objective ?? '', FIELD_LIMITS.objective),
    notes: clamp(data.notes ?? '', FIELD_LIMITS.lessonNotes),
    materials: clamp(data.materials ?? '', FIELD_LIMITS.lessonMaterials),
    status: 'planned' as LessonStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'classes', classId, 'lessons', lessonId), payload);
    return {
      id: lessonId,
      title: payload.title,
      unit: payload.unit,
      date: payload.date,
      time: payload.time,
      lessonNumber: payload.lessonNumber,
      lessonType: payload.lessonType,
      objective: payload.objective,
      notes: payload.notes,
      materials: payload.materials,
      status: 'planned',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `classes/${classId}/lessons/${lessonId}`);
  }
}

export async function updateLesson(
  classId: string,
  lessonId: string,
  data: Partial<{
    title: string;
    unit: string;
    date: string;
    time: string;
    lessonType: string;
    objective: string;
    notes: string;
    materials: string;
    status: LessonStatus;
  }>,
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.title !== undefined) clean.title = clamp(data.title, FIELD_LIMITS.topicTitle);
  if (data.unit !== undefined) clean.unit = clamp(data.unit, FIELD_LIMITS.unit);
  if (data.date !== undefined) clean.date = data.date;
  if (data.time !== undefined) clean.time = clamp(data.time, FIELD_LIMITS.lessonTime);
  if (data.lessonType !== undefined) clean.lessonType = clamp(data.lessonType, FIELD_LIMITS.lessonType);
  if (data.objective !== undefined) clean.objective = clamp(data.objective, FIELD_LIMITS.objective);
  if (data.notes !== undefined) clean.notes = clamp(data.notes, FIELD_LIMITS.lessonNotes);
  if (data.materials !== undefined) clean.materials = clamp(data.materials, FIELD_LIMITS.lessonMaterials);
  if (data.status !== undefined) clean.status = data.status;
  try {
    await updateDoc(doc(db, 'classes', classId, 'lessons', lessonId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `classes/${classId}/lessons/${lessonId}`);
  }
}

export async function deleteLesson(classId: string, lessonId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'classes', classId, 'lessons', lessonId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `classes/${classId}/lessons/${lessonId}`);
  }
}

// --- Homework & Submissions ---

export async function addHomework(
  classId: string,
  data: {
    lessonId?: string;
    title: string;
    description?: string;
    dueDate: string;
    targetType: HomeworkTargetType;
    targetStudentIds: string[];
  },
): Promise<Homework> {
  const hwId = makeId('hw');
  const cleanIds =
    data.targetType === 'selected'
      ? data.targetStudentIds.slice(0, FIELD_LIMITS.maxTargetStudents)
      : [];
  const payload = {
    lessonId: clamp(data.lessonId ?? '', 128),
    title: clamp(data.title, FIELD_LIMITS.hwTitle),
    description: clamp(data.description ?? '', FIELD_LIMITS.hwDescription),
    dueDate: /^\d{4}-\d{2}-\d{2}$/.test(data.dueDate) ? data.dueDate : todayIso(),
    targetType: data.targetType,
    targetStudentIds: cleanIds,
    status: 'active' as HomeworkStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'classes', classId, 'homeworks', hwId), payload);
    return {
      id: hwId,
      lessonId: payload.lessonId,
      title: payload.title,
      description: payload.description,
      dueDate: payload.dueDate,
      targetType: payload.targetType,
      targetStudentIds: payload.targetStudentIds,
      status: 'active',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `classes/${classId}/homeworks/${hwId}`);
  }
}

export async function updateHomework(
  classId: string,
  hwId: string,
  data: Partial<{
    title: string;
    description: string;
    dueDate: string;
    targetType: HomeworkTargetType;
    targetStudentIds: string[];
    status: HomeworkStatus;
  }>,
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.title !== undefined) clean.title = clamp(data.title, FIELD_LIMITS.hwTitle);
  if (data.description !== undefined) clean.description = clamp(data.description, FIELD_LIMITS.hwDescription);
  if (data.dueDate !== undefined) clean.dueDate = data.dueDate;
  if (data.targetType !== undefined) clean.targetType = data.targetType;
  if (data.targetStudentIds !== undefined) {
    clean.targetStudentIds = data.targetStudentIds.slice(0, FIELD_LIMITS.maxTargetStudents);
  }
  if (data.status !== undefined) clean.status = data.status;
  try {
    await updateDoc(doc(db, 'classes', classId, 'homeworks', hwId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `classes/${classId}/homeworks/${hwId}`);
  }
}

export async function deleteHomework(classId: string, hwId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'classes', classId, 'homeworks', hwId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `classes/${classId}/homeworks/${hwId}`);
  }
}

export async function upsertSubmission(
  classId: string,
  data: {
    hwId: string;
    studentId: string;
    status: SubmissionStatus;
    answerText?: string;
    teacherComment?: string;
    grade?: number;
  },
  isTeacher: boolean,
): Promise<Submission> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Не выполнена авторизация.');

  const subId = `${data.hwId}_${data.studentId}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const docRef = doc(db, 'classes', classId, 'submissions', subId);
  try {
    const snap = await getDoc(docRef);
    const payload: Record<string, unknown> = {
      status: data.status,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    };
    if (data.answerText !== undefined) {
      payload.answerText = clamp(data.answerText, FIELD_LIMITS.answerText);
    }
    if (isTeacher && data.teacherComment !== undefined) {
      payload.teacherComment = clamp(data.teacherComment, FIELD_LIMITS.teacherComment);
    }
    if (isTeacher && data.grade !== undefined && data.grade >= 1 && data.grade <= 5) {
      payload.grade = Math.round(data.grade);
    }

    if (snap.exists()) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, {
        hwId: data.hwId,
        studentId: data.studentId,
        ...payload,
      });
    }
    return {
      id: subId,
      hwId: data.hwId,
      studentId: data.studentId,
      status: data.status,
      answerText: data.answerText,
      teacherComment: data.teacherComment,
      grade: data.grade,
      updatedBy: uid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `classes/${classId}/submissions/${subId}`);
  }
}

// --- Attendance & Journal Grades ---

export async function upsertAttendance(
  classId: string,
  data: {
    lessonId: string;
    studentId: string;
    present: AttendanceStatus;
    grade?: number;
    comment?: string;
  },
): Promise<AttendanceRecord> {
  const attId = `${data.lessonId}_${data.studentId}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const docRef = doc(db, 'classes', classId, 'attendance', attId);
  try {
    const snap = await getDoc(docRef);
    const payload: Record<string, unknown> = {
      present: data.present,
      updatedAt: serverTimestamp(),
    };
    if (data.grade !== undefined && data.grade >= 1 && data.grade <= 5) {
      payload.grade = Math.round(data.grade);
    }
    if (data.comment !== undefined) {
      payload.comment = clamp(data.comment, FIELD_LIMITS.attendanceComment);
    }

    if (snap.exists()) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, {
        lessonId: data.lessonId,
        studentId: data.studentId,
        ...payload,
      });
    }

    return {
      id: attId,
      lessonId: data.lessonId,
      studentId: data.studentId,
      present: data.present,
      grade: data.grade,
      comment: data.comment,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `classes/${classId}/attendance/${attId}`);
  }
}

// --- Real-time Chat (Firebase Anonymous Auth + Firestore onSnapshot) ---

export function subscribeMessages(
  classId: string,
  channel: ChatChannel,
  threadId: string | null,
  isTeacher: boolean,
  onData: (messages: ChatMessage[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `classes/${classId}/messages`;
  const uid = auth.currentUser?.uid;
  let q;
  if (channel === 'direct') {
    if (isTeacher) {
      q = query(
        collection(db, 'classes', classId, 'messages'),
        where('channel', '==', 'direct'),
        limit(120),
      );
    } else {
      q = query(
        collection(db, 'classes', classId, 'messages'),
        where('channel', '==', 'direct'),
        where('threadId', '==', threadId || uid || ''),
        limit(80),
      );
    }
  } else {
    q = query(
      collection(db, 'classes', classId, 'messages'),
      where('channel', '==', channel),
      limit(100),
    );
  }

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ChatMessage, 'id'>),
      }));
      items.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
        const tb = b.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
        return ta - tb;
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function sendChatMessage(
  classId: string,
  data: {
    channel: ChatChannel;
    threadId: string;
    senderName: string;
    senderRole: UserRole;
    text: string;
  },
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Войдите в чат для отправки сообщений.');

  const msgId = makeId('msg');
  const cleanText = clamp(data.text, FIELD_LIMITS.chatText);
  if (!cleanText) return;

  try {
    await setDoc(doc(db, 'classes', classId, 'messages', msgId), {
      channel: data.channel,
      threadId: clamp(data.threadId || 'all', 128),
      senderId: uid,
      senderName: clamp(data.senderName || 'Участник', FIELD_LIMITS.displayName),
      senderRole: data.senderRole,
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `classes/${classId}/messages/${msgId}`);
  }
}

export async function deleteChatMessage(classId: string, msgId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'classes', classId, 'messages', msgId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `classes/${classId}/messages/${msgId}`);
  }
}
