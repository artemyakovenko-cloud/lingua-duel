import { FastifyPluginAsync } from 'fastify';
import { prisma } from '../lib/prisma.js';

export const leaderboardRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', async () => {
    const top = await prisma.score.findMany({
      orderBy: { points: 'desc' },
      take: 50,
      include: { user: true }
    });
    return top.map((s) => ({
      nickname: s.user.nickname,
      points: s.points,
      when: s.createdAt,
    }));
  });
};