import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';

const ROUNDS = 10;
const TIMER_MS = 7500;

// утиліти
const shuffle = <T,>(arr: T[]) => [...arr].sort(() => Math.random() - 0.5);
const sampleN = <T,>(arr: T[], n: number) => shuffle(arr).slice(0, n);

export const gameRoutes: FastifyPluginAsync = async (app) => {
  /**
   * Старт гри
   * body: { userId, mode, level?, from?, to? }
   * from: мова питання (за замовчуванням 'en')
   * to:   мова відповіді  (за замовчуванням 'uk')
   */
  app.post('/start', async (req) => {
    const schema = z.object({
      userId: z.string().uuid(),
      mode: z.enum(['mcq', 'typein', 'mixed']).default('mcq'),
      level: z.string().optional(),
      from: z.string().min(2).max(5).optional(), // 'en' | 'pl' | інші у майбутньому
      to: z.string().min(2).max(5).optional(),   // 'uk'
    });

    const { userId, mode, level, from = 'en', to = 'uk' } = schema.parse(req.body);

    // Скільки вгадає бот (4..10)
    const botCorrectCount = Math.floor(Math.random() * 7) + 4;

    // Тягнемо пул слів під пару мов (+ рівень, якщо вказано)
    const where: any = { langFrom: from.toLowerCase(), langTo: to.toLowerCase() };
    if (level) where.level = level;

    // беремо з запасом, щоб було з чого робити дистрактори
    const pool = await prisma.word.findMany({
      where,
      take: ROUNDS * 8,
      orderBy: { createdAt: 'desc' },
    });

    if (pool.length < 4) {
      // мінімум 4 слова, інакше MCQ не з чого зібрати
      return { error: 'Not enough words for this language pair.' };
    }

    const picked = sampleN(pool, Math.min(ROUNDS, pool.length));

    const game = await prisma.game.create({
      data: { userId, mode, totalRounds: ROUNDS, botCorrectCount },
    });

    // Створюємо Round-записи в БД
    const rounds = await Promise.all(
      picked.map((w) =>
        prisma.round.create({
          data: { gameId: game.id, wordId: w.id, correct: false, timeMs: 0 },
        })
      )
    );

    // Збудуємо варіанти відповідей (3 дистрактори з тієї ж пари мов)
    async function buildChoices(wordId: string, correct: string) {
      const cur = picked.find((w) => w.id === wordId)!;
      const others = await prisma.word.findMany({
        where: {
          langFrom: cur.langFrom,
          langTo: cur.langTo,
          NOT: { id: wordId },
        },
        select: { textToCorrect: true },
        take: 64,
      });
      const distractors = sampleN(
        others.map((o) => o.textToCorrect).filter((t) => t !== correct),
        3
      );
      return shuffle([correct, ...distractors]).slice(0, 4);
    }

    // Пейлоад для фронта
    const payload = await Promise.all(
      rounds.map(async (r, i) => {
        const w = picked[i];
        const choices = mode !== 'typein' ? await buildChoices(w.id, w.textToCorrect) : undefined;
        return {
          roundId: r.id,
          word: {
            id: w.id,
            from: w.textFrom,        // показуємо слово з langFrom (PL/EN)
            to: w.textToCorrect,     // правильний переклад (UA)
            langFrom: w.langFrom,
            langTo: w.langTo,
            level: w.level ?? null,
          },
          choices,
        };
      })
    );

    return { gameId: game.id, from, to, rounds: payload, timerMs: TIMER_MS };
  });

  /**
   * Відповідь на раунд
   * body: { gameId, roundId, mode, answer, startedAt }
   */
  app.post('/answer', async (req, res) => {
    const schema = z.object({
      gameId: z.string(),
      roundId: z.string(),
      mode: z.enum(['mcq', 'typein']),
      answer: z.string(),
      startedAt: z.number(),
    });
    const { gameId, roundId, mode, answer, startedAt } = schema.parse(req.body);

    const now = Date.now();
    const elapsed = now - startedAt;
    const round = await prisma.round.findUnique({
      where: { id: roundId },
      include: { word: true },
    });
    if (!round) return res.status(404).send({ error: 'round not found' });

    const inTime = elapsed <= 5600;
    let isCorrect = false;
    if (inTime) {
      if (mode === 'mcq') {
        isCorrect = answer.trim() === round.word.textToCorrect;
      } else {
        // просте порівняння з нормалізацією: можна винести у сервіс checkTypeIn
        const normalize = (s: string) => s.trim().toLowerCase();
        isCorrect = normalize(answer) === normalize(round.word.textToCorrect);
      }
    }

    await prisma.round.update({
      where: { id: roundId },
      data: { correct: isCorrect, answer: answer, timeMs: Math.min(elapsed, 60000) },
    });

    return { correct: isCorrect };
  });

  /**
   * Завершення гри та підрахунок результатів
   */
  app.post('/finish', async (req) => {
    const schema = z.object({ gameId: z.string() });
    const { gameId } = schema.parse(req.body);

    const game = await prisma.game.findUnique({
      where: { id: gameId },
      include: { rounds: true },
    });
    if (!game) return { error: 'game not found' };

    const userPoints = game.rounds.filter((r) => r.correct).length;
    const botPoints = Math.min(game.totalRounds, Math.max(0, game.botCorrectCount ?? 0));

    await prisma.game.update({ where: { id: gameId }, data: { finishedAt: new Date() } });
    await prisma.score.create({ data: { userId: game.userId, points: userPoints } });

    return { userPoints, botPoints, win: userPoints > botPoints };
  });
};