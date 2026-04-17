import { describe, it, expect } from 'vitest';
import Fastify from 'fastify';
import { adminRoutes } from '../src/routes/admin.js';

async function makeApp() {
  const app = Fastify();
  await app.register(adminRoutes);
  return app;
}

describe('POST /api/admin/set-avatar', () => {
  it('rejects unknown slug with 400', async () => {
    const app = await makeApp();
    const r = await app.inject({
      method: 'POST',
      url: '/api/admin/set-avatar',
      payload: { profileId: 'P1', avatarSlug: 'lucas' },
    });
    expect(r.statusCode).toBe(400);
  });

  it('accepts null', async () => {
    const app = await makeApp();
    const r = await app.inject({
      method: 'POST',
      url: '/api/admin/set-avatar',
      payload: { profileId: 'P1', avatarSlug: null },
    });
    expect(r.statusCode).toBe(200);
  });

  it('accepts a valid slug', async () => {
    const app = await makeApp();
    const r = await app.inject({
      method: 'POST',
      url: '/api/admin/set-avatar',
      payload: { profileId: 'P1', avatarSlug: 'lukas' },
    });
    expect(r.statusCode).toBe(200);
  });

  it('rejects unknown profileId with 400', async () => {
    const app = await makeApp();
    const r = await app.inject({
      method: 'POST',
      url: '/api/admin/set-avatar',
      payload: { profileId: 'P9', avatarSlug: 'lukas' },
    });
    expect(r.statusCode).toBe(400);
  });
});
