import type { FastifyInstance } from 'fastify';
import { getActiveTahunAjaran, requireRole, requireUser } from '../../auth.js';
import { env } from '../../env.js';
import { mapNotificationUrl } from '../../notify.js';

export async function opsRoutes(app: FastifyInstance) {
  app.get('/api/beranda', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user) return;
    const ta = await getActiveTahunAjaran(app);
    const [sekolahRows] = await app.mysql.query('SELECT name, npsn, alamat FROM data_sekolah LIMIT 1');
    if (user.role === 'admin') {
      const [guru] = await app.mysql.query("SELECT COUNT(*) AS n FROM users WHERE role = 'guru' AND active = 1");
      const [tema] = await app.mysql.query("SELECT COUNT(*) AS n FROM tema WHERE tahun_ajaran_id = ? AND status = 'disetujui'", [ta?.id ?? 0]);
      const [rpp] = await app.mysql.query("SELECT COUNT(*) AS n FROM rppm WHERE tahun_ajaran_id = ? AND status = 'disetujui'", [ta?.id ?? 0]);
      const [resets] = await app.mysql.query(
        "SELECT id, name, username, reset_code FROM users WHERE reset_code IS NOT NULL ORDER BY id DESC LIMIT 5",
      );
      return {
        role: user.role,
        tahun_ajaran: ta,
        sekolah: (sekolahRows as unknown[])[0] ?? null,
        stats: {
          guru_aktif: Number((guru as Array<{ n: number }>)[0].n),
          tema_disetujui: Number((tema as Array<{ n: number }>)[0].n),
          rppm_disetujui: Number((rpp as Array<{ n: number }>)[0].n),
        },
        antrian: { reset_password: resets },
      };
    }
    if (user.role === 'kepala') {
      const [rppPending] = await app.mysql.query("SELECT COUNT(*) AS n FROM rppm WHERE tahun_ajaran_id = ? AND status = 'pending'", [ta?.id ?? 0]);
      const [laporanPending] = await app.mysql.query(
        `SELECT COUNT(*) AS n FROM laporan_rpp l JOIN rppm r ON r.id = l.rppm_id
         WHERE r.tahun_ajaran_id = ? AND l.status = 'pending'`,
        [ta?.id ?? 0],
      );
      const [temaPending] = await app.mysql.query("SELECT COUNT(*) AS n FROM tema WHERE tahun_ajaran_id = ? AND status = 'pending'", [ta?.id ?? 0]);
      const [rppQueue] = await app.mysql.query(
        `SELECT r.id, r.minggu_ke, u.name AS guru_name, t.name AS tema_name
         FROM rppm r JOIN users u ON u.id = r.guru_id
         JOIN sub_tema st ON st.id = r.sub_tema_id JOIN tema t ON t.id = st.tema_id
         WHERE r.tahun_ajaran_id = ? AND r.status = 'pending' ORDER BY r.id DESC LIMIT 5`,
        [ta?.id ?? 0],
      );
      const [laporanQueue] = await app.mysql.query(
        `SELECT l.id, r.minggu_ke, u.name AS guru_name
         FROM laporan_rpp l JOIN rppm r ON r.id = l.rppm_id JOIN users u ON u.id = l.guru_id
         WHERE r.tahun_ajaran_id = ? AND l.status = 'pending' ORDER BY l.id DESC LIMIT 5`,
        [ta?.id ?? 0],
      );
      const [temaQueue] = await app.mysql.query(
        "SELECT id, name FROM tema WHERE tahun_ajaran_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 5",
        [ta?.id ?? 0],
      );
      return {
        role: user.role,
        tahun_ajaran: ta,
        sekolah: (sekolahRows as unknown[])[0] ?? null,
        stats: {
          rpp_pending: Number((rppPending as Array<{ n: number }>)[0].n),
          laporan_pending: Number((laporanPending as Array<{ n: number }>)[0].n),
          tema_pending: Number((temaPending as Array<{ n: number }>)[0].n),
        },
        antrian: { rpp: rppQueue, laporan: laporanQueue, tema: temaQueue },
      };
    }
    const [rpp] = await app.mysql.query("SELECT COUNT(*) AS n FROM rppm WHERE guru_id = ? AND tahun_ajaran_id = ? AND status <> 'draft'", [user.id, ta?.id ?? 0]);
    const [laporan] = await app.mysql.query(
      `SELECT COUNT(*) AS n FROM laporan_rpp l JOIN rppm r ON r.id = l.rppm_id
       WHERE l.guru_id = ? AND r.tahun_ajaran_id = ? AND l.status <> 'draft'`,
      [user.id, ta?.id ?? 0],
    );
    const [rppQueue] = await app.mysql.query(
      `SELECT r.id, r.minggu_ke, r.status, t.name AS tema_name, st.name AS sub_tema_name
       FROM rppm r JOIN sub_tema st ON st.id = r.sub_tema_id JOIN tema t ON t.id = st.tema_id
       WHERE r.guru_id = ? AND r.tahun_ajaran_id = ? AND r.status IN ('draft','dikembalikan','pending')
       ORDER BY r.minggu_ke, r.id LIMIT 6`,
      [user.id, ta?.id ?? 0],
    );
    return {
      role: user.role,
      tahun_ajaran: ta,
      sekolah: (sekolahRows as unknown[])[0] ?? null,
      stats: {
        total_rppm: Number((rpp as Array<{ n: number }>)[0].n),
        total_laporan: Number((laporan as Array<{ n: number }>)[0].n),
      },
      antrian: { rpp: rppQueue },
    };
  });

  app.get('/api/monitoring', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['kepala'], reply)) return;
    const ta = await getActiveTahunAjaran(app);
    const [gurus] = await app.mysql.query(
      `SELECT u.id, u.name, u.no_telp, k.name AS kelas_name FROM users u LEFT JOIN kelas k ON k.guru_id = u.id
       WHERE u.role = 'guru' AND u.active = 1`,
    );
    const result = [];
    for (const guru of gurus as Array<{ id: number; name: string; no_telp: string | null; kelas_name: string | null }>) {
      const [stats] = await app.mysql.query(
        `SELECT
           SUM(status = 'disetujui') AS disetujui,
           SUM(status = 'pending') AS pending,
           COUNT(*) AS total
         FROM rppm WHERE guru_id = ? AND tahun_ajaran_id = ?`,
        [guru.id, ta?.id ?? 0],
      );
      const row = (stats as Array<{ disetujui: number; pending: number; total: number }>)[0];
      const progress = Math.min(100, Math.round((Number(row.disetujui) / 17) * 100));
      result.push({ ...guru, ...row, progress });
    }
    return { guru: result, total_minggu: 17 };
  });

  app.get('/api/notifications', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user) return;
    const [rows] = await app.mysql.query(
      `SELECT id, data, read_at, created_at FROM notifications
       WHERE notifiable_id = ? ORDER BY created_at DESC LIMIT 20`,
      [user.id],
    );
    const items = (rows as Array<{ id: string; data: string; read_at: string | null; created_at: string }>).map((row) => {
      const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
      return { id: row.id, ...data, url: mapNotificationUrl(data?.url, user.role), dibaca: Boolean(row.read_at), created_at: row.created_at };
    });
    const [unreadRows] = await app.mysql.query(
      'SELECT COUNT(*) AS n FROM notifications WHERE notifiable_id = ? AND read_at IS NULL',
      [user.id],
    );
    return { notifications: items, unread_count: Number((unreadRows as Array<{ n: number }>)[0].n) };
  });

  app.put('/api/notifications/:id/baca', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user) return;
    const id = (request.params as { id: string }).id;
    await app.mysql.query(
      'UPDATE notifications SET read_at = NOW() WHERE id = ? AND notifiable_id = ?',
      [id, user.id],
    );
    return { status: true };
  });

  app.put('/api/notifications/baca-semua', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user) return;
    await app.mysql.query(
      'UPDATE notifications SET read_at = NOW() WHERE notifiable_id = ? AND read_at IS NULL',
      [user.id],
    );
    return { status: true };
  });

  app.get('/api/badge', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user) return;
    const ta = await getActiveTahunAjaran(app);
    const [rows] = await app.mysql.query(
      "SELECT COUNT(*) AS n FROM rppm WHERE tahun_ajaran_id = ? AND status = 'pending'",
      [ta?.id ?? 0],
    );
    return {
      rppm_count: Number((rows as Array<{ n: number }>)[0].n),
      rpph_count: 0,
      kegiatan_count: 0,
    };
  });

  app.get('/api/notifications/vapid-public-key', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user) return;
    return { publicKey: env.vapidPublicKey };
  });

  app.post('/api/notifications/web-push', {
    schema: {
      body: {
        type: 'object',
        required: ['endpoint', 'keys'],
        additionalProperties: true,
        properties: {
          endpoint: { type: 'string', minLength: 1 },
          keys: {
            type: 'object',
            required: ['p256dh', 'auth'],
            properties: {
              p256dh: { type: 'string' },
              auth: { type: 'string' },
            },
          },
        },
      },
    },
  }, async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user) return;
    const body = request.body as { endpoint: string; keys: { p256dh: string; auth: string } };
    await app.mysql.query(
      `INSERT INTO push_subscriptions (user_id, endpoint, public_key, auth_token, created_at, updated_at)
       VALUES (?, ?, ?, ?, NOW(), NOW())
       ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), public_key = VALUES(public_key), auth_token = VALUES(auth_token), updated_at = NOW()`,
      [user.id, body.endpoint, body.keys.p256dh, body.keys.auth],
    );
    return { success: true };
  });
}
