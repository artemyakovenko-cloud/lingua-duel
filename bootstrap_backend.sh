#!/bin/bash
set -euo pipefail

ROOT="lingua-duel-backend"
echo ">> Creating $ROOT ..."
rm -rf "$ROOT"
mkdir -p "$ROOT/src/routes" "$ROOT/src/services" "$ROOT/src/lib" "$ROOT/prisma"

# package.json
cat > "$ROOT/package.json" <<'JSON'
{
  "name": "lingua-duel-backend",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "tsx src/server.ts",
    "start": "node --enable-source-maps dist/server.js",
    "build": "tsc -p tsconfig.json",
    "seed": "tsx prisma/seed.ts",
    "prisma:migrate": "prisma migrate dev",
    "prisma:generate": "prisma generate"
  },
  "dependencies": {
    "@prisma/client": "^5.19.0",
    "dotenv": "^16.4.5",
    "fastify": "^4.28.1",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/node": "^22.5.0",
    "prisma": "^5.19.0",
    "tsx": "^4.16.2",
    "typescript": "^5.5.4"
  }
}
JSON

# tsconfig.json
cat > "$ROOT/tsconfig.json" <<'JSON'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "strict": true,
    "skipLibCheck": true,
    "outDir": "dist"
  },
  "include": ["src", "prisma"]
}
JSON

# .env.example
cat > "$ROOT/.env.example" <<'ENV'
DATABASE_URL=postgresql://user:pass@host:5432/db?schema=public
PORT=8080
CORS_ORIGIN=http://localhost:5173
ENV

# src/server.ts
cat > "$ROOT/src/server.ts" <<'TS'
import Fastify from 'fastify';
import dotenv from 'dotenv';
import { authRoutes } from './routes/auth.js';
import { gameRoutes } from './routes/game.js';
import { leaderboardRoutes } from './routes/leaderboard.js';
import { roomRoutes } from './routes/room.js';

dotenv.config();

const app = Fastify({ logger: true });

// Minimal CORS
app.addHook('onRequest', (req, reply, done) => {
  const origin = process.env.CORS_ORIGIN || '*';
  reply.header('Access-Control-Allow-Origin', origin);
  reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  reply.header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') return reply.status(204).send();
  done();
});

app.register(authRoutes, { prefix: '/auth' });
app.register(gameRoutes, { prefix: '/game' });
app.register(leaderboardRoutes, { prefix: '/leaderboard' });
app.register(roomRoutes, { prefix: '/room' });

const port = Number(process.env.PORT || 8080);
app.listen({ port, host: '0.0.0.0' }).then(() => {
  app.log.info(`API on :${port}`);
});
TS

# src/lib/prisma.ts
cat > "$ROOT/src/lib/prisma.ts" <<'TS'
import { PrismaClient } from '@prisma/client';
export const prisma = new PrismaClient();
TS

# src/routes/auth.ts
cat > "$ROOT/src/routes/auth.ts" <<'TS'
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
TS

# src/routes/game.ts
cat > "$ROOT/src/routes/game.ts" <<'TS'
import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { chooseWords, mcqChoices } from '../services/bot.js';
import { checkTypeIn } from '../services/typein.js';

const ROUNDS = 10;
const TIMER_MS = 7500;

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
TS

# prisma/schema.prisma
cat > "$ROOT/prisma/schema.prisma" <<'PRISMA'
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id        String   @id @default(uuid())
  nickname  String
  createdAt DateTime @default(now())
  games     Game[]
  scores    Score[]
}

model Word {
  id            String   @id @default(cuid())
  langFrom      String
  langTo        String
  textFrom      String
  textToCorrect String
  distractors   String[]
  level         String
  createdAt     DateTime @default(now())
  rounds        Round[]

  @@unique([textFrom, textToCorrect], name: "textFrom_textToCorrect_unique")
}

model Game {
  id              String   @id @default(cuid())
  userId          String
  mode            String
  totalRounds     Int
  botCorrectCount Int?
  seed            String?
  startedAt       DateTime @default(now())
  finishedAt      DateTime?
  user            User     @relation(fields: [userId], references: [id])
  rounds          Round[]
}

model Round {
  id      String   @id @default(cuid())
  gameId  String
  wordId  String
  correct Boolean
  answer  String?
  timeMs  Int
  game    Game    @relation(fields: [gameId], references: [id])
  word    Word    @relation(fields: [wordId], references: [id])
}

model Score {
  id        String   @id @default(cuid())
  userId    String
  points    Int
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id])
}

model Room {
  id        String   @id @default(cuid())
  code      String   @unique
  seed      String
  state     String
  hostId    String
  guestId   String?
  createdAt DateTime @default(now())
}
PRISMA

echo ">> Done. Backend scaffolded at $ROOT"
