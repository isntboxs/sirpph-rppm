import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: resolve(root, '.env') });

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not configured`);
  }
  return value;
}

export const env = {
  port: Number(process.env.API_PORT ?? 3001),
  dbHost: required('DB_HOST'),
  dbPort: Number(process.env.DB_PORT ?? 3306),
  dbName: required('DB_DATABASE'),
  dbUser: required('DB_USERNAME'),
  dbPassword: required('DB_PASSWORD'),
  jwtSecret: required('JWT_SECRET'),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? '',
  vapidSubject: process.env.VAPID_SUBJECT ?? 'mailto:sipenaqi@localhost',
};
