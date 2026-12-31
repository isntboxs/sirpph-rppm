import bcrypt from 'bcrypt';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '..', '.env') });

const conn = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  multipleStatements: true,
});

await conn.query(`
  SET FOREIGN_KEY_CHECKS = 0;
  DELETE FROM laporan_rpp_foto;
  DELETE FROM laporan_rpp;
  DELETE FROM rppm;
  DELETE FROM sub_tema;
  DELETE FROM tema;
  DELETE FROM kelas;
  DELETE FROM data_sekolah;
  DELETE FROM tahun_ajaran;
  DELETE FROM notifications;
  DELETE FROM users;
  DELETE FROM roles;
  SET FOREIGN_KEY_CHECKS = 1;
`);

await conn.query(
  `INSERT INTO roles (id, name, created_at, updated_at) VALUES
   ('admin','Administrator',NOW(),NOW()),
   ('kepala','Kepala Sekolah',NOW(),NOW()),
   ('guru','Guru Kelas',NOW(),NOW())`,
);

const users = [
  ['Administrator', 'admin', 'admin123', 'admin', 1],
  ['Ustadzah Aminah, S.Pd.', 'kepala', 'kepala123', 'kepala', 1],
  ['Ustadzah Siti Rahmah', 'guru_a', 'guru123', 'guru', 1],
  ['Ustadzah Dewi Nursanti', 'guru_b', 'guru123', 'guru', 1],
  ['Nonaktif', 'nonaktif', 'admin123', 'guru', 0],
];

const ids = {};
for (const [name, username, password, role, active] of users) {
  const hash = (await bcrypt.hash(password, 12)).replace('$2b$', '$2y$');
  const [result] = await conn.query(
    'INSERT INTO users (name, username, password, role, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NOW(), NOW())',
    [name, username, hash, role, active],
  );
  ids[username] = result.insertId;
}

await conn.query(
  'INSERT INTO kelas (name, guru_id, created_at, updated_at) VALUES (?, ?, NOW(), NOW()), (?, ?, NOW(), NOW())',
  ['Kelas A', ids.guru_a, 'Kelas B', ids.guru_b],
);

await conn.query(
  `INSERT INTO tahun_ajaran (name, active, semester, created_at, updated_at) VALUES
   ('2024/2025', 1, 1, NOW(), NOW())`,
);

await conn.query(
  `INSERT INTO data_sekolah (name, npsn, no_telp, alamat, created_at, updated_at)
   VALUES ('PAUDQu AL-AULIA', '69990123', '081234567890', 'Jl. Al-Quran No.12, Serang, Banten', NOW(), NOW())`,
);

await conn.end();
console.log('dev seed complete');
