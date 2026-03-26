import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../app.js';

const app = buildApp();

// Create a test user and get a token
const uid = Date.now().toString(36).slice(-6);
const TEST_USER = {
  email: `season-${uid}@oesm.dev`,
  username: `season_${uid}`,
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

describe('Season API', () => {
  it('GET /api/season/current — returns active season data', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/season/current',
      headers: { authorization: `Bearer ${accessToken}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.id).toBeDefined();
    expect(body.year).toBeDefined();
    expect(body.currentDay).toBeGreaterThanOrEqual(1);
    expect(body.status).toBe('active');
    expect(body.currentPhase).toBeDefined();
    expect(body.splits).toBeDefined();
    expect(typeof body.matchesToday).toBe('number');
  });

  it('GET /api/season/current — requires auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/season/current',
    });

    expect(res.statusCode).toBe(401);
  });

  it('POST /api/season/advance-day — requires auth', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/season/advance-day',
    });

    expect(res.statusCode).toBe(401);
  });
});
