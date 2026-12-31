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

test('guru cannot list users', async () => {
  const cookie = await login('guru_a', 'guru123');
  const response = await app.inject({
    method: 'GET',
    url: '/api/users',
    headers: { cookie },
  });
  assert.equal(response.statusCode, 403);
});

test('admin can read school setup', async () => {
  const cookie = await login('admin', 'admin123');
  const sekolah = await app.inject({ method: 'GET', url: '/api/data-sekolah', headers: { cookie } });
  const tahun = await app.inject({ method: 'GET', url: '/api/tahun-ajaran', headers: { cookie } });
  const kelas = await app.inject({ method: 'GET', url: '/api/kelas', headers: { cookie } });
  assert.equal(sekolah.statusCode, 200);
  assert.equal(tahun.statusCode, 200);
  assert.equal(kelas.statusCode, 200);
});

test('full tema to pdf flow works for guru and kepala', async () => {
  const admin = await login('admin', 'admin123');
  const guru = await login('guru_a', 'guru123');
  const kepala = await login('kepala', 'kepala123');

  const created = await app.inject({
    method: 'POST',
    url: '/api/tema',
    headers: { cookie: admin },
    payload: {
      name: 'Tema Uji Alur',
      semester: 1,
      sub_tema: [{ name: 'Subtema Uji', minggu_ke: 1 }],
    },
  });
  assert.equal(created.statusCode, 201);
  const temaId = created.json().tema.id as number;

  const ajuan = await app.inject({
    method: 'POST',
    url: `/api/tema/${temaId}/ajukan`,
    headers: { cookie: admin },
  });
  assert.equal(ajuan.statusCode, 200);

  const temaList = await app.inject({ method: 'GET', url: '/api/tema', headers: { cookie: admin } });
  const tema = (temaList.json().temas as Array<{ id: number; sub_temas: Array<{ id: number }> }>).find((item) => item.id === temaId);
  assert.ok(tema);
  const subTemaId = tema.sub_temas[0].id;

  assert.equal((await app.inject({
    method: 'PUT',
    url: `/api/validasi/tema/${temaId}/setujui`,
    headers: { cookie: kepala },
  })).statusCode, 200);

  assert.equal((await app.inject({
    method: 'PUT',
    url: `/api/validasi/sub-tema/${subTemaId}/setujui`,
    headers: { cookie: kepala },
  })).statusCode, 200);

  const rppList = await app.inject({ method: 'GET', url: '/api/rpp', headers: { cookie: guru } });
  assert.equal(rppList.statusCode, 200);
  const rpp = (rppList.json().rppms as Array<{ id: number; sub_tema_id: number }>).find((item) => item.sub_tema_id === subTemaId);
  assert.ok(rpp);

  const saved = await app.inject({
    method: 'PUT',
    url: `/api/rpp/${rpp.id}`,
    headers: { cookie: guru },
    payload: {
      tanggal_dibuat: '2026-07-07',
      tujuan: 'Anak mengenal ciptaan Allah',
      kegiatan_inti: 'Bercerita dan praktik sederhana',
      action: 'ajukan',
    },
  });
  assert.equal(saved.statusCode, 200);

  const returned = await app.inject({
    method: 'PUT',
    url: `/api/validasi/rpp/${rpp.id}/kembalikan`,
    headers: { cookie: kepala },
    payload: { catatan: 'Lengkapi kegiatan pembuka' },
  });
  assert.equal(returned.statusCode, 200);

  const afterReturn = await app.inject({
    method: 'GET',
    url: `/api/rpp/${rpp.id}`,
    headers: { cookie: guru },
  });
  assert.equal(afterReturn.json().rpp.status, 'dikembalikan');
  assert.equal(afterReturn.json().rpp.catatan_kepala, 'Lengkapi kegiatan pembuka');

  const kepalaDetail = await app.inject({
    method: 'GET',
    url: `/api/rpp/${rpp.id}`,
    headers: { cookie: kepala },
  });
  assert.equal(kepalaDetail.statusCode, 200);

  const resubmit = await app.inject({
    method: 'PUT',
    url: `/api/rpp/${rpp.id}`,
    headers: { cookie: guru },
    payload: {
      tanggal_dibuat: '2026-07-07',
      tujuan: 'Anak mengenal ciptaan Allah',
      kegiatan_pembuka: 'Salam dan doa',
      kegiatan_inti: 'Bercerita dan praktik sederhana',
      action: 'ajukan',
    },
  });
  assert.equal(resubmit.statusCode, 200);

  assert.equal((await app.inject({
    method: 'PUT',
    url: `/api/validasi/rpp/${rpp.id}/setujui`,
    headers: { cookie: kepala },
  })).statusCode, 200);

  const laporanList = await app.inject({ method: 'GET', url: '/api/laporan', headers: { cookie: guru } });
  const laporan = (laporanList.json().laporans as Array<{ id: number; rppm_id: number }>).find((item) => item.rppm_id === rpp.id);
  assert.ok(laporan);

  const kirim = await app.inject({
    method: 'POST',
    url: `/api/laporan/${laporan.id}`,
    headers: { cookie: guru },
    payload: {
      tanggal: '2026-07-08',
      keterangan_singkat: 'Kegiatan berjalan baik',
      action: 'send',
    },
  });
  assert.equal(kirim.statusCode, 200);

  assert.equal((await app.inject({
    method: 'PUT',
    url: `/api/validasi/laporan/${laporan.id}/setujui`,
    headers: { cookie: kepala },
  })).statusCode, 200);

  const pdf = await app.inject({
    method: 'GET',
    url: `/api/rpp/${rpp.id}/pdf`,
    headers: { cookie: guru },
  });
  assert.equal(pdf.statusCode, 200);
  assert.match(String(pdf.headers['content-type']), /pdf/);
});
