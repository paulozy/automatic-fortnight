import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../app.js';

const app = buildApp();

const uid = Date.now().toString(36).slice(-6);
const TEST_USER = {
  email: `tournament-${uid}@oesm.dev`,
  username: `tournament_${uid}`,
  password: 'password123',
};

let accessToken: string;

beforeAll(async () => {
  await app.ready();

  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/register',
    headers: { 'content-type': 'application/json' },
    payload: TEST_USER,
  });
  accessToken = res.json().accessToken;
});

afterAll(async () => {
  await app.close();
});

describe('Tournament API', () => {
  it('GET /api/tournaments — returns tournament list', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tournaments',
      headers: { authorization: `Bearer ${accessToken}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.tournaments).toBeDefined();
    expect(Array.isArray(body.tournaments)).toBe(true);
  });

  it('GET /api/tournaments — requires auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tournaments',
    });

    expect(res.statusCode).toBe(401);
  });

  it('GET /api/tournaments/:id — 404 for non-existent', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tournaments/00000000-0000-0000-0000-000000000000',
      headers: { authorization: `Bearer ${accessToken}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('GET /api/tournaments/:id — requires auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tournaments/00000000-0000-0000-0000-000000000000',
    });

    expect(res.statusCode).toBe(401);
  });

  it('GET /api/tournaments/:id/bracket — 404 for non-existent', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tournaments/00000000-0000-0000-0000-000000000000/bracket',
      headers: { authorization: `Bearer ${accessToken}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('GET /api/tournaments/:id/bracket — requires auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tournaments/00000000-0000-0000-0000-000000000000/bracket',
    });

    expect(res.statusCode).toBe(401);
  });

  it('GET /api/tournaments/:id/matches — 404 for non-existent', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tournaments/00000000-0000-0000-0000-000000000000/matches',
      headers: { authorization: `Bearer ${accessToken}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('GET /api/tournaments/:id/matches — requires auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tournaments/00000000-0000-0000-0000-000000000000/matches',
    });

    expect(res.statusCode).toBe(401);
  });
});
