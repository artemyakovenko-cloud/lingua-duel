import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { chooseWords } from '../services/bot.js';

function makeCode() { return Math.random().toString(36).slice(2, 8).toUpperCase(); }

export const roomRoutes: FastifyPluginAsync = async (app) => {
  app.post('/create', async (req) => {
    const schema = z.object({ hostId: z.string().uuid(), level: z.string().optional() });
    const { hostId } = schema.parse(req.body);
    const code = makeCode();
    const seed = Math.random().toString(36).slice(2);
    const room = await prisma.room.create({ data: { code, seed, state: 'waiting', hostId } });
    return { code: room.code, seed: room.seed };
  });

  app.post('/:code/join', async (req, res) => {
    const code = (req.params as any).code as string;
    const schema = z.object({ guestId: z.string().uuid() });
    const { guestId } = schema.parse(req.body);
    const room = await prisma.room.update({ where: { code }, data: { guestId, state: 'open' } }).catch(() => null);
    if (!room) return res.status(404).send({ error: 'room not found' });
    return { ok: true };
  });

  app.get('/:code/game-config', async (req, res) => {
    const code = (req.params as any).code as string;
    const room = await prisma.room.findUnique({ where: { code } });
    if (!room) return res.status(404).send({ error: 'room not found' });
    const picked = await chooseWords(10);
    return { seed: room.seed, rounds: picked.map((w) => ({ id: w.id, from: w.textFrom, to: w.textToCorrect })) };
  });
};