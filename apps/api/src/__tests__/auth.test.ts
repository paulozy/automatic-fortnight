import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../app.js';

const app = buildApp();

beforeAll(async () => {
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

const uid = Date.now().toString(36).slice(-6);
const TEST_USER = {
  email: `t-${uid}@oesm.dev`,
  username: `tst_${uid}`,
  password: 'password123',
};

function post(url: string, payload: object, headers?: Record<string, string>) {
  return app.inject({
    method: 'POST',
    url,
    headers: { 'content-type': 'application/json', ...headers },
    payload,
  });
}

let accessToken: string;
let refreshToken: string;

describe('Auth Module', () => {
  it('POST /api/auth/register — creates a new user', async () => {
    const res = await post('/api/auth/register', TEST_USER);

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.user.email).toBe(TEST_USER.email);
    expect(body.user.username).toBe(TEST_USER.username);
    expect(body.accessToken).toBeDefined();
    expect(body.refreshToken).toBeDefined();

    accessToken = body.accessToken;
    refreshToken = body.refreshToken;
  });

  it('POST /api/auth/register — rejects duplicate email', async () => {
    const res = await post('/api/auth/register', TEST_USER);
    expect(res.statusCode).toBe(409);
  });

  it('POST /api/auth/login — returns tokens', async () => {
    const res = await post('/api/auth/login', {
      email: TEST_USER.email,
      password: TEST_USER.password,
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.accessToken).toBeDefined();
    expect(body.refreshToken).toBeDefined();

    accessToken = body.accessToken;
    refreshToken = body.refreshToken;
  });

  it('POST /api/auth/login — rejects wrong password', async () => {
    const res = await post('/api/auth/login', {
      email: TEST_USER.email,
      password: 'wrongpassword',
    });

    expect(res.statusCode).toBe(401);
  });

  it('POST /api/auth/refresh — rotates tokens', async () => {
    const res = await post('/api/auth/refresh', { refreshToken });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.accessToken).toBeDefined();
    expect(body.refreshToken).toBeDefined();

    accessToken = body.accessToken;
    refreshToken = body.refreshToken;
  });

  it('POST /api/auth/logout — succeeds', async () => {
    const res = await post('/api/auth/logout', { refreshToken }, {
      authorization: `Bearer ${accessToken}`,
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().success).toBe(true);
  });

  it('protected routes reject unauthenticated requests', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/teams/mine',
    });

    expect(res.statusCode).toBe(401);
  });
});
