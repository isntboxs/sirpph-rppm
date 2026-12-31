import { createWriteStream } from 'node:fs';
import { mkdir, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { getActiveTahunAjaran, requireRole, requireUser } from '../../auth.js';
import { notifyRole } from '../../notify.js';

const uploadRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../uploads');

export async function laporanRoutes(app: FastifyInstance) {
  app.get('/api/laporan', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['guru'], reply)) return;
    const ta = await getActiveTahunAjaran(app);
    const query = request.query as { search?: string; status?: string };
    const params: unknown[] = [user.id, ta?.id ?? 0];
    let sql = `SELECT l.*, r.minggu_ke, r.sub_tema_id, t.name AS tema_name, st.name AS sub_tema_name
       FROM laporan_rpp l
       JOIN rppm r ON r.id = l.rppm_id
       JOIN sub_tema st ON st.id = r.sub_tema_id
       JOIN tema t ON t.id = st.tema_id
       WHERE l.guru_id = ? AND r.tahun_ajaran_id = ? AND r.status = 'disetujui'`;
    if (query.status) {
      sql += ' AND l.status = ?';
      params.push(query.status);
    }
    if (query.search) {
      sql += ' AND (t.name LIKE ? OR st.name LIKE ?)';
      params.push(`%${query.search}%`, `%${query.search}%`);
    }
    sql += ' ORDER BY l.id DESC';
    const [rows] = await app.mysql.query(sql, params);
    const [statRows] = await app.mysql.query(
      `SELECT
         COUNT(*) AS total,
         SUM(l.status = 'disetujui') AS disetujui,
         SUM(l.status = 'pending') AS menunggu
       FROM laporan_rpp l
       JOIN rppm r ON r.id = l.rppm_id
       WHERE l.guru_id = ? AND r.tahun_ajaran_id = ? AND r.status = 'disetujui'`,
      [user.id, ta?.id ?? 0],
    );
    const statsRow = (statRows as Array<{ total: number; disetujui: number; menunggu: number }>)[0];
    return {
      laporans: rows,
      stats: {
        total: Number(statsRow?.total ?? 0),
        disetujui: Number(statsRow?.disetujui ?? 0),
        menunggu: Number(statsRow?.menunggu ?? 0),
      },
    };
  });

  app.get('/api/laporan/:id', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user) return;
    const id = Number((request.params as { id: string }).id);
    const [rows] = await app.mysql.query(
      `SELECT l.*, r.minggu_ke, r.status AS rpp_status, t.name AS tema_name, st.name AS sub_tema_name, u.name AS guru_name
       FROM laporan_rpp l
       JOIN rppm r ON r.id = l.rppm_id
       JOIN sub_tema st ON st.id = r.sub_tema_id
       JOIN tema t ON t.id = st.tema_id
       JOIN users u ON u.id = l.guru_id
       WHERE l.id = ?`,
      [id],
    );
    const laporan = (rows as Array<Record<string, unknown>>)[0];
    if (!laporan) return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Laporan tidak ditemukan.' } });
    if (user.role === 'guru' && Number(laporan.guru_id) !== user.id) {
      return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Anda tidak berhak mengakses data ini.' } });
    }
    const [fotos] = await app.mysql.query('SELECT id, jenis, path FROM laporan_rpp_foto WHERE laporan_rpp_id = ?', [id]);
    return { laporan, fotos };
  });

  app.post('/api/laporan/:id', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['guru'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const [rows] = await app.mysql.query(
      `SELECT l.*, r.status AS rpp_status, r.minggu_ke FROM laporan_rpp l JOIN rppm r ON r.id = l.rppm_id WHERE l.id = ?`,
      [id],
    );
    const laporan = (rows as Array<Record<string, unknown>>)[0];
    if (!laporan) return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Laporan tidak ditemukan.' } });
    if (Number(laporan.guru_id) !== user.id) {
      return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Anda tidak berhak mengakses data ini.' } });
    }
    if (laporan.status === 'disetujui') {
      return reply.code(422).send({ error: { code: 'LOCKED', message: 'Laporan yang sudah disetujui tidak bisa diedit.' } });
    }
    if (laporan.rpp_status !== 'disetujui') {
      return reply.code(422).send({ error: { code: 'RPP_PENDING', message: 'RPP induk belum disetujui.' } });
    }
    const body = request.body as { tanggal?: string; keterangan_singkat?: string; action?: string };
    if (!body.tanggal || !body.keterangan_singkat) {
      return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Tanggal dan keterangan wajib diisi.' } });
    }
    const status = body.action === 'send' ? 'pending' : laporan.status;
    await app.mysql.query(
      'UPDATE laporan_rpp SET tanggal = ?, keterangan_singkat = ?, status = ?, updated_at = NOW() WHERE id = ?',
      [body.tanggal, body.keterangan_singkat, status, id],
    );
    if (body.action === 'send') {
      await notifyRole(app, 'kepala', 'Laporan RPP Baru', `Guru ${user.name} mengirim laporan minggu ${laporan.minggu_ke}.`, '/validasi-laporan');
      await notifyRole(app, 'admin', 'Laporan RPP Baru', `Guru ${user.name} mengirim laporan minggu ${laporan.minggu_ke}.`, '/validasi-laporan');
    }
    return { status: true, message: 'Laporan berhasil diperbarui!' };
  });

  app.post('/api/laporan/:id/foto', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['guru'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const [rows] = await app.mysql.query('SELECT * FROM laporan_rpp WHERE id = ?', [id]);
    const laporan = (rows as Array<{ guru_id: number; status: string }>)[0];
    if (!laporan || Number(laporan.guru_id) !== user.id) {
      return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Anda tidak berhak mengakses data ini.' } });
    }
    await mkdir(resolve(uploadRoot, 'laporan_rpp_fotos'), { recursive: true });
    const allowed = new Set(['image/jpeg', 'image/png', 'image/jpg', 'image/gif']);
    let jenis = 'bersama';
    const saved: Array<{ path: string; jenis: string }> = [];
    for await (const part of request.parts()) {
      if (part.type === 'file') {
        if (!allowed.has(part.mimetype)) {
          part.file.resume();
          return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Foto harus berformat JPEG, PNG, atau GIF.' } });
        }
        const fieldJenis = part.fieldname.includes('karya') ? 'karya' : part.fieldname.includes('bersama') ? 'bersama' : '';
        const filename = `${Date.now()}-${saved.length}-${part.filename}`;
        const relative = `laporan_rpp_fotos/${filename}`;
        await pipeline(part.file, createWriteStream(resolve(uploadRoot, relative)));
        if (part.file.truncated) {
          await unlink(resolve(uploadRoot, relative)).catch(() => undefined);
          return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Ukuran foto maksimal 5 MB.' } });
        }
        saved.push({ path: relative, jenis: fieldJenis });
      } else if (part.fieldname === 'jenis') {
        jenis = String(part.value ?? 'bersama');
      }
    }
    if (saved.length === 0) {
      return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'File foto wajib diunggah.' } });
    }
    const paths: string[] = [];
    for (const item of saved) {
      const itemJenis = item.jenis || jenis;
      await app.mysql.query(
        'INSERT INTO laporan_rpp_foto (laporan_rpp_id, jenis, path, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())',
        [id, itemJenis, item.path],
      );
      paths.push(item.path);
    }
    return reply.code(201).send({ status: true, path: paths[0], paths });
  });

  app.delete('/api/laporan/foto/:id', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['guru'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const [rows] = await app.mysql.query(
      `SELECT f.id, f.path, l.guru_id FROM laporan_rpp_foto f JOIN laporan_rpp l ON l.id = f.laporan_rpp_id WHERE f.id = ?`,
      [id],
    );
    const foto = (rows as Array<{ id: number; path: string; guru_id: number }>)[0];
    if (!foto || Number(foto.guru_id) !== user.id) {
      return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Anda tidak berhak mengakses data ini.' } });
    }
    await unlink(resolve(uploadRoot, foto.path)).catch(() => undefined);
    await app.mysql.query('DELETE FROM laporan_rpp_foto WHERE id = ?', [id]);
    return { status: true };
  });
}
