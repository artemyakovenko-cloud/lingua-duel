import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { chooseWords, mcqChoices } from '../services/bot.js';
import { checkTypeIn } from '../services/typein.js';

const ROUNDS = 10;
const TIMER_MS = 5000;

export const gameRoutes: FastifyPluginAsync = async (app) => {
  app.post('/start', async (req) => {
    const schema = z.object({ userId: z.string().uuid(), mode: z.enum(['mcq', 'typein', 'mixed']).default('mcq'), level: z.string().optional() });
    const { userId, mode, level } = schema.parse(req.body);

    const botCorrectCount = Math.floor(Math.random() * 7) + 4; // 4..10
    const picked = await chooseWords(ROUNDS, level);

    const game = await prisma.game.create({ data: { userId, mode, totalRounds: ROUNDS, botCorrectCount } });

    const rounds = await Promise.all(
      picked.map((w) =>
        prisma.round.create({ data: { gameId: game.id, wordId: w.id, correct: false, timeMs: 0 } })
      )
    );

    const payload = await Promise.all(
      rounds.map(async (r, i) => {
        const w = picked[i];
        const choices = mode !== 'typein' ? await mcqChoices(w) : undefined;
        return { roundId: r.id, word: { id: w.id, from: w.textFrom, to: w.textToCorrect }, choices };
      })
    );

    return { gameId: game.id, rounds: payload, timerMs: TIMER_MS };
  });

  app.post('/answer', async (req, res) => {
    const schema = z.object({ gameId: z.string(), roundId: z.string(), mode: z.enum(['mcq', 'typein']), answer: z.string(), startedAt: z.number() });
    const { gameId, roundId, mode, answer, startedAt } = schema.parse(req.body);

    const now = Date.now();
    const elapsed = now - startedAt;
    const round = await prisma.round.findUnique({ where: { id: roundId }, include: { word: true } });
    if (!round) return res.status(404).send({ error: 'round not found' });

    const inTime = elapsed <= 5600;
    let isCorrect = false;
    if (inTime) {
      if (mode === 'mcq') {
        isCorrect = answer.trim() === round.word.textToCorrect;
      } else {
        isCorrect = checkTypeIn(answer, round.word.textToCorrect);
      }
    }

    await prisma.round.update({ where: { id: roundId }, data: { correct: isCorrect, answer: answer, timeMs: Math.min(elapsed, 60000) } });
    return { correct: isCorrect };
  });

  app.post('/finish', async (req) => {
    const schema = z.object({ gameId: z.string() });
    const { gameId } = schema.parse(req.body);

    const game = await prisma.game.findUnique({ where: { id: gameId }, include: { rounds: true } });
    if (!game) return { error: 'game not found' };

    const userPoints = game.rounds.filter((r) => r.correct).length;
    const botPoints = Math.min(game.totalRounds, Math.max(0, game.botCorrectCount ?? 0));

    await prisma.game.update({ where: { id: gameId }, data: { finishedAt: new Date() } });
    await prisma.score.create({ data: { userId: game.userId, points: userPoints } });

    return { userPoints, botPoints, win: userPoints > botPoints };
  });
};
