import Fastify from 'fastify';
import cors from '@fastify/cors';
import { env } from './env.js';

const app = Fastify({ logger: { level: env.LOG_LEVEL, transport: { target: 'pino-pretty' } } });
await app.register(cors, { origin: true });
app.get('/healthz', async () => ({ ok: true }));
await app.listen({ port: env.PORT, host: '0.0.0.0' });
