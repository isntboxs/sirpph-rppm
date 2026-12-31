import type { FastifyInstance } from 'fastify';
import { getActiveTahunAjaran, requireRole, requireUser } from '../../auth.js';

export async function schoolRoutes(app: FastifyInstance) {
  app.get('/api/data-sekolah', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user) return;
    const [sekolahRows] = await app.mysql.query('SELECT id, name, npsn, no_telp, alamat FROM data_sekolah LIMIT 1');
    const [kepalaRows] = await app.mysql.query("SELECT name FROM users WHERE role = 'kepala' LIMIT 1");
    const ta = await getActiveTahunAjaran(app);
    return {
      sekolah: (sekolahRows as unknown[])[0] ?? null,
      kepala: (kepalaRows as Array<{ name: string }>)[0]?.name ?? null,
      tahun_ajaran: ta,
    };
  });

  app.put('/api/data-sekolah', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin'], reply)) return;
    const body = request.body as { name?: string; npsn?: string; no_telp?: string; alamat?: string };
    if (!body.name || !body.npsn || !body.alamat) {
      return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Nama, NPSN, dan alamat wajib diisi.' } });
    }
    const [rows] = await app.mysql.query('SELECT id FROM data_sekolah LIMIT 1');
    const existing = (rows as Array<{ id: number }>)[0];
    if (existing) {
      await app.mysql.query(
        'UPDATE data_sekolah SET name = ?, npsn = ?, no_telp = ?, alamat = ?, updated_at = NOW() WHERE id = ?',
        [body.name, body.npsn, body.no_telp ?? null, body.alamat, existing.id],
      );
    } else {
      await app.mysql.query(
        'INSERT INTO data_sekolah (name, npsn, no_telp, alamat, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())',
        [body.name, body.npsn, body.no_telp ?? null, body.alamat],
      );
    }
    return { status: true, message: 'Data Sekolah berhasil diperbarui' };
  });

  app.get('/api/tahun-ajaran', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user) return;
    const [rows] = await app.mysql.query('SELECT id, name, active, semester FROM tahun_ajaran ORDER BY active DESC, id DESC');
    return { tahun_ajaran: rows };
  });

  app.post('/api/tahun-ajaran', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin'], reply)) return;
    const body = request.body as { name?: string; semester?: number };
    if (!body.name || ![1, 2].includes(Number(body.semester))) {
      return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Nama dan semester wajib diisi.' } });
    }
    await app.mysql.query(
      'INSERT INTO tahun_ajaran (name, active, semester, created_at, updated_at) VALUES (?, 0, ?, NOW(), NOW())',
      [body.name, Number(body.semester)],
    );
    return reply.code(201).send({ status: true, message: 'Tahun Ajaran berhasil ditambahkan' });
  });

  app.put('/api/tahun-ajaran/:id/aktif', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    await app.mysql.query('UPDATE tahun_ajaran SET active = 0');
    await app.mysql.query('UPDATE tahun_ajaran SET active = 1, updated_at = NOW() WHERE id = ?', [id]);
    return { status: true, message: 'Tahun Ajaran berhasil diaktifkan' };
  });

  app.get('/api/kelas', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user) return;
    const [rows] = await app.mysql.query(
      `SELECT k.id, k.name, k.guru_id, u.name AS guru_name
       FROM kelas k LEFT JOIN users u ON u.id = k.guru_id
       ORDER BY k.id`,
    );
    return { kelas: rows };
  });
}
