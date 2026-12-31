import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { env } from '../../env.js';
import { notifyUser } from '../../notify.js';
import { hashPassword, verifyLaravelPassword } from '../../password.js';
import type { AuthUser, UserRole } from '../../types.js';

type UserRow = AuthUser & { password: string; active: number };

function publicUser(row: AuthUser): AuthUser {
  return {
    id: Number(row.id),
    name: row.name,
    username: row.username,
    role: row.role,
  };
}

const resetHits = new Map<string, number[]>();

function cookieOptions(remember = false) {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.cookieSecure,
    ...(remember ? { maxAge: 60 * 60 * 24 * 30 } : {}),
  };
}

function tooManyResetRequests(ip: string) {
  const now = Date.now();
  const recent = (resetHits.get(ip) ?? []).filter((stamp) => now - stamp < 60_000);
  recent.push(now);
  resetHits.set(ip, recent);
  return recent.length > 5;
}

async function findUserByUsername(app: FastifyInstance, username: string): Promise<UserRow | null> {
  const [rows] = await app.mysql.query(
    'SELECT id, name, username, password, role, active FROM users WHERE username = ? LIMIT 1',
    [username],
  );
  const list = rows as UserRow[];
  return list[0] ?? null;
}

async function findUserById(app: FastifyInstance, id: number): Promise<AuthUser | null> {
  const [rows] = await app.mysql.query(
    'SELECT id, name, username, role, active FROM users WHERE id = ? LIMIT 1',
    [id],
  );
  const list = rows as Array<AuthUser & { active: number }>;
  const user = list[0];
  if (!user || Number(user.active) !== 1) {
    return null;
  }
  return publicUser(user);
}

export async function identityRoutes(app: FastifyInstance) {
  app.post('/api/auth/login', {
    schema: {
      body: {
        type: 'object',
        required: ['username', 'password'],
        additionalProperties: false,
        properties: {
          username: { type: 'string', minLength: 1 },
          password: { type: 'string', minLength: 1 },
          remember: { type: 'boolean' },
        },
      },
    },
  }, async (request, reply) => {
    const { username, password, remember } = request.body as { username: string; password: string; remember?: boolean };
    const user = await findUserByUsername(app, username);

    if (!user || Number(user.active) !== 1 || !(await verifyLaravelPassword(password, user.password))) {
      return reply.code(401).send({
        error: { code: 'INVALID_CREDENTIALS', message: 'Username atau password salah.' },
      });
    }

    const keep = Boolean(remember);
    const token = await reply.jwtSign(
      { sub: Number(user.id), role: user.role },
      { expiresIn: keep ? '30d' : '12h' },
    );
    reply.setCookie('token', token, cookieOptions(keep));
    // Mobile clients cannot read the httpOnly cookie; website keeps using the cookie.
    return { user: publicUser(user), redirect: '/', token };
  });

  app.post('/api/auth/logout', async (_request, reply) => {
    reply.clearCookie('token', cookieOptions());
    return { status: true };
  });

  app.get('/api/auth/me', async (request, reply) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.code(401).send({
        error: { code: 'UNAUTHENTICATED', message: 'Silakan login.' },
      });
    }

    const user = await findUserById(app, Number(request.user.sub));
    if (!user) {
      return reply.code(401).send({
        error: { code: 'UNAUTHENTICATED', message: 'Silakan login.' },
      });
    }
    return { user };
  });

  app.post('/api/auth/password-reset-request', {
    schema: {
      body: {
        type: 'object',
        required: ['username', 'password_baru'],
        additionalProperties: false,
        properties: {
          username: { type: 'string', minLength: 1 },
          password_baru: { type: 'string', minLength: 4 },
        },
      },
    },
  }, async (request, reply) => {
    if (tooManyResetRequests(request.ip)) {
      return reply.code(429).send({
        error: { code: 'RATE_LIMITED', message: 'Terlalu banyak permintaan reset. Coba lagi dalam satu menit.' },
      });
    }
    const { username, password_baru } = request.body as { username: string; password_baru: string };
    const code = randomBytes(4).toString('hex').slice(0, 5).toUpperCase();
    const user = await findUserByUsername(app, username);

    if (user) {
      const resetHash = await hashPassword(password_baru);
      await app.mysql.query(
        'UPDATE users SET reset_code = ?, reset_password_hash = ?, updated_at = NOW() WHERE id = ?',
        [code, resetHash, user.id],
      );

      const [admins] = await app.mysql.query(
        "SELECT id FROM users WHERE role = 'admin'",
      );
      for (const admin of admins as Array<{ id: number }>) {
        await notifyUser(
          app,
          Number(admin.id),
          'Lupa Password',
          `User ${user.name} meminta reset password. Kode Konfirmasi: [${code}]. Jangan setujui jika user tidak memberikan kode ini secara langsung!`,
          '/pengguna',
        );
      }
    }

    return {
      status: true,
      message: 'Permintaan reset berhasil.',
      code,
    };
  });
}

export type { UserRole };
