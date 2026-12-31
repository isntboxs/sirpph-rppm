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

async function login(username: string, password: string) {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username, password },
  });
  assert.equal(response.statusCode, 200);
  return cookieHeader(response);
}

test('admin cannot delete an admin account', async () => {
  const cookie = await login('admin', 'admin123');
  const users = await app.inject({ method: 'GET', url: '/api/users', headers: { cookie } });
  const admin = (users.json().users as Array<{ id: number; username: string }>).find((item) => item.username === 'admin');
  assert.ok(admin);
  const response = await app.inject({
    method: 'DELETE',
    url: `/api/users/${admin.id}`,
    headers: { cookie },
  });
  assert.equal(response.statusCode, 422);
  const stillThere = await app.inject({ method: 'GET', url: '/api/users', headers: { cookie } });
  assert.ok((stillThere.json().users as Array<{ username: string }>).some((item) => item.username === 'admin'));
});

test('admin can create, delete, and reactivate guru accounts', async () => {
  const cookie = await login('admin', 'admin123');
  const kelas = await app.inject({ method: 'GET', url: '/api/kelas', headers: { cookie } });
  const kelasId = (kelas.json().kelas as Array<{ id: number }>)[0]?.id;
  assert.ok(kelasId);
  const username = `guru_tmp_${Date.now()}`;
  const created = await app.inject({
    method: 'POST',
    url: '/api/users',
    headers: { cookie },
    payload: {
      name: 'Guru Sementara',
      username,
      password: 'guru123',
      role: 'guru',
      kelas: kelasId,
    },
  });
  assert.equal(created.statusCode, 201);
  const list = await app.inject({ method: 'GET', url: '/api/users', headers: { cookie } });
  const guru = (list.json().users as Array<{ id: number; username: string }>).find((item) => item.username === username);
  assert.ok(guru);

  const deleted = await app.inject({
    method: 'DELETE',
    url: `/api/users/${guru.id}`,
    headers: { cookie },
  });
  assert.equal(deleted.statusCode, 200);

  const inactive = (await app.inject({ method: 'GET', url: '/api/users', headers: { cookie } }))
    .json().users as Array<{ id: number; username: string; active: number }>;
  const seededInactive = inactive.find((item) => item.username === 'nonaktif');
  if (seededInactive) {
    const activated = await app.inject({
      method: 'PUT',
      url: `/api/users/${seededInactive.id}/aktif`,
      headers: { cookie },
    });
    assert.equal(activated.statusCode, 200);
    await app.mysql.query('UPDATE users SET active = 0 WHERE username = ?', ['nonaktif']);
  }
  const [guruA] = await app.mysql.query("SELECT id FROM users WHERE username = 'guru_a' LIMIT 1");
  await app.mysql.query('UPDATE kelas SET guru_id = ? WHERE name = ?', [(guruA as Array<{ id: number }>)[0].id, 'Kelas A']);
});

test('guru cannot edit a pending RPP', async () => {
  const admin = await login('admin', 'admin123');
  const guru = await login('guru_a', 'guru123');
  const kepala = await login('kepala', 'kepala123');

  const created = await app.inject({
    method: 'POST',
    url: '/api/tema',
    headers: { cookie: admin },
    payload: { name: 'Tema Kunci', semester: 1, sub_tema: [{ name: 'Sub Kunci', minggu_ke: 2 }] },
  });
  const temaId = created.json().tema.id as number;
  await app.inject({ method: 'POST', url: `/api/tema/${temaId}/ajukan`, headers: { cookie: admin } });
  const temaList = await app.inject({ method: 'GET', url: '/api/tema', headers: { cookie: admin } });
  const tema = (temaList.json().temas as Array<{ id: number; sub_temas: Array<{ id: number }> }>).find((item) => item.id === temaId);
  assert.ok(tema);
  await app.inject({ method: 'PUT', url: `/api/validasi/tema/${temaId}/setujui`, headers: { cookie: kepala } });
  await app.inject({ method: 'PUT', url: `/api/validasi/sub-tema/${tema.sub_temas[0].id}/setujui`, headers: { cookie: kepala } });

  const rppList = await app.inject({ method: 'GET', url: '/api/rpp', headers: { cookie: guru } });
  const rpp = (rppList.json().rppms as Array<{ id: number; sub_tema_id: number }>).find((item) => item.sub_tema_id === tema.sub_temas[0].id);
  assert.ok(rpp);
  await app.inject({
    method: 'PUT',
    url: `/api/rpp/${rpp.id}`,
    headers: { cookie: guru },
    payload: { kegiatan_inti: 'Isi inti', action: 'ajukan' },
  });

  const locked = await app.inject({
    method: 'PUT',
    url: `/api/rpp/${rpp.id}`,
    headers: { cookie: guru },
    payload: { kegiatan_inti: 'Ubah setelah diajukan', action: 'draft' },
  });
  assert.equal(locked.statusCode, 422);
});

test('laporan detail includes tema context', async () => {
  const admin = await login('admin', 'admin123');
  const guru = await login('guru_a', 'guru123');
  const kepala = await login('kepala', 'kepala123');
  const created = await app.inject({
    method: 'POST',
    url: '/api/tema',
    headers: { cookie: admin },
    payload: { name: 'Tema Laporan', semester: 1, sub_tema: [{ name: 'Sub Laporan', minggu_ke: 3 }] },
  });
  const temaId = created.json().tema.id as number;
  await app.inject({ method: 'POST', url: `/api/tema/${temaId}/ajukan`, headers: { cookie: admin } });
  const temaList = await app.inject({ method: 'GET', url: '/api/tema', headers: { cookie: admin } });
  const tema = (temaList.json().temas as Array<{ id: number; sub_temas: Array<{ id: number }> }>).find((item) => item.id === temaId);
  assert.ok(tema);
  await app.inject({ method: 'PUT', url: `/api/validasi/tema/${temaId}/setujui`, headers: { cookie: kepala } });
  await app.inject({ method: 'PUT', url: `/api/validasi/sub-tema/${tema.sub_temas[0].id}/setujui`, headers: { cookie: kepala } });
  const rppList = await app.inject({ method: 'GET', url: '/api/rpp', headers: { cookie: guru } });
  const rpp = (rppList.json().rppms as Array<{ id: number; sub_tema_id: number }>).find((item) => item.sub_tema_id === tema.sub_temas[0].id);
  assert.ok(rpp);
  await app.inject({
    method: 'PUT',
    url: `/api/rpp/${rpp.id}`,
    headers: { cookie: guru },
    payload: { kegiatan_inti: 'Isi inti', action: 'ajukan' },
  });
  await app.inject({ method: 'PUT', url: `/api/validasi/rpp/${rpp.id}/setujui`, headers: { cookie: kepala } });
  const list = await app.inject({ method: 'GET', url: '/api/laporan', headers: { cookie: guru } });
  const laporan = (list.json().laporans as Array<{ id: number; rppm_id: number }>).find((item) => item.rppm_id === rpp.id);
  assert.ok(laporan);
  const detail = await app.inject({ method: 'GET', url: `/api/laporan/${laporan.id}`, headers: { cookie: guru } });
  assert.equal(detail.statusCode, 200);
  assert.equal(detail.json().laporan.tema_name, 'Tema Laporan');
  assert.equal(Number(detail.json().laporan.minggu_ke), 3);
});
