import Fastify from 'fastify';
import dotenv from 'dotenv';
import { authRoutes } from './routes/auth';
import { gameRoutes } from './routes/game';
import { leaderboardRoutes } from './routes/leaderboard';
import { roomRoutes } from './routes/room';

dotenv.config();

const app = Fastify({ logger: true });

// CORS
app.addHook('onRequest', (req, reply, done) => {
  const origin = process.env.CORS_ORIGIN?.trim() || '*';

  // Якщо запит прийшов із дозволеного домену — додаємо заголовки
  reply.header('Access-Control-Allow-Origin', origin);
  reply.header('Access-Control-Allow-Credentials', 'true');
  reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  reply.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    reply.status(204).send();
    return;
  }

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
