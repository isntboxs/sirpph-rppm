import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { AuthUser, UserRole } from './types.js';

export async function requireUser(
  app: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<AuthUser | null> {
  try {
    await request.jwtVerify();
  } catch {
    reply.code(401).send({ error: { code: 'UNAUTHENTICATED', message: 'Silakan login.' } });
    return null;
  }

  const [rows] = await app.mysql.query(
    'SELECT id, name, username, role, active FROM users WHERE id = ? LIMIT 1',
    [request.user.sub],
  );
  const user = (rows as Array<AuthUser & { active: number }>)[0];
  if (!user || Number(user.active) !== 1) {
    reply.code(401).send({ error: { code: 'UNAUTHENTICATED', message: 'Silakan login.' } });
    return null;
  }

  return {
    id: Number(user.id),
    name: user.name,
    username: user.username,
    role: user.role,
  };
}

export function requireRole(user: AuthUser, roles: UserRole[], reply: FastifyReply): boolean {
  if (!roles.includes(user.role)) {
    reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Anda tidak berhak mengakses data ini.' } });
    return false;
  }
  return true;
}

export async function getActiveTahunAjaran(app: FastifyInstance) {
  const [rows] = await app.mysql.query(
    'SELECT id, name, active, semester FROM tahun_ajaran WHERE active = 1 LIMIT 1',
  );
  return (rows as Array<{ id: number; name: string; active: number; semester: number }>)[0] ?? null;
}
