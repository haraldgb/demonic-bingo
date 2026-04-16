import type { FastifyInstance } from 'fastify';
import { buildGameState } from '../domain/state.js';

export async function stateRoutes(app: FastifyInstance) {
  app.get('/api/state', async () => buildGameState());
}
