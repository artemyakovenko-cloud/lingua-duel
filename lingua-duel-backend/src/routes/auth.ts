import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';

export const authRoutes: FastifyPluginAsync = async (app) => {
  app.post('/guest', async () => {
    const nickname = `player_${Math.random().toString(36).slice(2, 8)}`;
    const user = await prisma.user.create({ data: { nickname } });
    return { userId: user.id, nickname: user.nickname };
  });

  app.post('/rename', async (req, res) => {
    const schema = z.object({ userId: z.string().uuid(), nickname: z.string().min(3).max(24) });
    const body = schema.parse(req.body);
    const user = await prisma.user.update({ where: { id: body.userId }, data: { nickname: body.nickname } });
    return { ok: true, nickname: user.nickname };
  });
};
