import Fastify from 'fastify';
import cors from '@fastify/cors';
import { env } from './env.js';
import { progressRoutes } from './routes/progress.js';
import { actionRoutes } from './routes/actions.js';
import { adminRoutes } from './routes/admin.js';
import { stateRoutes } from './routes/state.js';
import { streamRoutes } from './routes/stream.js';

const app = Fastify({ logger: { level: env.LOG_LEVEL, transport: { target: 'pino-pretty' } } });
await app.register(cors, { origin: true });
app.get('/healthz', async () => ({ ok: true }));
await app.register(progressRoutes);
await app.register(actionRoutes);
await app.register(adminRoutes);
await app.register(stateRoutes);
await app.register(streamRoutes);
await app.listen({ port: env.PORT, host: '0.0.0.0' });
