import Fastify from 'fastify';
import dotenv from 'dotenv';
import { authRoutes } from './routes/auth';
import { gameRoutes } from './routes/game';
import { leaderboardRoutes } from './routes/leaderboard';
import { roomRoutes } from './routes/room';
import { historyRoutes } from './routes/history'; // ← історія (user games, game result)

dotenv.config();

const app = Fastify({ logger: true });

// --- CORS (простий варіант) ---
app.addHook('onRequest', (req, reply, done) => {
  const origin = process.env.CORS_ORIGIN?.trim() || '*';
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

// --- Healthcheck ---
app.get('/health', async () => ({ ok: true }));

// --- Маршрути ---
app.register(authRoutes, { prefix: '/auth' });
app.register(gameRoutes, { prefix: '/game' });
app.register(leaderboardRoutes, { prefix: '/leaderboard' });
app.register(roomRoutes, { prefix: '/room' });

// ВАЖЛИВО: без префікса, щоб URL були /user/:userId/games і /game/:id/result
app.register(historyRoutes);

// --- Глобальний обробник помилок (щоб бачити стек у логах) ---
app.setErrorHandler((err, req, reply) => {
  req.log.error({ err }, 'Unhandled error');
  reply.status(err.statusCode ?? 500).send({
    message: err.message ?? 'Internal Server Error',
  });
});

const port = Number(process.env.PORT || 8080);
app
  .listen({ port, host: '0.0.0.0' })
  .then(() => app.log.info(`API on :${port}`));