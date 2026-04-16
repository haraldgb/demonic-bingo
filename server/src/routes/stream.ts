import type { FastifyInstance } from 'fastify';
import { subscribe } from '../bus.js';
import { buildGameState } from '../domain/state.js';

export async function streamRoutes(app: FastifyInstance) {
  app.get('/api/stream', (req, reply) => {
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    let closed = false;
    const write = (event: string, data: unknown) => {
      if (closed) return;
      reply.raw.write(`event: ${event}\n`);
      reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    // Initial snapshot
    buildGameState().then(s => write('state', s)).catch(err => {
      reply.log.error({ err }, 'initial state failed');
    });

    const unsub = subscribe(({ event, data }) => write(event, data));
    const keep = setInterval(() => {
      if (!closed) reply.raw.write(': ping\n\n');
    }, 15000);

    req.raw.on('close', () => {
      closed = true;
      clearInterval(keep);
      unsub();
    });
  });
}
