import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'teacher' | 'student';
export type LessonStatus = 'planned' | 'conducted' | 'cancelled' | 'archived';
export type HomeworkTargetType = 'class' | 'selected';
export type HomeworkStatus = 'active' | 'archived';
export type SubmissionStatus = 'assigned' | 'submitted' | 'checked' | 'revision';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
export type ChatChannel = 'announcements' | 'general' | 'direct';

export type NavSection =
  | 'overview'
  | 'ktp'
  | 'calendar'
  | 'homework'
  | 'journal'
  | 'students'
  | 'chat'
  | 'ai'
  | 'archive';

export interface UserProfile {
  displayName: string;
  role: UserRole;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserMembership {
  userId: string;
  classId: string;
  className: string;
  subject: string;
  grade: string;
  joinCode: string;
  role: UserRole;
  joinedAt?: Timestamp;
}

export interface ClassRoom {
  id: string;
  name: string;
  subject: string;
  grade: string;
  academicYear?: string;
  description?: string;
  joinCode: string;
  scheduleDays: number[]; // 1=Mon .. 7=Sun
  startDate: string; // YYYY-MM-DD
  lessonTime?: string;
  room?: string;
  ownerId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ClassMember {
  id: string;
  userId: string;
  displayName: string;
  role: UserRole;
  joinedAt?: Timestamp;
}

export interface Student {
  id: string;
  name: string;
  note?: string;
  linkedUid?: string;
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface KtpTopic {
  id: string;
  title: string;
  unit?: string;
  hours: number;
  lessonType?: string;
  objective?: string;
  materials?: string;
  order: number;
  archived: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Lesson {
  id: string;
  topicId?: string;
  title: string;
  unit?: string;
  date: string; // YYYY-MM-DD
  time?: string;
  lessonNumber: number;
  lessonType?: string;
  objective?: string;
  notes?: string;
  materials?: string;
  status: LessonStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Homework {
  id: string;
  lessonId?: string;
  title: string;
  description?: string;
  dueDate: string; // YYYY-MM-DD
  targetType: HomeworkTargetType;
  targetStudentIds: string[];
  status: HomeworkStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Submission {
  id: string;
  hwId: string;
  studentId: string;
  status: SubmissionStatus;
  answerText?: string;
  teacherComment?: string;
  grade?: number;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface AttendanceRecord {
  id: string;
  lessonId: string;
  studentId: string;
  present: AttendanceStatus;
  grade?: number;
  comment?: string;
  updatedAt?: Timestamp;
}

export interface ChatMessage {
  id: string;
  channel: ChatChannel;
  threadId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  text: string;
  createdAt?: Timestamp;
}

export interface AiKtpDraftItem {
  title: string;
  unit: string;
  hours: number;
  lessonType: string;
  objective: string;
  materials: string;
}

// Blueprint validation constants (kept in sync with firebase-blueprint.json & firestore.rules)
export const FIELD_LIMITS = {
  displayName: 80,
  className: 100,
  subject: 100,
  grade: 40,
  academicYear: 30,
  description: 500,
  joinCode: 20,
  lessonTime: 20,
  room: 40,
  studentName: 100,
  studentNote: 300,
  topicTitle: 200,
  unit: 120,
  lessonType: 60,
  objective: 500,
  materials: 500,
  lessonMaterials: 1000,
  lessonNotes: 2000,
  hwTitle: 200,
  hwDescription: 3000,
  answerText: 2000,
  teacherComment: 1000,
  attendanceComment: 300,
  chatText: 2000,
  maxTargetStudents: 60,
} as const;
