import { FastifyInstance } from 'fastify';
import prisma from '../lib/prisma';

export async function historyRoutes(app: FastifyInstance) {
  /**
   * GET /user/:userId/games
   * Повертає історію ігор користувача (останні 100)
   */
  app.get('/user/:userId/games', async (req, reply) => {
    const { userId } = req.params as { userId: string };

    const games = await prisma.game.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        createdAt: true,
        langFrom: true,
        langTo: true,
        level: true,
        mode: true,
        playerScore: true,
        botScore: true,
      },
    });

    const formatted = games.map(g => ({
      gameId: g.id,
      date: g.createdAt,
      from: g.langFrom,
      to: g.langTo,
      level: g.level,
      mode: g.mode,
      userPoints: g.playerScore,
      botPoints: g.botScore,
    }));

    reply.send(formatted);
  });

  /**
   * (опціонально) GET /game/:id/result — повний результат однієї гри
   */
  app.get('/game/:id/result', async (req, reply) => {
    const { id } = req.params as { id: string };

    const g = await prisma.game.findUnique({
      where: { id },
      include: {
        roundsRel: true,
      },
    });

    if (!g) {
      reply.code(404).send({ error: 'Game not found' });
      return;
    }

    reply.send({
      gameId: g.id,
      mode: (g as any).mode,
      level: (g as any).level,
      from: (g as any).langFrom,
      to: (g as any).langTo,
      userPoints: (g as any).playerScore,
      botPoints: (g as any).botScore,
      rounds: (g as any).roundsRel,
      startedAt: (g as any).startedAt,
      finishedAt: (g as any).finishedAt,
    });
  });

  /**
   * GET /game/:id — деталі гри для сторінки Result
   * Повертає уніфікований формат:
   * { gameId, from, to, level, mode, userPoints, botPoints, rounds: [...] }
   */
  app.get('/game/:id', async (req, reply) => {
    const { id } = req.params as { id: string };

    try {
      const game = await prisma.game.findUnique({
        where: { id },
        include: {
          // у моделі Game зв'язок на раунди називається roundsRel
          roundsRel: {
            include: { word: true }, // тягнемо слово, щоб мати prompt/correct
          },
        },
      });

      if (!game) {
        reply.code(404).send({ error: 'Game not found' });
        return;
      }

      // Рахунок: беремо з Game, або рахуємо по correct у раундах
      const userPoints =
        (game as any).playerScore ??
        (game as any).userPoints ??
        (game.roundsRel?.filter((r: any) => r.correct).length ?? 0);

      const botPoints =
        (game as any).botScore ??
        (game as any).botPoints ??
        (game as any).botCorrectCount ??
        0;

      const rounds = Array.isArray(game.roundsRel)
        ? game.roundsRel.map((r: any) => ({
            roundId: r.id,
            prompt: r.word?.textFrom ?? r.word?.from ?? '',
            correct: r.word?.textTo ?? r.word?.to ?? '',
            player: {
              text: r.answer ?? '',
              isCorrect: r.correct ?? undefined,
              points: r.correct ? 1 : 0,
              timeMs: r.timeMs ?? undefined,
            },
            bot: { text: '', isCorrect: undefined, points: 0, timeMs: undefined },
            choices: undefined,
          }))
        : [];

      reply.send({
        gameId: game.id,
        from: (game as any).langFrom ?? (game as any).from ?? '',
        to: (game as any).langTo ?? (game as any).to ?? '',
        level: (game as any).level ?? null,
        mode: (game as any).mode ?? null,
        userPoints,
        botPoints,
        rounds,
      });
    } catch (e: any) {
      req.log?.error?.(e);
      reply.code(500).send({ error: e?.message || 'Failed to load game' });
    }
  });
}