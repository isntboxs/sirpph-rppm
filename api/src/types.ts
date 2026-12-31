import type { MySQLPromisePool } from '@fastify/mysql';

export type UserRole = 'admin' | 'kepala' | 'guru';

export type AuthUser = {
  id: number;
  name: string;
  username: string;
  role: UserRole;
};

declare module 'fastify' {
  interface FastifyInstance {
    mysql: MySQLPromisePool;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: number; role: UserRole };
    user: { sub: number; role: UserRole };
  }
}
