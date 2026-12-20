import { doc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db, auth } from './firebase';
import { generateLessonsFromKtp, toIsoDate } from './dates';
import type { KtpTopic } from '../types';

function addDays(base: Date, days: number): string {
  const copy = new Date(base);
  copy.setDate(copy.getDate() + days);
  return toIsoDate(copy);
}

/**
 * Seeds two rich Russian demo classes once on explicit user click.
 */
export async function seedDemoClasses(teacherName: string): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Не выполнена авторизация.');

  const start = new Date();
  start.setDate(start.getDate() - 5);
  const startDate = toIsoDate(start);

  const classesSpec = [
    {
      classId: `cls_alg7a_${Date.now().toString(36)}`,
      name: '7 «А» — Алгебра',
      subject: 'Алгебра',
      grade: '7 «А»',
      joinCode: `ALG7A${Math.floor(10 + Math.random() * 89)}`,
      scheduleDays: [1, 3, 5],
      lessonTime: '09:30',
      room: 'Каб. 304',
      description: 'Основной курс алгебры 7 класса: линейные уравнения, функции и системы.',
      students: [
        { name: 'Абрамов Даниил', note: 'Активен на уроках' },
        { name: 'Волкова София', note: 'Олимпиадная группа' },
        { name: 'Громов Артём', note: 'Повторить знаки при раскрытии скобок' },
        { name: 'Егорова Полина', note: '' },
        { name: 'Морозов Кирилл', note: '' },
        { name: 'Соколова Анна', note: 'Староста класса' },
      ],
      topics: [
        { title: 'Линейные уравнения с одной переменной', unit: 'Уравнения', hours: 2, lessonType: 'Изучение нового', objective: 'Научиться решать уравнения вида ax = b.', materials: '§7, с. 41–44' },
        { title: 'Решение текстовых задач с помощью уравнений', unit: 'Уравнения', hours: 1, lessonType: 'Практикум', objective: 'Составлять математическую модель задачи.', materials: '§8, №152–160' },
        { title: 'Координатная плоскость и график функции', unit: 'Функции', hours: 2, lessonType: 'Изучение нового', objective: 'Строить точки и читать графики линейных функций.', materials: '§12, рабочая тетрадь' },
        { title: 'Прямая пропорциональность y = kx', unit: 'Функции', hours: 1, lessonType: 'Изучение нового', objective: 'Определять угол наклона графика по коэффициенту k.', materials: '§15, карточки' },
        { title: 'Контрольная работа: Линейная функция', unit: 'Функции', hours: 1, lessonType: 'Контрольная', objective: 'Проверить усвоение раздела «Функции».', materials: 'Дидактические материалы, вар. 1–2' },
      ],
      announcement: 'Добро пожаловать в класс 7 «А»! Все домашние задания и материалы уроков теперь публикуются здесь. Напоминаю: в пятницу берём линейку и карандаш для построения графиков.',
      generalMsg: 'Здравствуйте! Подскажите, пожалуйста, на завтра нужно решать номер 158 полностью или только пункты а и б?',
    },
    {
      classId: `cls_phy9b_${Date.now().toString(36)}`,
      name: '9 «Б» — Физика',
      subject: 'Физика',
      grade: '9 «Б»',
      joinCode: `PHY9B${Math.floor(10 + Math.random() * 89)}`,
      scheduleDays: [2, 4],
      lessonTime: '11:20',
      room: 'Каб. 212',
      description: 'Кинематика, законы Ньютона и подготовка к лабораторным работам.',
      students: [
        { name: 'Белов Максим', note: '' },
        { name: 'Ковалёва Дарья', note: 'Готовит доклад' },
        { name: 'Лебедев Егор', note: '' },
        { name: 'Новикова Мария', note: 'Сдаёт физику на ОГЭ' },
        { name: 'Орлов Иван', note: '' },
      ],
      topics: [
        { title: 'Равномерное и равноускоренное движение', unit: 'Кинематика', hours: 1, lessonType: 'Изучение нового', objective: 'Вывести формулу ускорения и скорости.', materials: '§5, задачи 1–4' },
        { title: 'Свободное падение тел', unit: 'Кинематика', hours: 1, lessonType: 'Практикум', objective: 'Применять формулы при g = 9,8 м/с².', materials: '§13, с. 56' },
        { title: 'Первый и второй законы Ньютона', unit: 'Динамика', hours: 2, lessonType: 'Изучение нового', objective: 'Различать инерциальные системы отсчёта и формулу F = ma.', materials: '§10–11, демонстрация тележки' },
        { title: 'Лабораторная работа: Измерение ускорения', unit: 'Динамика', hours: 1, lessonType: 'Практикум', objective: 'Рассчитать ускорение шарика на наклонном жёлобе.', materials: 'Бланк ЛР №1, секундомер' },
      ],
      announcement: 'Уважаемый 9 «Б»! На следующем уроке будет лабораторная работа. Повторите, пожалуйста, формулу перемещения при равноускоренном движении.',
      generalMsg: 'Бланк лабораторной работы можно заполнять ручкой или карандашом?',
    },
  ];

  const batch = writeBatch(db);

  for (const spec of classesSpec) {
    batch.set(doc(db, 'classes', spec.classId), {
      name: spec.name,
      subject: spec.subject,
      grade: spec.grade,
      academicYear: '2026–2027',
      description: spec.description,
      joinCode: spec.joinCode,
      scheduleDays: spec.scheduleDays,
      startDate,
      lessonTime: spec.lessonTime,
      room: spec.room,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'classes', spec.classId, 'members', uid), {
      userId: uid,
      displayName: teacherName || 'Учитель',
      role: 'teacher',
      joinedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', uid, 'memberships', spec.classId), {
      userId: uid,
      classId: spec.classId,
      className: spec.name,
      subject: spec.subject,
      grade: spec.grade,
      joinCode: spec.joinCode,
      role: 'teacher',
      joinedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'classCodes', spec.joinCode), {
      code: spec.joinCode,
      classId: spec.classId,
      className: spec.name,
      subject: spec.subject,
      grade: spec.grade,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });

    const studentIds: string[] = [];
    spec.students.forEach((stu, idx) => {
      const stuId = `stu_${idx + 1}`;
      studentIds.push(stuId);
      batch.set(doc(db, 'classes', spec.classId, 'students', stuId), {
        name: stu.name,
        note: stu.note,
        order: idx + 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const topicObjects: KtpTopic[] = spec.topics.map((t, idx) => {
      const topicId = `ktp_${idx + 1}`;
      batch.set(doc(db, 'classes', spec.classId, 'ktpTopics', topicId), {
        title: t.title,
        unit: t.unit,
        hours: t.hours,
        lessonType: t.lessonType,
        objective: t.objective,
        materials: t.materials,
        order: idx + 1,
        archived: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        id: topicId,
        title: t.title,
        unit: t.unit,
        hours: t.hours,
        lessonType: t.lessonType,
        objective: t.objective,
        materials: t.materials,
        order: idx + 1,
        archived: false,
      };
    });

    const lessonDrafts = generateLessonsFromKtp(
      topicObjects,
      spec.scheduleDays,
      startDate,
      spec.lessonTime,
    );

    let firstLessonId = '';
    let secondLessonId = '';

    lessonDrafts.forEach((ld, idx) => {
      const lessonId = `les_${idx + 1}`;
      if (idx === 0) firstLessonId = lessonId;
      if (idx === 1) secondLessonId = lessonId;
      const status = idx === 0 ? 'conducted' : 'planned';
      batch.set(doc(db, 'classes', spec.classId, 'lessons', lessonId), {
        topicId: ld.topicId,
        title: ld.title,
        unit: ld.unit,
        date: ld.date,
        time: ld.time,
        lessonNumber: ld.lessonNumber,
        lessonType: ld.lessonType,
        objective: ld.objective,
        notes: idx === 0 ? 'Разобрали 6 типовых примеров у доски.' : '',
        materials: ld.materials,
        status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    // Sample homework
    const hwId = 'hw_1';
    batch.set(doc(db, 'classes', spec.classId, 'homeworks', hwId), {
      lessonId: secondLessonId || firstLessonId,
      title: spec.subject === 'Алгебра' ? '§7, №156–158 (письменно)' : '§5, задачи 2 и 4 в тетради',
      description:
        spec.subject === 'Алгебра'
          ? 'Решить уравнения с полной записью шагов. Пункт (в) в №158 — по желанию на дополнительную пятёрку.'
          : 'Записать «Дано», формулы в общем виде и перевести все величины в систему СИ.',
      dueDate: addDays(new Date(), 2),
      targetType: 'class',
      targetStudentIds: [],
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Sample attendance & grades for lesson 1
    if (firstLessonId) {
      const sampleGrades = [5, 5, 4, 4, 5, 4];
      studentIds.forEach((stuId, idx) => {
        const present = idx === 2 ? 'late' : 'present';
        batch.set(doc(db, 'classes', spec.classId, 'attendance', `${firstLessonId}_${stuId}`), {
          lessonId: firstLessonId,
          studentId: stuId,
          present,
          grade: sampleGrades[idx % sampleGrades.length],
          updatedAt: serverTimestamp(),
        });
      });
    }

    // Sample announcements & chat
    batch.set(doc(db, 'classes', spec.classId, 'messages', 'msg_ann_1'), {
      channel: 'announcements',
      threadId: 'all',
      senderId: uid,
      senderName: teacherName || 'Учитель',
      senderRole: 'teacher',
      text: spec.announcement,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'classes', spec.classId, 'messages', 'msg_gen_1'), {
      channel: 'general',
      threadId: 'all',
      senderId: uid,
      senderName: spec.students[1]?.name ?? 'Ученик',
      senderRole: 'student',
      text: spec.generalMsg,
      createdAt: serverTimestamp(),
    });
  }

  await batch.commit();
  return classesSpec[0].classId;
}
