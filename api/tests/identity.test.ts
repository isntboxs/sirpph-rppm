import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { buildApp } from '../src/app.js';

const app = await buildApp();

before(async () => {
  await app.ready();
});

after(async () => {
  await app.close();
});

function cookieHeader(response: { headers: Record<string, unknown> }): string {
  const raw = response.headers['set-cookie'];
  const cookies = Array.isArray(raw) ? raw : raw ? [String(raw)] : [];
  return cookies.map((item) => String(item).split(';')[0]).join('; ');
}

test('login with Laravel $2y$ bcrypt hash sets HttpOnly cookie', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'admin', password: 'admin123' },
  });

  assert.equal(response.statusCode, 200);
  const body = response.json();
  assert.equal(body.user.username, 'admin');
  assert.equal(body.user.role, 'admin');
  assert.equal(body.user.password, undefined);

  const setCookie = String(response.headers['set-cookie'] ?? '');
  assert.match(setCookie, /token=/);
  assert.match(setCookie, /HttpOnly/i);
});

test('login rejects wrong password', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'admin', password: 'salah' },
  });

  assert.equal(response.statusCode, 401);
  assert.equal(response.json().error.code, 'INVALID_CREDENTIALS');
});

test('login rejects inactive user', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'nonaktif', password: 'admin123' },
  });

  assert.equal(response.statusCode, 401);
});

test('me without cookie returns 401', async () => {
  const response = await app.inject({
    method: 'GET',
    url: '/api/auth/me',
  });

  assert.equal(response.statusCode, 401);
});

test('me with login cookie returns current role', async () => {
  const login = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'guru_a', password: 'guru123' },
  });

  const response = await app.inject({
    method: 'GET',
    url: '/api/auth/me',
    headers: { cookie: cookieHeader(login) },
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.json().user.username, 'guru_a');
  assert.equal(response.json().user.role, 'guru');
});

test('logout clears session so me returns 401', async () => {
  const login = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'kepala', password: 'kepala123' },
  });

  const logout = await app.inject({
    method: 'POST',
    url: '/api/auth/logout',
    headers: { cookie: cookieHeader(login) },
  });
  assert.equal(logout.statusCode, 200);

  const me = await app.inject({
    method: 'GET',
    url: '/api/auth/me',
    headers: { cookie: cookieHeader(logout) },
  });
  assert.equal(me.statusCode, 401);
});

test('password reset request stores code for existing user', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/password-reset-request',
    payload: { username: 'guru_a', password_baru: 'baru' },
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.json().status, true);
  assert.equal(String(response.json().code).length, 5);
});
