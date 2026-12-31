import type { FastifyInstance } from 'fastify';
import { requireRole, requireUser } from '../../auth.js';
import { hashPassword } from '../../password.js';

export async function usersRoutes(app: FastifyInstance) {
  app.get('/api/users', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin'], reply)) return;
    const [rows] = await app.mysql.query(
      `SELECT u.id, u.name, u.username, u.role, u.active, u.no_telp, u.reset_code,
              k.id AS kelas_id, k.name AS kelas_name
       FROM users u
       LEFT JOIN kelas k ON k.guru_id = u.id
       ORDER BY u.id`,
    );
    return { users: rows };
  });

  app.post('/api/users', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin'], reply)) return;
    const body = request.body as {
      name?: string; username?: string; password?: string; role?: string; no_telp?: string; kelas?: number;
    };
    if (!body.name || !body.username || !body.password || !body.role) {
      return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Nama, username, password, dan role wajib diisi.' } });
    }
    if (body.password.length < 6) {
      return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Password minimal 6 karakter.' } });
    }
    if (body.role === 'guru' && !body.kelas) {
      return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Guru wajib memilih kelas.' } });
    }
    const [existing] = await app.mysql.query('SELECT id FROM users WHERE username = ? LIMIT 1', [body.username]);
    if ((existing as unknown[]).length) {
      return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Username sudah dipakai.' } });
    }
    const hash = (await hashPassword(body.password)).replace('$2b$', '$2y$');
    const [result] = await app.mysql.query(
      'INSERT INTO users (name, username, password, role, active, no_telp, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, NOW(), NOW())',
      [body.name, body.username, hash, body.role, body.no_telp ?? null],
    );
    const id = (result as { insertId: number }).insertId;
    if (body.role === 'guru' && body.kelas) {
      await app.mysql.query('UPDATE kelas SET guru_id = NULL WHERE guru_id = ?', [id]);
      await app.mysql.query('UPDATE kelas SET guru_id = ? WHERE id = ?', [id, body.kelas]);
    }
    return reply.code(201).send({ status: true, message: 'User berhasil ditambahkan' });
  });

  app.put('/api/users/:id', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const body = request.body as {
      name?: string; username?: string; password?: string; role?: string; no_telp?: string; kelas?: number;
    };
    if (!body.name || !body.username || !body.role) {
      return reply.code(422).send({ error: { code: 'VALIDATION_ERROR', message: 'Nama, username, dan role wajib diisi.' } });
    }
    await app.mysql.query(
      'UPDATE users SET name = ?, username = ?, role = ?, no_telp = ?, updated_at = NOW() WHERE id = ?',
      [body.name, body.username, body.role, body.no_telp ?? null, id],
    );
    if (body.password) {
      const hash = (await hashPassword(body.password)).replace('$2b$', '$2y$');
      await app.mysql.query('UPDATE users SET password = ? WHERE id = ?', [hash, id]);
    }
    if (body.role === 'guru' && body.kelas) {
      await app.mysql.query('UPDATE kelas SET guru_id = NULL WHERE guru_id = ?', [id]);
      await app.mysql.query('UPDATE kelas SET guru_id = ? WHERE id = ?', [id, body.kelas]);
    }
    return { status: true, message: 'User berhasil diupdate' };
  });

  app.delete('/api/users/:id', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const [rows] = await app.mysql.query('SELECT id, role FROM users WHERE id = ?', [id]);
    const target = (rows as Array<{ id: number; role: string }>)[0];
    if (!target) return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'User tidak ditemukan' } });
    if (target.role === 'admin') {
      return reply.code(422).send({ error: { code: 'PROTECTED', message: 'Akun admin tidak bisa dihapus.' } });
    }
    const [laporanRows] = await app.mysql.query('SELECT id FROM laporan_rpp WHERE guru_id = ?', [id]);
    const laporanIds = (laporanRows as Array<{ id: number }>).map((row) => row.id);
    if (laporanIds.length) {
      await app.mysql.query(`DELETE FROM laporan_rpp_foto WHERE laporan_rpp_id IN (${laporanIds.map(() => '?').join(',')})`, laporanIds);
    }
    await app.mysql.query('UPDATE kelas SET guru_id = NULL WHERE guru_id = ?', [id]);
    await app.mysql.query('DELETE FROM laporan_rpp WHERE guru_id = ?', [id]);
    await app.mysql.query('DELETE FROM rppm WHERE guru_id = ?', [id]);
    await app.mysql.query('DELETE FROM users WHERE id = ?', [id]);
    return { status: true, message: 'User berhasil dihapus permanen' };
  });

  app.put('/api/users/:id/aktif', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    await app.mysql.query('UPDATE users SET active = 1, updated_at = NOW() WHERE id = ?', [id]);
    return { status: true, message: 'User berhasil diaktifkan' };
  });

  app.put('/api/users/:id/approve-reset', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    const [rows] = await app.mysql.query('SELECT reset_password_hash FROM users WHERE id = ?', [id]);
    const target = (rows as Array<{ reset_password_hash: string | null }>)[0];
    if (!target?.reset_password_hash) {
      return reply.code(400).send({ error: { code: 'NO_RESET', message: 'Tidak ada pengajuan reset password' } });
    }
    await app.mysql.query(
      'UPDATE users SET password = ?, reset_code = NULL, reset_password_hash = NULL, updated_at = NOW() WHERE id = ?',
      [target.reset_password_hash, id],
    );
    return { status: true, message: 'Reset password disetujui' };
  });

  app.put('/api/users/:id/reject-reset', async (request, reply) => {
    const user = await requireUser(app, request, reply);
    if (!user || !requireRole(user, ['admin'], reply)) return;
    const id = Number((request.params as { id: string }).id);
    await app.mysql.query(
      'UPDATE users SET reset_code = NULL, reset_password_hash = NULL, updated_at = NOW() WHERE id = ?',
      [id],
    );
    return { status: true, message: 'Reset password ditolak' };
  });
}
