# Design: Migrasi SIPENAQI ke JavaScript — V1 website komputer

Tanggal: 2026-12-30  
Status: approved for build  
Ukuran: proyek

## Intent dan alasan

SIPENAQI saat ini adalah aplikasi Laravel 12 + Blade untuk PAUDQu AL-AULIA. Tiga role (`admin`, `kepala`, `guru`) bekerja di browser: login username, kelola data sekolah, tema/subtema, RPP, laporan + foto, validasi kepala sekolah, monitoring, notifikasi, dan cetak PDF.

User meminta seluruh bahasa pindah ke JavaScript. Database tetap MySQL. Role Administrator tetap ada. Control panel admin terpisah tidak dipakai. Modul lama yang tidak terpakai tidak dibawa.

Urutan klien yang dipilih: **API JavaScript dulu, lalu website komputer, Android menyusul**. Sistem yang hidup sekarang sudah website komputer (`routes/web.php`, sidebar per role). Mengganti website itu menjaga cara kerja yang sudah dipakai. Android tetap tujuan React Native, tetapi bukan klien V1.

## Goals

- Backend bisnis pindah ke API Node.js + TypeScript di atas schema MySQL yang ada.
- Website komputer baru menggantikan halaman Blade untuk 3 role.
- Akun lama tetap bisa login dengan username dan password yang sama.
- Alur tema → validasi → RPP → validasi → laporan + foto → validasi → PDF tetap sama.
- Laravel tetap hidup sampai website JavaScript bisa dipakai untuk alur itu.
- API dirancang agar Android nanti memakai kontrak yang sama.

## Non-goals (V1)

- Aplikasi Android / iOS.
- iOS.
- Menghidupkan RPPH, portofolio, orang tua, raport, data siswa.
- Control panel admin terpisah.
- Mengganti MySQL.
- Mematikan Laravel sebelum pengganti siap.
- Push notification native FCM.
- Mendesain ulang tampilan dari nol. V1 meniru struktur menu dan alur yang ada.

## Anti-goals

- Website baru yang tidak bisa login dengan akun lama.
- Dua sumber kebenaran data (PHP dan Node menulis aturan bisnis yang berbeda).
- Mematikan PHP sementara guru/kepala masih bergantung padanya.
- Membangun Android bersamaan dengan website V1.

## Constraints

- MySQL 8.4 yang ada tetap dipakai (`docker-compose.yml`).
- Schema domain hidup tidak diubah kecuali perlu untuk auth/token; perubahan schema harus ditanya dulu.
- Hash password Laravel bcrypt (`$2y$`) harus tetap bisa diverifikasi.
- Login memakai `username`, bukan email. User `active = 1` saja yang boleh masuk.
- Satu `tahun_ajaran` aktif menggerakkan daftar dan filter.
- Status dokumen: `draft` | `pending` | `disetujui` | `dikembalikan`.
- Foto laporan tetap file di disk, PDF tetap dibuat di server.
- Tidak ada `routes/api.php` hari ini; kontrak API baru ditulis dari perilaku web yang hidup.

## Approaches

Tiga cara yang sempat dipertimbangkan:

1. **Laravel tetap, tambah API JSON.** Cepat, tetapi PHP tidak diganti.
2. **API Node + website komputer, MySQL tetap. Android menyusul.** Ini yang dipilih user.
3. **API + website + Android sekaligus.** Semua kode baru jadi bersamaan, lebih lama sampai ada pengganti yang bisa dipakai.

Pendekatan 2 dipilih karena klien pertama mengikuti sistem yang dipakai hari ini, sementara tujuan jangka panjang tetap satu bahasa dan API yang siap untuk Android.

Di dalam pendekatan 2, pilihan teknis:

- Website: **Vite + React + TypeScript SPA**. Semua halaman di balik login, jadi SSR/SEO Next.js tidak dibutuhkan. Hasil riset 2026 untuk dashboard internal yang sudah punya API terpisah.
- API: **Fastify + TypeScript + `@fastify/mysql`**. Cukup untuk jumlah modul sekolah ini; validasi schema sudah ada di framework.
- Auth website: **JWT di cookie httpOnly** (`@fastify/jwt` + `@fastify/cookie`), SameSite, tanpa token di `localStorage`. Nanti Android bisa memakai JWT yang sama lewat header `Authorization`.

Yang tidak dipilih: NestJS (lebih berat dari kebutuhan), Express (validasi dirakit sendiri), Next.js (runtime ekstra tanpa manfaat untuk aplikasi login-only), token di `localStorage` (lebih mudah dicuri XSS).

## Keputusan user

| Keputusan | Nilai |
|---|---|
| Database | MySQL tetap |
| Bahasa | JavaScript / TypeScript |
| Klien V1 | Website komputer |
| Android | Menyusul setelah website |
| Role | admin, kepala, guru |
| Control panel terpisah | Tidak |
| Modul lama mati | Tidak dibawa ke V1 |

## Keputusan builder (boleh dikoreksi)

- Repo tetap monorepo: Laravel lama di root, kode baru di `api/` dan `web/`.
- Dev: Vite proxy `/api` ke Fastify supaya cookie same-origin.
- Password: verifikasi bcrypt; prefix `$2y$` dinormalisasi ke `$2b$` sebelum compare.
- Reset password: alur lama dipertahankan (user minta reset, dapat kode, admin setujui/tolak).
- Notifikasi V1: daftar in-app. Web Push browser ditunda, karena sistem lama memakainya tetapi V1 bisa jalan tanpa itu.
- PDF: dibuat di server Node, isi dan urutan bagian mengikuti `resources/views/pages/rppm/pdf.blade.php`. Library PDF dipilih saat spec modul `rpp`.
- Query: SQL parameterized lewat `@fastify/mysql`, tanpa ORM di V1, supaya schema lama tidak dipaksa masuk model baru.
- UI: React + CSS yang mengikuti layout sidebar/topbar yang ada. Tidak menambah component library kecuali spec modul membutuhkannya.
- Foto: unggah ke disk, path disimpan seperti `laporan_rpp_foto.path`. Saat uji dengan data lama, API membaca folder foto yang sama.
- Tabel `siswa` dan sisa schema lama tidak dipakai API V1 dan tidak dihapus di V1.
- Cutover: Laravel tetap daily driver sampai seluruh V1 website lulus uji. Satu kali pindah, bukan per role.
- Deploy V1: cukup bisa dijalankan dan diterima secara lokal/dev (`api` + `web` + MySQL). Memasang stack baru ke Docker host produksi di samping Laravel adalah langkah shipping setelah V1 diterima, bukan syarat mulai bangun.

## Yang masih hidup dan harus terjaga

Role dan menu mengikuti `RoleMiddleware` + `resources/views/layout/sidebar.blade.php`:

- Semua role login: beranda, notifikasi, logout.
- Admin: kelola pengguna, tema & subtema, input RPP, tahun ajaran, data sekolah. Admin bisa membuat/mengedit RPP atas nama guru.
- Kepala: validasi tema & subtema, validasi RPP, validasi laporan, lihat detail, cetak PDF. Monitoring guru ada di backend meski tidak tampil di sidebar; V1 tetap membawa monitoring.
- Guru: buat RPP, laporan RPP, tema & subtema, cetak PDF RPP yang sudah disetujui.

Aturan bisnis:

- Tema/subtema divalidasi terpisah. Subtema hanya bisa disetujui jika tema induk `disetujui`.
- Setelah subtema eligible, sistem membuat draft RPP + draft laporan per guru per subtema per tahun ajaran aktif (`Rppm::syncDraftsForGuru`).
- Satu RPP per `(guru_id, tahun_ajaran_id, sub_tema_id)`.
- Ajuan RPP butuh `kegiatan_inti`.
- Laporan hanya muncul setelah RPP `disetujui`.
- `minggu_ke` 1–17. Tema punya semester 1 atau 2.
- Kepala mengembalikan dokumen dengan catatan.

## Arsitektur V1

```
Browser (web/, Vite React)
        |  cookie httpOnly
        v
API (api/, Fastify)
        |
        v
MySQL sirpph  <--- Laravel lama masih membaca DB yang sama sampai cutover
```

Selama masa transisi, Laravel tetap aplikasi harian sekolah. Website baru dibangun dan diuji sampai seluruh alur V1 lulus. Cutover dilakukan sekali, setelah website baru diterima, bukan per role dan bukan per alur. Guru, kepala, dan admin tidak memakai dua aplikasi tulis secara bersamaan di produksi. Sampai cutover, data uji website baru memakai database development, atau salinan, supaya data sekolah yang sedang dipakai Laravel tidak tertimpa.

## Capability map V1

Peta ini masih menunggu review. Spec modul belum ditulis.

| Module id | Tanggung jawab | Tergantung pada |
|---|---|---|
| identity | Login username, cookie JWT, logout, role, reset password | — |
| school-setup | Data sekolah, tahun ajaran, kelas | identity |
| users | Kelola pengguna, assign kelas guru, setujui reset | identity, school-setup |
| tema | Tema, subtema, ajuan | identity, school-setup |
| rpp | Draft otomatis, isi, ajukan, hapus, PDF | tema, users |
| laporan | Isi laporan, unggah/hapus foto | rpp |
| validasi | Setujui/kembalikan tema, RPP, laporan | tema, rpp, laporan |
| monitoring | Progress RPP per guru, target 17 minggu | rpp, users |
| notifications | Daftar notifikasi in-app, tandai baca | identity |
| web-app | Shell website, menu per role, layar tiap modul | semua modul API |

Build order: identity → school-setup → users → tema → rpp → laporan → validasi → monitoring → notifications → web-app

Catatan urutan: setiap modul API dikerjakan lebih dulu dan diuji lewat HTTP. Layar website modul itu menyusul sebelum modul API berikutnya, supaya website bisa dicoba bertahap. `web-app` di akhir menutup shell, menu per role, dan perapihan.

Android tidak masuk peta V1. Setelah website V1 dipakai, Android menjadi inisiatif terpisah di atas API yang sama.

## Struktur folder yang dituju

```
api/                 Fastify + TypeScript
  src/
  tests/
web/                 Vite + React + TypeScript
  src/
  tests/
docs/superpowers/specs/
spec/                capability map + spec per modul, setelah disetujui
app/, resources/     Laravel lama, tetap sampai cutover
```

Perintah nanti (setelah scaffold, belum dijalankan sekarang):

```
# api
npm --prefix api run dev
npm --prefix api test
npm --prefix api run build

# web
npm --prefix web run dev
npm --prefix web test
npm --prefix web run build
```

## Testing

- API: tes HTTP per modul, termasuk login gagal, role salah, dan status dokumen salah.
- Password: tes akun hash Laravel `$2y$` bisa login.
- Web: tes alur login dan satu alur inti per role setelah layar modul ada.
- Jangan klaim selesai tanpa tes yang relevan lulus.

## Success criteria V1

- User lama login di website baru dengan username/password yang sama.
- Admin, kepala, dan guru melihat menu sesuai role.
- Alur tema → RPP → laporan → validasi → PDF bisa diselesaikan di website baru.
- Foto laporan bisa diunggah dan dihapus.
- Laravel masih bisa dinyalakan sampai cutover; data MySQL sekolah yang sedang dipakai Laravel tidak rusak.
- Website baru bisa dijalankan di lingkungan development dan lulus uji alur V1.
- Tidak ada layar Android di V1.

## Out of scope (ditunda)

- Android / React Native — klien kedua, setelah website V1.
- iOS.
- Web Push dan PWA.
- FCM.
- Drop tabel `siswa` dan sisa schema lama.
- Redesain visual besar.
- Mematikan Laravel.

## Open questions

Tidak ada pertanyaan produk yang tersisa untuk mulai spec `identity`, selama peta modul dan design ini disetujui.

Panggilan builder di atas (cookie JWT, Fastify, Vite React, SQL tanpa ORM, Web Push ditunda) bisa dikoreksi saat review.
