# SIPENAQI JavaScript V1 — development

Website komputer baru ada di `web/`, API di `api/`. Laravel lama tetap di root sampai cutover.

## Prasyarat

- Node.js
- Docker, MySQL development di port `3307`

## Menjalankan

```
docker compose up -d
npm --prefix api run dev
npm --prefix web run dev
```

Website: `http://localhost:5173/`  
API: `http://127.0.0.1:3001/`  
Android: `npm --prefix mobile start`

Seed development, jika database uji perlu diisi ulang:

```
node api/scripts/seed-dev.mjs
```

Akun uji:

- admin / admin123
- kepala / kepala123
- guru_a / guru123
- guru_b / guru123

## Uji

```
npm --prefix api test
npm --prefix api run build
npm --prefix web run build
```

Alur V1: login → tema → validasi tema → RPP → validasi RPP → laporan + foto → validasi laporan → PDF.
