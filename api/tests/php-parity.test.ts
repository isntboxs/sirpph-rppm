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

function setCookieLines(response: { headers: Record<string, unknown> }): string[] {
  const raw = response.headers['set-cookie'];
  return (Array.isArray(raw) ? raw : raw ? [String(raw)] : []).map(String);
}

async function login(username: string, password: string, remember = false) {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username, password, remember },
  });
  assert.equal(response.statusCode, 200);
  return { cookie: cookieHeader(response), body: response.json(), headers: response.headers };
}

test('remember me keeps the login cookie for 30 days', async () => {
  const remembered = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'guru_a', password: 'guru123', remember: true },
  });
  assert.equal(remembered.statusCode, 200);
  const rememberedCookie = setCookieLines(remembered).join('; ');
  assert.match(rememberedCookie, /Max-Age=2592000/i);

  const session = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'guru_a', password: 'guru123', remember: false },
  });
  assert.equal(session.statusCode, 200);
  const sessionCookie = setCookieLines(session).join('; ');
  assert.doesNotMatch(sessionCookie, /Max-Age=/i);
});

test('login returns the role home path for each role', async () => {
  const admin = await login('admin', 'admin123');
  const kepala = await login('kepala', 'kepala123');
  const guru = await login('guru_a', 'guru123');
  assert.equal(admin.body.redirect, '/');
  assert.equal(kepala.body.redirect, '/');
  assert.equal(guru.body.redirect, '/');
});

test('password reset notification opens /pengguna and is limited to 5 requests per minute', async () => {
  const admin = await login('admin', 'admin123');
  const first = await app.inject({
    method: 'POST',
    url: '/api/auth/password-reset-request',
    remoteAddress: '203.0.113.50',
    payload: { username: 'guru_b', password_baru: 'guru999' },
  });
  assert.equal(first.statusCode, 200);

  const notes = await app.inject({
    method: 'GET',
    url: '/api/notifications',
    headers: { cookie: admin.cookie },
  });
  const resetNote = (notes.json().notifications as Array<{ judul: string; url: string }>).find((item) => item.judul === 'Lupa Password');
  assert.ok(resetNote);
  assert.equal(resetNote.url, '/pengguna');

  for (let i = 0; i < 4; i += 1) {
    const next = await app.inject({
      method: 'POST',
      url: '/api/auth/password-reset-request',
      remoteAddress: '203.0.113.50',
      payload: { username: 'guru_b', password_baru: 'guru999' },
    });
    assert.equal(next.statusCode, 200);
  }
  const blocked = await app.inject({
    method: 'POST',
    url: '/api/auth/password-reset-request',
    remoteAddress: '203.0.113.50',
    payload: { username: 'guru_b', password_baru: 'guru999' },
  });
  assert.equal(blocked.statusCode, 429);
});

test('laporan list supports search, status filter, and stats', async () => {
  const guru = await login('guru_a', 'guru123');
  const all = await app.inject({ method: 'GET', url: '/api/laporan', headers: { cookie: guru.cookie } });
  assert.equal(all.statusCode, 200);
  const body = all.json() as { laporans: Array<{ tema_name: string; status: string }>; stats: { total: number; disetujui: number; menunggu: number } };
  assert.ok(body.stats);
  assert.equal(typeof body.stats.total, 'number');
  assert.equal(typeof body.stats.disetujui, 'number');
  assert.equal(typeof body.stats.menunggu, 'number');

  const filtered = await app.inject({
    method: 'GET',
    url: '/api/laporan?status=draft',
    headers: { cookie: guru.cookie },
  });
  assert.equal(filtered.statusCode, 200);
  for (const item of filtered.json().laporans as Array<{ status: string }>) {
    assert.equal(item.status, 'draft');
  }

  const search = await app.inject({
    method: 'GET',
    url: '/api/laporan?search=zzz-tidak-ada',
    headers: { cookie: guru.cookie },
  });
  assert.equal(search.statusCode, 200);
  assert.equal((search.json().laporans as unknown[]).length, 0);
});

test('guru RPP list counts only approved RPP as terisi', async () => {
  const guru = await login('guru_a', 'guru123');
  const list = await app.inject({ method: 'GET', url: '/api/rpp', headers: { cookie: guru.cookie } });
  assert.equal(list.statusCode, 200);
  const body = list.json() as { rppms: Array<{ status: string }>; rppm_terisi: number };
  const approved = body.rppms.filter((item) => item.status === 'disetujui').length;
  assert.equal(body.rppm_terisi, approved);
});

test('admin RPP list includes gurus who have no RPP yet', async () => {
  const admin = await login('admin', 'admin123');
  const list = await app.inject({ method: 'GET', url: '/api/rpp', headers: { cookie: admin.cookie } });
  assert.equal(list.statusCode, 200);
  const body = list.json() as { gurus: Array<{ id: number; name: string; kelas_name: string | null }>; rppms: unknown[] };
  assert.ok(Array.isArray(body.gurus));
  assert.ok(body.gurus.length >= 2);
});

test('validasi tema returns pending and history collections', async () => {
  const kepala = await login('kepala', 'kepala123');
  const list = await app.inject({ method: 'GET', url: '/api/validasi/tema', headers: { cookie: kepala.cookie } });
  assert.equal(list.statusCode, 200);
  const body = list.json() as { pending: unknown[]; history: unknown[] };
  assert.ok(Array.isArray(body.pending));
  assert.ok(Array.isArray(body.history));
});

test('validasi laporan returns pending and approved stats', async () => {
  const kepala = await login('kepala', 'kepala123');
  const list = await app.inject({ method: 'GET', url: '/api/validasi/laporan', headers: { cookie: kepala.cookie } });
  assert.equal(list.statusCode, 200);
  const stats = list.json().stats as { pending: number; disetujui: number };
  assert.equal(typeof stats.pending, 'number');
  assert.equal(typeof stats.disetujui, 'number');
});

test('monitoring includes guru phone numbers', async () => {
  const kepala = await login('kepala', 'kepala123');
  const list = await app.inject({ method: 'GET', url: '/api/monitoring', headers: { cookie: kepala.cookie } });
  assert.equal(list.statusCode, 200);
  const guru = (list.json().guru as Array<{ no_telp?: string | null }>)[0];
  assert.ok(guru);
  assert.ok('no_telp' in guru);
});

test('returning a laporan notifies the guru', async () => {
  const guru = await login('guru_a', 'guru123');
  const kepala = await login('kepala', 'kepala123');
  const laporanList = await app.inject({ method: 'GET', url: '/api/laporan', headers: { cookie: guru.cookie } });
  const laporan = (laporanList.json().laporans as Array<{ id: number; status: string }>).find((item) => item.status === 'pending' || item.status === 'draft' || item.status === 'dikembalikan');
  assert.ok(laporan, 'perlu laporan yang bisa dikirim');

  if (laporan.status !== 'pending') {
    const sent = await app.inject({
      method: 'POST',
      url: `/api/laporan/${laporan.id}`,
      headers: { cookie: guru.cookie },
      payload: { tanggal: '2026-07-08', keterangan_singkat: 'Siap dikirim', action: 'send' },
    });
    assert.equal(sent.statusCode, 200);
  }

  const returned = await app.inject({
    method: 'PUT',
    url: `/api/validasi/laporan/${laporan.id}/kembalikan`,
    headers: { cookie: kepala.cookie },
    payload: { catatan: 'Tambah foto kegiatan' },
  });
  assert.equal(returned.statusCode, 200);

  const notes = await app.inject({ method: 'GET', url: '/api/notifications', headers: { cookie: guru.cookie } });
  const found = (notes.json().notifications as Array<{ judul: string; pesan: string }>).some((item) => item.judul === 'Laporan RPP Dikembalikan' && item.pesan.includes('Tambah foto kegiatan'));
  assert.equal(found, true);
});

test('kepala badge reports pending RPP count', async () => {
  const kepala = await login('kepala', 'kepala123');
  const badge = await app.inject({ method: 'GET', url: '/api/badge', headers: { cookie: kepala.cookie } });
  assert.equal(badge.statusCode, 200);
  assert.equal(typeof badge.json().rppm_count, 'number');
});

test('imported notification urls map onto JavaScript website routes', async () => {
  const kepala = await login('kepala', 'kepala123');
  const guru = await login('guru_a', 'guru123');
  const admin = await login('admin', 'admin123');
  for (const session of [kepala, guru, admin]) {
    const notes = await app.inject({
      method: 'GET',
      url: '/api/notifications',
      headers: { cookie: session.cookie },
    });
    assert.equal(notes.statusCode, 200);
    for (const item of notes.json().notifications as Array<{ url?: string }>) {
      const url = String(item.url ?? '');
      assert.doesNotMatch(url, /sipenaqi\.my\.id|localhost:8000|\/validasi-rppm|\/rppm\/|\/laporan-rpp|\/kelola-pengguna|\/kelola-tema/);
      assert.match(url, /^\/[a-z0-9\-/?=_]*$/i);
    }
  }
});

test('web push public key and subscription endpoints exist', async () => {
  const guru = await login('guru_a', 'guru123');
  const key = await app.inject({ method: 'GET', url: '/api/notifications/vapid-public-key', headers: { cookie: guru.cookie } });
  assert.equal(key.statusCode, 200);
  const saved = await app.inject({
    method: 'POST',
    url: '/api/notifications/web-push',
    headers: { cookie: guru.cookie },
    payload: {
      endpoint: 'https://example.test/push/1',
      keys: { p256dh: 'abc', auth: 'def' },
    },
  });
  assert.equal(saved.statusCode, 200);
});
