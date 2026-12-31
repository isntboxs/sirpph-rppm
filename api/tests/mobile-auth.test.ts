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

test('login still sets cookie and also returns a bearer token for mobile', async () => {
  const login = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'guru_a', password: 'guru123' },
  });
  assert.equal(login.statusCode, 200);
  const body = login.json();
  assert.equal(body.user.username, 'guru_a');
  assert.equal(typeof body.token, 'string');
  assert.ok(body.token.length > 20);
  assert.match(String(login.headers['set-cookie'] ?? ''), /HttpOnly/i);

  const cookieMe = await app.inject({
    method: 'GET',
    url: '/api/auth/me',
    headers: { cookie: cookieHeader(login) },
  });
  assert.equal(cookieMe.statusCode, 200);

  const bearerMe = await app.inject({
    method: 'GET',
    url: '/api/auth/me',
    headers: { authorization: `Bearer ${body.token}` },
  });
  assert.equal(bearerMe.statusCode, 200);
  assert.equal(bearerMe.json().user.role, 'guru');
});
