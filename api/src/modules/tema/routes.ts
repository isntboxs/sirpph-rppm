import type { FastifyInstance } from 'fastify';
import { getActiveTahunAjaran, requireRole, requireUser } from '../../auth.js';
import { notifyRole } from '../../notify.js';
import { syncDraftsForAllGurus } from '../../sync.js';

export async function temaRoutes(app: FastifyInstance) {
  app.get('/api/tema', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin', 'guru'], reply)) return;
    const ta = await getActiveTahunAjaran(app);
    const [temaRows] = await app.mysql.query(
      'SELECT id, name, semester, status, alasan_edit FROM tema WHERE tahun_ajaran_id = ? ORDER BY semester, id',
      [ta?.id ?? 0],
    );
    const temas = [];
    for (const tema of temaRows as Array<Record<string, unknown>>) {
      const [subs] = await app.mysql.query(
        'SELECT id, tema_id, name, minggu_ke, status, alasan_edit FROM sub_tema WHERE tema_id = ? ORDER BY minggu_ke, id',
        [tema.id],
      );
      temas.push({ ...tema, sub_temas: subs });
    }
    return { temas, tahun_ajaran: ta };
  });

  app.post('/api/tema', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin', 'guru'], reply)) return;
    const body = request.body as { name?: string; semester?: number; sub_tema?: Array<{ name: string; minggu_ke: number }> };
    if (!body.name || ![1, 2].includes(Number(body.semester)) || !body.sub_tema?.length) {
      return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Nama tema, semester, dan minimal 1 subtema wajib diisi.' } });
    }
    const ta = await getActiveTahunAjaran(app);
    if (!ta) {
      return reply.code(422).send({ error: { code: 'NO_TA', message: 'Tahun Ajaran aktif belum diatur' } });
    }
    const [result] = await app.mysql.query(
      'INSERT INTO tema (tahun_ajaran_id, name, semester, status, edited_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NOW(), NOW())',
      [ta.id, body.name, Number(body.semester), 'draft', user.id],
    );
    const temaId = (result as { insertId: number }).insertId;
    for (const sub of body.sub_tema) {
      if (!sub.name?.trim()) continue;
      await app.mysql.query(
        'INSERT INTO sub_tema (tema_id, name, minggu_ke, status, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())',
        [temaId, sub.name.trim(), Number(sub.minggu_ke), 'draft'],
      );
    }
    await syncDraftsForAllGurus(app, ta.id);
    return reply.code(201).send({ status: true, tema: { id: temaId } });
  });

  app.put('/api/tema/:id', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin', 'guru'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const body = request.body as { name?: string };
    if (!body.name) {
      return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Nama tema wajib diisi.' } });
    }
    await app.mysql.query(
      'UPDATE tema SET name = ?, edited_by = ?, status = ?, updated_at = NOW() WHERE id = ?',
      [body.name, user.id, 'draft', id],
    );
    return { status: true, message: 'Tema berhasil diedit dan disimpan sebagai draft.' };
  });

  app.delete('/api/tema/:id', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin', 'guru'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const [subs] = await app.mysql.query('SELECT id FROM sub_tema WHERE tema_id = ?', [id]);
    for (const sub of subs as Array<{ id: number }>) {
      const [rpps] = await app.mysql.query('SELECT id FROM rppm WHERE sub_tema_id = ?', [sub.id]);
      for (const rpp of rpps as Array<{ id: number }>) {
        await app.mysql.query('DELETE FROM laporan_rpp WHERE rppm_id = ?', [rpp.id]);
        await app.mysql.query('DELETE FROM rppm WHERE id = ?', [rpp.id]);
      }
    }
    await app.mysql.query('DELETE FROM tema WHERE id = ?', [id]);
    return { status: true, message: 'Tema berhasil dihapus.' };
  });

  app.post('/api/tema/:id/ajukan', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin', 'guru'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const [rows] = await app.mysql.query('SELECT id, name, status FROM tema WHERE id = ?', [id]);
    const tema = (rows as Array<{ id: number; name: string; status: string }>)[0];
    if (!tema) return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Tema tidak ditemukan.' } });
    if (tema.status !== 'disetujui') {
      await app.mysql.query('UPDATE tema SET status = ?, edited_by = ?, updated_at = NOW() WHERE id = ?', ['pending', user.id, id]);
    }
    await app.mysql.query(
      "UPDATE sub_tema SET status = 'pending', edited_by = ?, updated_at = NOW() WHERE tema_id = ? AND status IN ('draft','dikembalikan')",
      [user.id, id],
    );
    await notifyRole(app, 'kepala', 'Validasi Tema Baru', `Tema "${tema.name}" diajukan untuk divalidasi.`, '/validasi-tema');
    return { status: true, message: 'Tema berhasil diajukan.' };
  });

  app.post('/api/tema/:id/sub-tema', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin', 'guru'], reply)) return;
    const temaId = Number((request.params as { id: string }).id);
    const body = request.body as { name?: string; minggu_ke?: number };
    if (!body.name || !body.minggu_ke || body.minggu_ke < 1 || body.minggu_ke > 17) {
      return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Nama subtema dan minggu 1-17 wajib diisi.' } });
    }
    await app.mysql.query(
      'INSERT INTO sub_tema (tema_id, name, minggu_ke, status, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())',
      [temaId, body.name, body.minggu_ke, 'draft'],
    );
    const ta = await getActiveTahunAjaran(app);
    if (ta) await syncDraftsForAllGurus(app, ta.id);
    return reply.code(201).send({ status: true, message: 'Sub tema berhasil ditambahkan.' });
  });

  app.put('/api/sub-tema/:id', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin', 'guru'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const body = request.body as { name?: string; minggu_ke?: number };
    await app.mysql.query(
      'UPDATE sub_tema SET name = ?, minggu_ke = ?, edited_by = ?, status = ?, updated_at = NOW() WHERE id = ?',
      [body.name, body.minggu_ke, user.id, 'draft', id],
    );
    await app.mysql.query('UPDATE rppm SET minggu_ke = ? WHERE sub_tema_id = ?', [body.minggu_ke, id]);
    return { status: true, message: 'Sub tema berhasil diedit dan disimpan sebagai draft.' };
  });

  app.delete('/api/sub-tema/:id', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin', 'guru'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const [rpps] = await app.mysql.query('SELECT id FROM rppm WHERE sub_tema_id = ?', [id]);
    for (const rpp of rpps as Array<{ id: number }>) {
      await app.mysql.query('DELETE FROM laporan_rpp WHERE rppm_id = ?', [rpp.id]);
      await app.mysql.query('DELETE FROM rppm WHERE id = ?', [rpp.id]);
    }
    await app.mysql.query('DELETE FROM sub_tema WHERE id = ?', [id]);
    return { status: true, message: 'Sub tema berhasil dihapus.' };
  });
}
