import type { FastifyInstance } from 'fastify';
import { getActiveTahunAjaran, requireRole, requireUser } from '../../auth.js';
import { notifyUser } from '../../notify.js';
import { syncDraftsForAllGurus } from '../../sync.js';

export async function validasiRoutes(app: FastifyInstance) {
  app.get('/api/validasi/tema', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['kepala'], reply)) return;
    const ta = await getActiveTahunAjaran(app);
    const [temas] = await app.mysql.query(
      `SELECT id, name, semester, status, alasan_edit FROM tema
       WHERE tahun_ajaran_id = ? AND (status IN ('pending','dikembalikan','disetujui')
         OR id IN (SELECT tema_id FROM sub_tema WHERE status IN ('pending','dikembalikan','disetujui')))
       ORDER BY id DESC`,
      [ta?.id ?? 0],
    );
    const result: Array<Record<string, unknown> & { status: string; sub_temas: Array<{ status: string }> }> = [];
    for (const tema of temas as Array<Record<string, unknown> & { status: string }>) {
      const [subs] = await app.mysql.query('SELECT id, name, minggu_ke, status, alasan_edit FROM sub_tema WHERE tema_id = ?', [tema.id]);
      result.push({ ...tema, sub_temas: subs as Array<{ status: string }> });
    }
    const pending = result.filter((tema) =>
      ['pending', 'dikembalikan'].includes(tema.status)
      || tema.sub_temas.some((sub) => ['pending', 'dikembalikan'].includes(sub.status)),
    );
    const history = result.filter((tema) =>
      tema.status === 'disetujui' || tema.sub_temas.some((sub) => sub.status === 'disetujui'),
    );
    return { temas: result, pending, history };
  });

  app.put('/api/validasi/tema/:id/setujui', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['kepala'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const [temaRows] = await app.mysql.query('SELECT name, edited_by FROM tema WHERE id = ?', [id]);
    const tema = (temaRows as Array<{ name: string; edited_by: number | null }>)[0];
    await app.mysql.query("UPDATE tema SET status = 'disetujui', updated_at = NOW() WHERE id = ?", [id]);
    const ta = await getActiveTahunAjaran(app);
    if (ta) await syncDraftsForAllGurus(app, ta.id);
    if (tema?.edited_by) {
      await notifyUser(app, Number(tema.edited_by), 'Tema Disetujui', `Tema "${tema.name}" telah disetujui oleh Kepala Sekolah.`, '/tema');
    }
    return { status: true, message: 'Tema berhasil disetujui.' };
  });

  app.put('/api/validasi/tema/:id/kembalikan', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['kepala'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const catatan = (request.body as { catatan?: string }).catatan;
    if (!catatan) return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Catatan wajib diisi.' } });
    const [temaRows] = await app.mysql.query('SELECT name, edited_by FROM tema WHERE id = ?', [id]);
    const tema = (temaRows as Array<{ name: string; edited_by: number | null }>)[0];
    await app.mysql.query("UPDATE tema SET status = 'dikembalikan', alasan_edit = ?, updated_at = NOW() WHERE id = ?", [catatan, id]);
    if (tema?.edited_by) {
      await notifyUser(app, Number(tema.edited_by), 'Tema Dikembalikan', `Tema "${tema.name}" dikembalikan. Catatan: ${catatan}`, '/tema');
    }
    return { status: true, message: 'Tema berhasil dikembalikan.' };
  });

  app.put('/api/validasi/sub-tema/:id/setujui', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['kepala'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const [rows] = await app.mysql.query(
      'SELECT st.id, st.name, st.edited_by, t.status AS tema_status, t.tahun_ajaran_id FROM sub_tema st JOIN tema t ON t.id = st.tema_id WHERE st.id = ?',
      [id],
    );
    const sub = (rows as Array<{ name: string; edited_by: number | null; tema_status: string; tahun_ajaran_id: number }>)[0];
    if (!sub || sub.tema_status !== 'disetujui') {
      return reply.code(422).send({ error: { code: 'PARENT', message: 'Tema induk belum disetujui.' } });
    }
    await app.mysql.query("UPDATE sub_tema SET status = 'disetujui', updated_at = NOW() WHERE id = ?", [id]);
    await syncDraftsForAllGurus(app, Number(sub.tahun_ajaran_id));
    if (sub.edited_by) {
      await notifyUser(app, Number(sub.edited_by), 'Sub Tema Disetujui', `Sub Tema "${sub.name}" telah disetujui oleh Kepala Sekolah.`, '/tema');
    }
    return { status: true, message: 'Sub Tema berhasil disetujui.' };
  });

  app.put('/api/validasi/sub-tema/:id/kembalikan', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['kepala'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const catatan = (request.body as { catatan?: string }).catatan;
    if (!catatan) return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Catatan wajib diisi.' } });
    const [subRows] = await app.mysql.query('SELECT name, edited_by FROM sub_tema WHERE id = ?', [id]);
    const sub = (subRows as Array<{ name: string; edited_by: number | null }>)[0];
    await app.mysql.query("UPDATE sub_tema SET status = 'dikembalikan', alasan_edit = ?, updated_at = NOW() WHERE id = ?", [catatan, id]);
    if (sub?.edited_by) {
      await notifyUser(app, Number(sub.edited_by), 'Sub Tema Dikembalikan', `Sub Tema "${sub.name}" dikembalikan. Catatan: ${catatan}`, '/tema');
    }
    return { status: true, message: 'Sub Tema berhasil dikembalikan.' };
  });

  app.get('/api/validasi/rpp', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['kepala'], reply)) return;
    const ta = await getActiveTahunAjaran(app);
    const [rows] = await app.mysql.query(
      `SELECT r.*, u.name AS guru_name, t.name AS tema_name, st.name AS sub_tema_name
       FROM rppm r JOIN users u ON u.id = r.guru_id
       JOIN sub_tema st ON st.id = r.sub_tema_id JOIN tema t ON t.id = st.tema_id
       WHERE r.tahun_ajaran_id = ? AND r.status IN ('pending','dikembalikan','disetujui')
       ORDER BY r.id DESC`,
      [ta?.id ?? 0],
    );
    return { rppms: rows };
  });

  app.put('/api/validasi/rpp/:id/setujui', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['kepala'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const [rows] = await app.mysql.query('SELECT status, guru_id, minggu_ke FROM rppm WHERE id = ?', [id]);
    const rpp = (rows as Array<{ status: string; guru_id: number; minggu_ke: number }>)[0];
    if (!rpp || rpp.status !== 'pending') {
      return reply.code(422).send({ error: { code: 'INVALID_STATUS', message: 'Hanya RPP berstatus pending yang dapat diproses.' } });
    }
    await app.mysql.query("UPDATE rppm SET status = 'disetujui', updated_at = NOW() WHERE id = ?", [id]);
    await notifyUser(app, Number(rpp.guru_id), 'RPP Disetujui', `RPP minggu ke-${rpp.minggu_ke} telah disetujui.`, `/rpp/${id}`);
    return { status: true, message: 'RPP berhasil disetujui.' };
  });

  app.put('/api/validasi/rpp/:id/kembalikan', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['kepala'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const catatan = (request.body as { catatan?: string }).catatan;
    const [rows] = await app.mysql.query('SELECT status, guru_id, minggu_ke FROM rppm WHERE id = ?', [id]);
    const rpp = (rows as Array<{ status: string; guru_id: number; minggu_ke: number }>)[0];
    if (!rpp || rpp.status !== 'pending') {
      return reply.code(422).send({ error: { code: 'INVALID_STATUS', message: 'Hanya RPP berstatus pending yang dapat diproses.' } });
    }
    if (!catatan) return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Catatan wajib diisi.' } });
    await app.mysql.query("UPDATE rppm SET status = 'dikembalikan', catatan_kepala = ?, updated_at = NOW() WHERE id = ?", [catatan, id]);
    await notifyUser(app, Number(rpp.guru_id), 'RPP Dikembalikan', `RPP minggu ke-${rpp.minggu_ke} dikembalikan.`, `/rpp/${id}`);
    return { status: true, message: 'RPP berhasil dikembalikan ke guru.' };
  });

  app.get('/api/validasi/laporan', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['kepala'], reply)) return;
    const ta = await getActiveTahunAjaran(app);
    const [rows] = await app.mysql.query(
      `SELECT l.*, u.name AS guru_name, r.minggu_ke
       FROM laporan_rpp l JOIN users u ON u.id = l.guru_id JOIN rppm r ON r.id = l.rppm_id
       WHERE r.tahun_ajaran_id = ? AND l.status IN ('pending','dikembalikan','disetujui')
       ORDER BY l.id DESC`,
      [ta?.id ?? 0],
    );
    const [statRows] = await app.mysql.query(
      `SELECT
         SUM(l.status = 'pending') AS pending,
         SUM(l.status = 'disetujui') AS disetujui
       FROM laporan_rpp l JOIN rppm r ON r.id = l.rppm_id
       WHERE r.tahun_ajaran_id = ?`,
      [ta?.id ?? 0],
    );
    const stats = (statRows as Array<{ pending: number; disetujui: number }>)[0];
    return {
      laporans: rows,
      stats: {
        pending: Number(stats?.pending ?? 0),
        disetujui: Number(stats?.disetujui ?? 0),
      },
    };
  });

  app.put('/api/validasi/laporan/:id/setujui', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['kepala'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const [rows] = await app.mysql.query('SELECT status, guru_id FROM laporan_rpp WHERE id = ?', [id]);
    const laporan = (rows as Array<{ status: string; guru_id: number }>)[0];
    if (!laporan || laporan.status === 'dikembalikan') {
      return reply.code(422).send({ error: { code: 'INVALID_STATUS', message: 'Laporan sudah dikembalikan untuk revisi.' } });
    }
    await app.mysql.query("UPDATE laporan_rpp SET status = 'disetujui', updated_at = NOW() WHERE id = ?", [id]);
    await notifyUser(app, Number(laporan.guru_id), 'Laporan RPP Disetujui', 'Laporan RPP telah disetujui.', `/laporan/${id}`);
    return { status: true, message: 'Laporan berhasil disetujui.' };
  });

  app.put('/api/validasi/laporan/:id/kembalikan', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['kepala'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const catatan = (request.body as { catatan?: string }).catatan;
    if (!catatan) return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Catatan wajib diisi.' } });
    const [rows] = await app.mysql.query(
      `SELECT l.guru_id, r.minggu_ke FROM laporan_rpp l JOIN rppm r ON r.id = l.rppm_id WHERE l.id = ?`,
      [id],
    );
    const laporan = (rows as Array<{ guru_id: number; minggu_ke: number }>)[0];
    if (!laporan) return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Laporan tidak ditemukan.' } });
    await app.mysql.query("UPDATE laporan_rpp SET status = 'dikembalikan', catatan_kepala = ?, updated_at = NOW() WHERE id = ?", [catatan, id]);
    await notifyUser(
      app,
      Number(laporan.guru_id),
      'Laporan RPP Dikembalikan',
      `Laporan RPP minggu ke-${laporan.minggu_ke} dikembalikan. Catatan: ${catatan}`,
      `/laporan/${id}`,
    );
    return { status: true, message: 'Laporan berhasil dikembalikan.' };
  });
}
