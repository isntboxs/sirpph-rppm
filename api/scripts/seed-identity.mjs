import bcrypt from 'bcrypt';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '..', '.env') });

const users = [
  ['Administrator', 'admin', 'admin123', 'admin', 1],
  ['Ustadzah Aminah, S.Pd.', 'kepala', 'kepala123', 'kepala', 1],
  ['Ustadzah Siti Rahmah', 'guru_a', 'guru123', 'guru', 1],
  ['Nonaktif', 'nonaktif', 'admin123', 'guru', 0],
];

const conn = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
});

await conn.query('DELETE FROM notifications');
await conn.query('DELETE FROM users');

for (const [name, username, password, role, active] of users) {
  const hash = (await bcrypt.hash(password, 12)).replace('$2b$', '$2y$');
  await conn.query(
    'INSERT INTO users (name, username, password, role, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NOW(), NOW())',
    [name, username, hash, role, active],
  );
}

await conn.end();
console.log('identity seed complete');
