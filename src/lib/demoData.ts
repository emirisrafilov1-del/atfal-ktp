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
 * Seeds authentic Atfal’ School demo classes (Tajweed, AI in Education, Russian OGE) once on explicit user click.
 */
export async function seedDemoClasses(teacherName: string): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Не выполнена авторизация.');

  const start = new Date();
  start.setDate(start.getDate() - 4);
  const startDate = toIsoDate(start);

  const classesSpec = [
    {
      classId: `cls_tajweed_${Date.now().toString(36)}`,
      name: 'Тасхих 30-го джуза (девочки 11–13 лет)',
      subject: 'Таджвид и Коран',
      grade: '11–13 лет',
      joinCode: `TJW${Math.floor(100 + Math.random() * 899)}`,
      scheduleDays: [3, 6],
      lessonTime: '14:00 МСК',
      room: 'Zoom',
      description:
        'Исправление чтения Священного Корана, постановка махараджей, правила таджвида, краткий тафсир и адаб по манхаджу Ахлю Сунна. Устаза Юлия.',
      students: [
        { name: 'Амина Хасанова', note: 'Хорошо читает суру Ан-Наба' },
        { name: 'Марьям Исмаилова', note: 'Закрепить буквы халька' },
        { name: 'Сафия Абдуллаева', note: 'Стабильно сдаёт конспекты' },
        { name: 'Хадиджа Юсупова', note: '' },
        { name: 'Айша Каримова', note: 'Повторить правила нун сакина' },
      ],
      topics: [
        {
          title: 'Сура Ан-Наба (аяты 1–20): чтение и разбор ошибок',
          unit: '30-й джуз',
          hours: 1,
          lessonType: 'Практикум',
          objective: 'Исправить махараджи и отработать тягучие буквы (мадд).',
          materials: 'Мусхаф, тетрадь для конспектов, запись урока в группе',
        },
        {
          title: 'Правила нун сакина и танвина: изхар и идгам',
          unit: 'Таджвид',
          hours: 2,
          lessonType: 'Изучение нового',
          objective: 'Научиться находить и правильно произносить изхар и идгам при чтении.',
          materials: 'Конспект по таджвиду, сура Ан-Назиат',
        },
        {
          title: 'Сура Абаса: постановка махараджей и краткий тафсир',
          unit: '30-й джуз',
          hours: 1,
          lessonType: 'Практикум',
          objective: 'Укрепить чтение сложных сочетаний и понять смысл аятов.',
          materials: 'Мусхаф, аудиозапись чтения',
        },
        {
          title: 'Повторение и проверка чтения изученных сур',
          unit: 'Закрепление',
          hours: 1,
          lessonType: 'Контрольная',
          objective: 'Проверить самостоятельное чтение без подсказок.',
          materials: 'Суры Ан-Наба — Абаса',
        },
      ],
      hwTitle: 'Выучить конспект по изхару и прислать аудио суры Ан-Наба (1–15)',
      hwDesc:
        '1. Прочитать аяты 1–15 не спеша, обращая внимание на махараджи.\n2. Найти в аятах 3 примера изхара и выписать в тетрадь.\n3. Прислать фото конспекта и аудио в чат класса.',
      announcement:
        'Ассаляму алейкум, дорогие ученицы! Напоминаю: встречаемся в среду и субботу в 14:00 по МСК в Zoom. До урока подготовьте, пожалуйста, мусхаф и тетрадь для конспектов.',
      generalMsg:
        'Уа алейкум ассалям, устаза! Фото конспекта можно отправить прямо сюда после урока?',
    },
    {
      classId: `cls_ai_${Date.now().toString(36)}`,
      name: 'ИИ в образовании (10–15 лет)',
      subject: 'ИИ и цифровые навыки',
      grade: '10–15 лет',
      joinCode: `AIE${Math.floor(100 + Math.random() * 899)}`,
      scheduleDays: [7],
      lessonTime: '18:00 МСК',
      room: 'Zoom',
      description:
        'Грамотное взаимодействие с нейросетями для учёбы, языков, презентаций и создания своих проектов. Устаза Умм Усман.',
      students: [
        { name: 'Усман Магомедов', note: 'Интересуется созданием игр' },
        { name: 'Фатима Сулейманова', note: 'Отличные презентации' },
        { name: 'Ибрагим Ахмедов', note: '' },
        { name: 'Ясмина Гасанова', note: 'Практикует английский с ИИ' },
        { name: 'Зейнаб Рахимова', note: '' },
      ],
      topics: [
        {
          title: 'Как устроены нейросети и секреты точных запросов',
          unit: 'Основы ИИ',
          hours: 1,
          lessonType: 'Изучение нового',
          objective: 'Научиться формулировать понятный и безопасный запрос (промпт).',
          materials: 'Памятка по промптам, Zoom-запись',
        },
        {
          title: 'ИИ как помощник в изучении английского языка',
          unit: 'Учёба и языки',
          hours: 1,
          lessonType: 'Практикум',
          objective: 'Потренировать диалог, словарь и проверку предложений.',
          materials: 'Рабочий лист «Мой учебный диалог»',
        },
        {
          title: 'Проверка фактов и подготовка докладов с ИИ',
          unit: 'Критическое мышление',
          hours: 1,
          lessonType: 'Практикум',
          objective: 'Научиться перепроверять ответы и оформлять структуру доклада.',
          materials: 'Чек-лист проверки достоверности',
        },
        {
          title: 'Создание мини-игры «Космический код»',
          unit: 'Творческий проект',
          hours: 2,
          lessonType: 'Практикум',
          objective: 'Собрать прототип своей первой интерактивной игры.',
          materials: 'Шаблон сценария игры',
        },
      ],
      hwTitle: 'Составить 3 учебных запроса для своего предмета',
      hwDesc:
        'Выберите любой школьный предмет и составьте 3 подробных запроса: объяснить сложную тему простыми словами, придумать мини-тест и проверить ваше решение.',
      announcement:
        'Ассаляму алейкум, ребята! В воскресенье в 18:00 по МСК продолжаем работу над проектами и разбираем секреты проверки информации в нейросетях.',
      generalMsg:
        'Здравствуйте! А можно выбрать для задания тему по географии или только по математике?',
    },
    {
      classId: `cls_rus9_${Date.now().toString(36)}`,
      name: 'Русский язык · Подготовка к ОГЭ (9 класс)',
      subject: 'Русский язык',
      grade: '9 класс',
      joinCode: `RUS${Math.floor(100 + Math.random() * 899)}`,
      scheduleDays: [2, 4],
      lessonTime: '16:00 МСК',
      room: 'Zoom',
      description:
        'Государственная программа 9 класса, отработка изложения, тестовой части и сочинения ОГЭ с поддержкой и без стресса.',
      students: [
        { name: 'Абдуллах Мусаев', note: '' },
        { name: 'Асия Нургалиева', note: 'Сильное сочинение' },
        { name: 'Билал Шарипов', note: 'Повторить пунктуацию в СПП' },
        { name: 'Лейла Закирова', note: '' },
      ],
      topics: [
        {
          title: 'Сжатое изложение: способы сжатия текста',
          unit: 'ОГЭ · Часть 1',
          hours: 2,
          lessonType: 'Практикум',
          objective: 'Выделять микротемы и уверенно применять исключение и обобщение.',
          materials: 'Аудиотекст ФИПИ, памятка',
        },
        {
          title: 'Синтаксический анализ предложения',
          unit: 'ОГЭ · Часть 2',
          hours: 1,
          lessonType: 'Изучение нового',
          objective: 'Находить грамматическую основу в осложнённых предложениях.',
          materials: 'Сборник вариантов 1–3',
        },
        {
          title: 'Сочинение-рассуждение: структура и аргументы',
          unit: 'ОГЭ · Часть 3',
          hours: 1,
          lessonType: 'Практикум',
          objective: 'Собрать понятный план сочинения с опорой на прочитанный текст.',
          materials: 'Шаблон абзацев, критерии оценивания',
        },
      ],
      hwTitle: 'Написать черновик сжатого изложения (70–90 слов)',
      hwDesc:
        'Прослушайте аудиотекст дважды, выделите 3 микротемы и запишите сжатый вариант. Не забудьте проверить орфографию и знаки препинания.',
      announcement:
        'Ассаляму алейкум, 9 класс! Помните: каждый экзамен — это просто этап. Идём спокойно, шаг за шагом. Жду вас во вторник и четверг в 16:00 по МСК.',
      generalMsg:
        'Устаза, можно сдать черновик изложения вечером в среду на проверку?',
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
      displayName: teacherName || 'Устаза Умм Усман',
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
        notes: idx === 0 ? 'Провели созвон в Zoom, запись и конспект опубликованы.' : '',
        materials: ld.materials,
        status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    batch.set(doc(db, 'classes', spec.classId, 'homeworks', 'hw_1'), {
      lessonId: secondLessonId || firstLessonId,
      title: spec.hwTitle,
      description: spec.hwDesc,
      dueDate: addDays(new Date(), 3),
      targetType: 'class',
      targetStudentIds: [],
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (firstLessonId) {
      const sampleGrades = [5, 5, 4, 5, 4];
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

    batch.set(doc(db, 'classes', spec.classId, 'messages', 'msg_ann_1'), {
      channel: 'announcements',
      threadId: 'all',
      senderId: uid,
      senderName: teacherName || 'Устаза Умм Усман',
      senderRole: 'teacher',
      text: spec.announcement,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'classes', spec.classId, 'messages', 'msg_gen_1'), {
      channel: 'general',
      threadId: 'all',
      senderId: uid,
      senderName: spec.students[0]?.name ?? 'Ученица',
      senderRole: 'student',
      text: spec.generalMsg,
      createdAt: serverTimestamp(),
    });
  }

  await batch.commit();
  return classesSpec[0].classId;
}
