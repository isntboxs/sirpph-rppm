<p align="center">
  <img src="web/public/logo.jpeg" width="220" alt="Logo SIPENAQI" />
</p>

<h1 align="center">SIPENAQI</h1>

<p align="center">
  <strong>Sistem Perencanaan Qurani Integratif</strong><br />
  Perencanaan RPP mingguan untuk PAUDQu AL-AULIA
</p>

<p align="center">
  <a href="https://sipenaqi.my.id/">sipenaqi.my.id</a>
  ·
  <a href="docs/js-v1-dev.md">Panduan development</a>
  ·
  <a href="spec/capability-map.md">Peta modul</a>
</p>

---

SIPENAQI membantu guru, kepala sekolah, dan admin menyusun tema, RPP, dan laporan kegiatan dalam satu alur. Guru mengisi dokumen, kepala sekolah memvalidasi, admin menjaga data sekolah dan akun.

Website yang dipakai sekarang ada di `web/`, dengan API JavaScript di `api/`. Kode Laravel lama tetap ada di root repo untuk rollback.

## Alur kerja

```text
Login
  → tema / subtema
  → validasi kepala
  → RPP
  → validasi RPP
  → laporan + foto
  → validasi laporan
  → cetak PDF
```

Status dokumen: `draft`, `pending`, `disetujui`, `dikembalikan`.

## Role

| Role | Yang dikerjakan |
|---|---|
| `admin` | Data sekolah, tahun ajaran, kelas, akun pengguna |
| `kepala` | Validasi tema, RPP, dan laporan; monitoring guru |
| `guru` | Isi RPP, unggah foto laporan, ajukan dokumen |

Login memakai `username`, bukan email.

## Yang ada di repo ini

| Folder | Isi |
|---|---|
| `api/` | API Fastify + TypeScript, SQL tanpa ORM, cookie JWT, PDF |
| `web/` | Website komputer Vite + React |
| `mobile/` | Aplikasi Android Expo, memakai API yang sama |
| `docs/` | Catatan development dan desain migrasi |
| `spec/` | Peta kemampuan V1 |
| root Laravel | Aplikasi lama, masih disimpan |

## Stack

- Node.js, Fastify, TypeScript
- Vite, React
- MySQL
- Expo React Native untuk Android

## Menjalankan secara lokal

Prasyarat: Node.js, Docker, MySQL development di port `3307`.

Salin contoh env API:

```bash
copy api\.env.example api\.env
```

Lalu jalankan API dan website:

```bash
npm --prefix api install
npm --prefix web install
npm --prefix api run dev
npm --prefix web run dev
```

- Website development: [http://localhost:5173/](http://localhost:5173/)
- API: [http://127.0.0.1:3001/](http://127.0.0.1:3001/)
- Preview lokal: [http://localhost/](http://localhost/)

Isi `api/.env` sesuai MySQL lokal. Jangan commit file `.env`.

Seed development, jika database uji perlu diisi ulang:

```bash
node api/scripts/seed-dev.mjs
```

Panduan lebih lengkap: [docs/js-v1-dev.md](docs/js-v1-dev.md).

## Android

```bash
npm --prefix mobile install
npm --prefix mobile start
```

API harus hidup di port `3001`. Detail ada di [mobile/README.md](mobile/README.md).

## Uji

```bash
npm --prefix api test
npm --prefix api run build
npm --prefix web run build
```

## Catatan

- Foto laporan sekolah tidak masuk git.
- Laravel belum dihapus.
- Branch kerja: `development/mvc`.
