import { createWriteStream, existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import type { FastifyInstance } from 'fastify';
import { getActiveTahunAjaran, requireRole, requireUser } from '../../auth.js';
import { notifyRole } from '../../notify.js';
import { syncDraftsForAllGurus, syncDraftsForGuru } from '../../sync.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

async function loadRpp(app: FastifyInstance, id: number) {
  const [rows] = await app.mysql.query(
    `SELECT r.*, u.name AS guru_name, k.name AS kelas_name, t.name AS tema_name, st.name AS sub_tema_name, ta.name AS tahun_ajaran_name, ta.semester
     FROM rppm r
     JOIN users u ON u.id = r.guru_id
     LEFT JOIN kelas k ON k.guru_id = u.id
     JOIN sub_tema st ON st.id = r.sub_tema_id
     JOIN tema t ON t.id = st.tema_id
     JOIN tahun_ajaran ta ON ta.id = r.tahun_ajaran_id
     WHERE r.id = ?`,
    [id],
  );
  return (rows as Array<Record<string, unknown>>)[0] ?? null;
}

export async function rppRoutes(app: FastifyInstance) {
  app.get('/api/rpp', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin', 'guru'], reply)) return;
    const ta = await getActiveTahunAjaran(app);
    if (ta && user.role === 'guru') {
      await syncDraftsForGuru(app, user.id, ta.id);
    }
    if (ta && user.role === 'admin') {
      await syncDraftsForAllGurus(app, ta.id);
    }
    const params: unknown[] = [ta?.id ?? 0];
    let sql = `SELECT r.*, u.name AS guru_name, k.name AS kelas_name, t.name AS tema_name, st.name AS sub_tema_name
               FROM rppm r
               JOIN users u ON u.id = r.guru_id
               LEFT JOIN kelas k ON k.guru_id = u.id
               JOIN sub_tema st ON st.id = r.sub_tema_id
               JOIN tema t ON t.id = st.tema_id
               WHERE r.tahun_ajaran_id = ?`;
    if (user.role === 'guru') {
      sql += ' AND r.guru_id = ?';
      params.push(user.id);
    }
    sql += ' ORDER BY r.minggu_ke, r.id';
    const [rows] = await app.mysql.query(sql, params);
    const rppms = rows as Array<{ status: string }>;
    if (user.role === 'guru') {
      return {
        rppms,
        tahun_ajaran: ta,
        rppm_terisi: rppms.filter((item) => item.status === 'disetujui').length,
      };
    }
    const [guruRows] = await app.mysql.query(
      `SELECT u.id, u.name, k.name AS kelas_name
       FROM users u LEFT JOIN kelas k ON k.guru_id = u.id
       WHERE u.role = 'guru' AND u.active = 1
       ORDER BY u.name`,
    );
    return { rppms, tahun_ajaran: ta, gurus: guruRows };
  });

  app.get('/api/rpp/:id', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user) return;
    const id = Number((request.params as { id: string }).id);
    const rpp = await loadRpp(app, id);
    if (!rpp) return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'RPP tidak ditemukan.' } });
    if (user.role === 'guru' && Number(rpp.guru_id) !== user.id) {
      return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Anda tidak berhak mengakses data ini.' } });
    }
    return { rpp };
  });

  app.put('/api/rpp/:id', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin', 'guru'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const rpp = await loadRpp(app, id);
    if (!rpp) return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'RPP tidak ditemukan.' } });
    if (user.role === 'guru' && Number(rpp.guru_id) !== user.id) {
      return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Anda tidak berhak mengakses data ini.' } });
    }
    if (user.role === 'guru' && !['draft', 'dikembalikan'].includes(String(rpp.status))) {
      return reply.code(422).send({ error: { code: 'LOCKED', message: 'RPP yang sudah diajukan atau disetujui tidak bisa diubah.' } });
    }
    const body = request.body as Record<string, string | undefined>;
    if (body.action === 'ajukan' && !body.kegiatan_inti && !rpp.kegiatan_inti) {
      return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Kegiatan Inti belum diisi.' } });
    }
    await app.mysql.query(
      `UPDATE rppm SET tanggal_dibuat = ?, tujuan = ?, capaian = ?, kegiatan_pembuka = ?, kegiatan_inti = ?,
       recalling = ?, kegiatan_penutup = ?, rencana_penilaian = ?, updated_at = NOW() WHERE id = ?`,
      [
        body.tanggal_dibuat ?? rpp.tanggal_dibuat,
        body.tujuan ?? rpp.tujuan,
        body.capaian ?? rpp.capaian,
        body.kegiatan_pembuka ?? rpp.kegiatan_pembuka,
        body.kegiatan_inti ?? rpp.kegiatan_inti,
        body.recalling ?? rpp.recalling,
        body.kegiatan_penutup ?? rpp.kegiatan_penutup,
        body.rencana_penilaian ?? rpp.rencana_penilaian,
        id,
      ],
    );
    if (body.action === 'ajukan') {
      await app.mysql.query("UPDATE rppm SET status = 'pending', catatan_kepala = NULL WHERE id = ?", [id]);
      await notifyRole(app, 'kepala', 'RPP Diajukan', `RPP minggu ke-${rpp.minggu_ke} diajukan untuk divalidasi.`, '/validasi-rpp');
    }
    return { status: true, message: 'RPP berhasil diperbarui!' };
  });

  app.delete('/api/rpp/:id', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin', 'guru'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const rpp = await loadRpp(app, id);
    if (!rpp) return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'RPP tidak ditemukan.' } });
    if (user.role === 'guru' && Number(rpp.guru_id) !== user.id) {
      return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Anda tidak berhak mengakses data ini.' } });
    }
    if (rpp.status === 'disetujui') {
      return reply.code(422).send({ error: { code: 'LOCKED', message: 'RPP yang sudah disetujui tidak bisa dihapus.' } });
    }
    await app.mysql.query('DELETE FROM laporan_rpp WHERE rppm_id = ?', [id]);
    await app.mysql.query('DELETE FROM rppm WHERE id = ?', [id]);
    return { status: true, message: 'RPP berhasil dihapus.' };
  });

  app.get('/api/rpp/:id/pdf', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user) return;
    const id = Number((request.params as { id: string }).id);
    const rpp = await loadRpp(app, id);
    if (!rpp) return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'RPP tidak ditemukan.' } });
    if (user.role === 'guru' && Number(rpp.guru_id) !== user.id) {
      return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Anda tidak berhak mengakses data ini.' } });
    }
    if (rpp.status !== 'disetujui') {
      return reply.code(403).send({ error: { code: 'NOT_APPROVED', message: 'RPP belum disetujui.' } });
    }

    const [sekolahRows] = await app.mysql.query('SELECT name, alamat FROM data_sekolah LIMIT 1');
    const [kepalaRows] = await app.mysql.query("SELECT name FROM users WHERE role = 'kepala' AND active = 1 LIMIT 1");
    const sekolah = (sekolahRows as Array<{ name: string; alamat: string }>)[0];
    const kepalaName = (kepalaRows as Array<{ name: string }>)[0]?.name ?? 'Badrudin, S.Pd.I,MM';
    const logoPath = resolve(root, '..', 'public', 'logo_final.jpg');
    const bulan = rpp.tanggal_dibuat
      ? new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(new Date(String(rpp.tanggal_dibuat)))
      : '-';
    const tanggalCetak = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    const semesterLabel = Number(rpp.semester) === 1 ? 'Ganjil' : Number(rpp.semester) === 2 ? 'Genap' : String(rpp.semester ?? '-');

    await mkdir(resolve(root, 'tmp'), { recursive: true });
    const file = resolve(root, 'tmp', `rpp-${id}.pdf`);
    await new Promise<void>((resolvePromise, reject) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const stream = createWriteStream(file);
      doc.pipe(stream);
      if (existsSync(logoPath)) {
        doc.image(logoPath, 40, 36, { width: 72, height: 72 });
      }
      doc.font('Times-Bold').fontSize(11).text('LEMBAGA PENDIDIKAN ISLAM ANAK USIA DINI AL-QUR\'AN', 120, 42, { width: 430, align: 'center' });
      doc.fontSize(16).text(String(sekolah?.name ?? 'PAUDQU AL - AULIA').toUpperCase(), 120, 58, { width: 430, align: 'center' });
      doc.font('Times-Roman').fontSize(9).text(String(sekolah?.alamat ?? 'Jl. Mh.Thamrin Kp.Warung Mangga Rt. 003/002 Kel. Panunggangan Kec. Pinang Kota Tangerang – Banten'), 120, 80, { width: 430, align: 'center' });
      doc.moveTo(40, 118).lineTo(555, 118).lineWidth(1.5).stroke();
      doc.moveTo(40, 121).lineTo(555, 121).lineWidth(0.6).stroke();
      doc.font('Times-Bold').fontSize(14).text('RENCANA PELAKSANAAN PEMBELAJARAN (RPP)', 40, 136, { width: 515, align: 'center', underline: true });

      const infoTop = 168;
      doc.font('Times-Bold').fontSize(11);
      doc.text('Tahun Ajaran', 40, infoTop, { width: 120 });
      doc.font('Times-Roman').text(`: ${rpp.tahun_ajaran_name ?? '-'}`, 160, infoTop, { width: 150 });
      doc.font('Times-Bold').text('Semester', 320, infoTop, { width: 90 });
      doc.font('Times-Roman').text(`: ${semesterLabel}`, 410, infoTop, { width: 140 });
      doc.font('Times-Bold').text('Bulan / Minggu Ke', 40, infoTop + 16, { width: 120 });
      doc.font('Times-Roman').text(`: ${bulan} / ${rpp.minggu_ke}`, 160, infoTop + 16, { width: 150 });
      doc.font('Times-Bold').text('Sub Tema', 320, infoTop + 16, { width: 90 });
      doc.font('Times-Roman').text(`: ${rpp.sub_tema_name ?? '-'}`, 410, infoTop + 16, { width: 140 });
      doc.font('Times-Bold').text('Tema', 40, infoTop + 32, { width: 120 });
      doc.font('Times-Roman').text(`: ${rpp.tema_name ?? '-'}`, 160, infoTop + 32, { width: 390 });

      const fields: Array<[string, unknown]> = [
        ['Tujuan Pembelajaran', rpp.tujuan],
        ['Capaian Perkembangan', rpp.capaian],
        ['Kegiatan Pembuka', rpp.kegiatan_pembuka],
        ['Kegiatan Inti', rpp.kegiatan_inti],
        ['Recalling', rpp.recalling],
        ['Kegiatan Penutup', rpp.kegiatan_penutup],
        ['Rencana Penilaian', rpp.rencana_penilaian],
      ];
      let y = infoTop + 58;
      const left = 40;
      const labelW = 155;
      const valueW = 360;
      for (const [label, value] of fields) {
        const text = String(value ?? '-');
        doc.font('Times-Bold').fontSize(11);
        const labelH = doc.heightOfString(label, { width: labelW - 12 });
        doc.font('Times-Roman');
        const valueH = doc.heightOfString(text, { width: valueW - 12 });
        const rowH = Math.max(28, labelH + 12, valueH + 12);
        if (y + rowH > 760) {
          doc.addPage();
          y = 40;
        }
        doc.rect(left, y, labelW, rowH).fillAndStroke('#f2f2f2', '#000');
        doc.rect(left + labelW, y, valueW, rowH).stroke('#000');
        doc.fillColor('#000').font('Times-Bold').fontSize(11).text(label, left + 6, y + 6, { width: labelW - 12 });
        doc.font('Times-Roman').text(text, left + labelW + 6, y + 6, { width: valueW - 12 });
        y += rowH;
      }

      if (y > 640) {
        doc.addPage();
        y = 60;
      } else {
        y += 36;
      }
      doc.font('Times-Roman').fontSize(11);
      doc.text(`Guru ${rpp.kelas_name ?? 'Kelas'}`, 40, y, { width: 230, align: 'center' });
      doc.text(`Tangerang, ${tanggalCetak}`, 320, y, { width: 230, align: 'center' });
      doc.text('Kepala Sekolah', 320, y + 16, { width: 230, align: 'center' });
      doc.font('Times-Bold').text(String(rpp.guru_name), 40, y + 96, { width: 230, align: 'center', underline: true });
      doc.font('Times-Roman').text('NUPTK. -', 40, y + 112, { width: 230, align: 'center' });
      doc.font('Times-Bold').text(kepalaName, 320, y + 96, { width: 230, align: 'center', underline: true });
      doc.font('Times-Roman').text('NIP. 197601182025211014', 320, y + 112, { width: 230, align: 'center' });
      doc.end();
      stream.on('finish', () => resolvePromise());
      stream.on('error', reject);
    });

    return reply.type('application/pdf').send(await import('node:fs/promises').then((fs) => fs.readFile(file)));
  });
}
