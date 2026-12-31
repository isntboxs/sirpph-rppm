import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import * as webpush from 'web-push';
import { env } from './env.js';

let vapidReady = false;

export function mapNotificationUrl(raw: unknown, role: string): string {
  let value = String(raw ?? '').trim();
  if (!value || value === '#') return '/notifikasi';
  try {
    if (/^https?:\/\//i.test(value)) {
      const parsed = new URL(value);
      value = `${parsed.pathname}${parsed.search}`;
    }
  } catch {
    return '/notifikasi';
  }
  const queryIndex = value.indexOf('?');
  const pathname = (queryIndex >= 0 ? value.slice(0, queryIndex) : value).replace(/\/+$/, '') || '/';
  const query = queryIndex >= 0 ? value.slice(queryIndex) : '';
  let path = pathname;
  if (path === '/kelola-tema' || path.startsWith('/kelola-tema/')) path = '/tema';
  else if (path === '/kelola-pengguna' || path.startsWith('/kelola-pengguna/')) path = '/pengguna';
  else if (path === '/validasi-rppm' || path.startsWith('/validasi-rppm/')) path = '/validasi-rpp';
  else if (path === '/rppm') path = '/rpp';
  else if (path.startsWith('/rppm/')) path = `/rpp/${path.slice('/rppm/'.length)}`;
  else if (path === '/laporan-rpp') path = role === 'guru' ? '/laporan' : '/validasi-laporan';
  else if (path.startsWith('/laporan-rpp/')) path = `/laporan/${path.slice('/laporan-rpp/'.length)}`;
  else if (path === '/monitoring-guru') path = '/monitoring';
  if (role === 'admin') {
    if (path === '/validasi-laporan' || path === '/validasi-rpp' || path.startsWith('/laporan')) path = '/rpp';
    else if (path === '/validasi-tema' || path.startsWith('/validasi-tema')) path = '/tema';
  }
  if (role === 'guru' && path.startsWith('/validasi-')) {
    path = path.startsWith('/validasi-tema') ? '/tema' : path.startsWith('/validasi-laporan') ? '/laporan' : '/rpp';
  }
  return `${path}${query}`;
}

function ensureVapid() {
  if (vapidReady || !env.vapidPublicKey || !env.vapidPrivateKey) return vapidReady;
  webpush.setVapidDetails(env.vapidSubject, env.vapidPublicKey, env.vapidPrivateKey);
  vapidReady = true;
  return true;
}

async function sendWebPush(app: FastifyInstance, userId: number, judul: string, pesan: string, url: string) {
  if (!ensureVapid()) return;
  const [rows] = await app.mysql.query(
    'SELECT id, endpoint, public_key, auth_token FROM push_subscriptions WHERE user_id = ?',
    [userId],
  );
  const payload = JSON.stringify({
    title: judul,
    body: pesan,
    icon: '/logo.jpeg',
    data: { url },
  });
  for (const row of rows as Array<{ id: number; endpoint: string; public_key: string | null; auth_token: string | null }>) {
    try {
      await webpush.sendNotification(
        {
          endpoint: row.endpoint,
          keys: { p256dh: row.public_key ?? '', auth: row.auth_token ?? '' },
        },
        payload,
      );
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await app.mysql.query('DELETE FROM push_subscriptions WHERE id = ?', [row.id]);
      }
    }
  }
}

export async function notifyUser(
  app: FastifyInstance,
  userId: number,
  judul: string,
  pesan: string,
  url: string,
) {
  await app.mysql.query(
    `INSERT INTO notifications (id, type, notifiable_type, notifiable_id, data, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, NOW(), NOW())`,
    [
      randomUUID(),
      'App\\Notifications\\GeneralNotification',
      'App\\Models\\User',
      userId,
      JSON.stringify({ judul, pesan, url, icon: '🔔' }),
    ],
  );
  await sendWebPush(app, userId, judul, pesan, url);
}

export async function notifyRole(
  app: FastifyInstance,
  role: string,
  judul: string,
  pesan: string,
  url: string,
) {
  const [rows] = await app.mysql.query(
    'SELECT id FROM users WHERE role = ? AND active = 1',
    [role],
  );
  for (const row of rows as Array<{ id: number }>) {
    await notifyUser(app, Number(row.id), judul, pesan, url);
  }
}
