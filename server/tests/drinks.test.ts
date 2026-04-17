import { describe, it, expect } from 'vitest';
import Fastify from 'fastify';
import { drinksRoutes } from '../src/routes/drinks.js';

async function makeApp() {
  const app = Fastify();
  await app.register(drinksRoutes);
  return app;
}

describe('POST /api/drink-units', () => {
  it('rejects non-unit delta with 400', async () => {
    const app = await makeApp();
    const r = await app.inject({ method: 'POST', url: '/api/drink-units', payload: { profileId: 'P1', delta: 5 } });
    expect(r.statusCode).toBe(400);
  });

  it('rejects unknown profile id with 400', async () => {
    const app = await makeApp();
    const r = await app.inject({ method: 'POST', url: '/api/drink-units', payload: { profileId: 'P9', delta: 1 } });
    expect(r.statusCode).toBe(400);
  });

  it('accepts +1 for valid profile', async () => {
    const app = await makeApp();
    const r = await app.inject({ method: 'POST', url: '/api/drink-units', payload: { profileId: 'P1', delta: 1 } });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ ok: true });
  });
});
