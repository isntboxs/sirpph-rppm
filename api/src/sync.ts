import type { FastifyInstance } from 'fastify';

export async function syncDraftsForGuru(app: FastifyInstance, guruId: number, tahunAjaranId: number) {
  const [subRows] = await app.mysql.query(
    `SELECT st.id, st.minggu_ke
     FROM sub_tema st
     JOIN tema t ON t.id = st.tema_id
     WHERE t.tahun_ajaran_id = ? AND t.status = 'disetujui'`,
    [tahunAjaranId],
  );
  const subTemas = subRows as Array<{ id: number; minggu_ke: number }>;

  const [existingRows] = await app.mysql.query(
    'SELECT sub_tema_id FROM rppm WHERE guru_id = ? AND tahun_ajaran_id = ?',
    [guruId, tahunAjaranId],
  );
  const existing = new Set((existingRows as Array<{ sub_tema_id: number }>).map((row) => Number(row.sub_tema_id)));

  for (const sub of subTemas) {
    if (!existing.has(Number(sub.id))) {
      await app.mysql.query(
        `INSERT INTO rppm (guru_id, tahun_ajaran_id, sub_tema_id, minggu_ke, tanggal_dibuat, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, CURDATE(), 'draft', NOW(), NOW())`,
        [guruId, tahunAjaranId, sub.id, sub.minggu_ke],
      );
    }
  }

  const [rppRows] = await app.mysql.query(
    'SELECT id FROM rppm WHERE guru_id = ? AND tahun_ajaran_id = ?',
    [guruId, tahunAjaranId],
  );
  const [laporanRows] = await app.mysql.query(
    'SELECT rppm_id FROM laporan_rpp WHERE guru_id = ?',
    [guruId],
  );
  const laporanSet = new Set((laporanRows as Array<{ rppm_id: number }>).map((row) => Number(row.rppm_id)));

  for (const rpp of rppRows as Array<{ id: number }>) {
    if (!laporanSet.has(Number(rpp.id))) {
      await app.mysql.query(
        `INSERT INTO laporan_rpp (guru_id, rppm_id, tanggal, status, created_at, updated_at)
         VALUES (?, ?, CURDATE(), 'draft', NOW(), NOW())`,
        [guruId, rpp.id],
      );
    }
  }
}

export async function syncDraftsForAllGurus(app: FastifyInstance, tahunAjaranId: number) {
  const [gurus] = await app.mysql.query(
    "SELECT id FROM users WHERE role = 'guru' AND active = 1",
  );
  for (const guru of gurus as Array<{ id: number }>) {
    await syncDraftsForGuru(app, Number(guru.id), tahunAjaranId);
  }
}
