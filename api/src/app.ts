import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import mysql from '@fastify/mysql';
import fastifyStatic from '@fastify/static';
import Fastify from 'fastify';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './env.js';
import { identityRoutes } from './modules/identity/routes.js';
import { laporanRoutes } from './modules/laporan/routes.js';
import { opsRoutes } from './modules/ops/routes.js';
import { rppRoutes } from './modules/rpp/routes.js';
import { schoolRoutes } from './modules/school/routes.js';
import { temaRoutes } from './modules/tema/routes.js';
import { usersRoutes } from './modules/users/routes.js';
import { validasiRoutes } from './modules/validasi/routes.js';
import './types.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export async function buildApp() {
  const app = Fastify({ logger: false });

  await app.register(cors, {
    origin: true,
    credentials: true,
  });
  await app.register(cookie);
  await app.register(jwt, {
    secret: env.jwtSecret,
    cookie: {
      cookieName: 'token',
      signed: false,
    },
  });
  await app.register(mysql, {
    promise: true,
    host: env.dbHost,
    port: env.dbPort,
    user: env.dbUser,
    password: env.dbPassword,
    database: env.dbName,
    // Local Docker MySQL 8 needs this after a restart; the DB is bound to this PC.
    allowPublicKeyRetrieval: true,
  });
  await app.register(multipart, {
    limits: { fileSize: 5 * 1024 * 1024, files: 20 },
  });
  await app.mysql.query(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id BIGINT UNSIGNED NOT NULL,
      endpoint VARCHAR(500) NOT NULL,
      public_key VARCHAR(255) NULL,
      auth_token VARCHAR(255) NULL,
      created_at TIMESTAMP NULL,
      updated_at TIMESTAMP NULL,
      UNIQUE KEY push_subscriptions_endpoint_unique (endpoint),
      KEY push_subscriptions_user_id_index (user_id),
      CONSTRAINT push_subscriptions_user_id_foreign FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
  await app.register(fastifyStatic, {
    root: resolve(root, 'uploads'),
    prefix: '/uploads/',
    decorateReply: false,
  });

  await app.register(identityRoutes);
  await app.register(schoolRoutes);
  await app.register(usersRoutes);
  await app.register(temaRoutes);
  await app.register(rppRoutes);
  await app.register(laporanRoutes);
  await app.register(validasiRoutes);
  await app.register(opsRoutes);
  return app;
}
