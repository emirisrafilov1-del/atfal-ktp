import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

type AiTaskMode =
  | 'homework'
  | 'ktp'
  | 'quiz'
  | 'lesson_plan'
  | 'announcement';

interface GenerateRequestBody {
  mode?: AiTaskMode;
  subject?: string;
  grade?: string;
  topic?: string;
  hours?: number;
  difficulty?: string;
  extraNotes?: string;
}

function buildPrompt(body: GenerateRequestBody): { system: string; user: string; expectJson: boolean; schema?: Record<string, unknown> } {
  const mode = body.mode ?? 'homework';
  const subject = (body.subject ?? 'Предмет').slice(0, 120);
  const grade = (body.grade ?? '7 класс').slice(0, 40);
  const topic = (body.topic ?? '').slice(0, 300);
  const difficulty = (body.difficulty ?? 'Базовый').slice(0, 60);
  const extraNotes = (body.extraNotes ?? '').slice(0, 1000);
  const hours = Math.min(Math.max(Number(body.hours) || 6, 1), 20);

  const system =
    'Ты — методист и бережный наставник исламской онлайн-школы Atfal’ School (Ахлю Сунна валь-Джамаа: опора на Коран и достоверную Сунну в понимании праведных предшественников; семейное образование для мусульман, государственная программа, исламские дисциплины: акыда, фикх, сира, таджвид, Коран, адаб, арабский язык, а также дополнительные курсы вроде ИИ в образовании и кулинарии). Отвечай строго на грамотном русском языке, тепло, уважительно, с соблюдением исламского адаба, чётко и без воды. В религиозных темах опирайся исключительно на достоверные источники Ахлю Сунна. Указывай время по МСК, если речь о расписании. Оформляй текст удобно для копирования и публикации в классе.';

  if (mode === 'ktp') {
    return {
      system:
        'Ты — методист исламской онлайн-школы Atfal’ School (Ахлю Сунна валь-Джамаа: государственная программа, исламские дисциплины — акыда, фикх, сира, таджвид, Коран, адаб — и доп. курсы для семейного обучения). Составь структурированное календарно-тематическое планирование (КТП) строго в формате JSON по указанной схеме. Все тексты только на русском языке.',
      user: `Составь КТП из ${hours} тем.\nПредмет: ${subject}\nКласс: ${grade}\nРаздел / запрос: ${topic || 'Основной курс'}\nУровень: ${difficulty}\nПожелания: ${extraNotes || 'нет'}`,
      expectJson: true,
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Название темы урока' },
            unit: { type: 'string', description: 'Раздел или модуль' },
            hours: { type: 'integer', description: 'Количество академических часов (1 или 2)' },
            lessonType: { type: 'string', description: 'Тип урока: Изучение нового, Практикум, Повторение, Контрольная' },
            objective: { type: 'string', description: 'Краткая цель урока (1 предложение)' },
            materials: { type: 'string', description: 'Рекомендуемые материалы или параграф' },
          },
          required: ['title', 'unit', 'hours', 'lessonType', 'objective', 'materials'],
        },
      },
    };
  }

  if (mode === 'homework') {
    return {
      system,
      user: `Сгенерируй домашнее задание для учеников.\nПредмет: ${subject}\nКласс: ${grade}\nТема урока: ${topic}\nУровень сложности: ${difficulty}\nДополнительно: ${extraNotes || 'добавь 1 задание повышенной сложности по желанию'}\n\nСтруктура:\n1. Краткое описание задания (3–4 понятных пункта).\n2. Задание со звёздочкой (*) для сильных учеников.\n3. Критерии оценивания (кратко).`,
      expectJson: false,
    };
  }

  if (mode === 'quiz') {
    return {
      system,
      user: `Составь короткую проверочную работу / мини-тест (5 вопросов) с ключом ответов в конце.\nПредмет: ${subject}\nКласс: ${grade}\nТема: ${topic}\nУровень: ${difficulty}\nДополнительно: ${extraNotes || 'смешанные форматы: выбор ответа и краткий ответ'}`,
      expectJson: false,
    };
  }

  if (mode === 'lesson_plan') {
    return {
      system,
      user: `Подготовь технологическую карту / краткий план урока на 45 минут.\nПредмет: ${subject}\nКласс: ${grade}\nТема: ${topic}\nУровень: ${difficulty}\nДополнительно: ${extraNotes || 'нет'}\n\nУкажи: цель, хронометраж этапов, ключевые вопросы для обсуждения и рефлексию.`,
      expectJson: false,
    };
  }

  return {
    system,
    user: `Напиши вежливое, ясное объявление для общего чата класса.\nПредмет: ${subject}\nКласс: ${grade}\nПовод / тема: ${topic}\nДополнительно: ${extraNotes || 'нет'}\n\nСделай текст коротким (до 5 предложений), дружелюбным и по делу.`,
    expectJson: false,
  };
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/ai/generate', async (req: Request, res: Response) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Сервис ИИ-помощника не настроен: отсутствует ключ GEMINI_API_KEY в Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as GenerateRequestBody;
    if (!body.topic || typeof body.topic !== 'string' || !body.topic.trim()) {
      res.status(400).json({ error: 'Укажите тему или запрос для генерации.' });
      return;
    }

    const { system, user, expectJson, schema } = buildPrompt(body);

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: user,
      system_instruction: system,
      generation_config: { thinking_level: 'low' },
      store: false,
      ...(expectJson && schema
        ? {
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema,
            },
          }
        : {}),
    });

    const text = interaction.output_text?.trim() ?? '';
    if (!text) {
      res.status(502).json({ error: 'Пустой ответ от ИИ-модели. Попробуйте переформулировать запрос.' });
      return;
    }

    if (expectJson) {
      try {
        const items = JSON.parse(text);
        res.json({ ok: true, mode: body.mode, items, text });
      } catch {
        res.status(502).json({ error: 'Не удалось разобрать структуру КТП. Попробуйте ещё раз.' });
      }
      return;
    }

    res.json({ ok: true, mode: body.mode ?? 'homework', text });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('AI generate error:', message);
    if (message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
      res.status(403).json({
        error: 'Проверьте ключ GEMINI_API_KEY в панели Settings > Secrets.',
      });
      return;
    }
    if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error: 'Превышена квота запросов к ИИ. Попробуйте позже или обновите тариф ключа в Settings > Secrets.',
      });
      return;
    }
    res.status(500).json({ error: `Ошибка генерации: ${message}` });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
