# Capability Map: Migrasi SIPENAQI ke JavaScript — V1 website komputer

Status: approved  
User meminta build dijalankan sesuai design 2026-12-30.

| Module id | Responsibility | Depends on |
|---|---|---|
| identity | Login username, cookie JWT, logout, role, reset password | — |
| school-setup | Data sekolah, tahun ajaran, kelas | identity |
| users | Kelola pengguna admin, assign kelas guru, setujui reset | identity, school-setup |
| tema | Tema, subtema, ajuan validasi | identity, school-setup |
| rpp | Draft otomatis, isi, ajukan, hapus, PDF | tema, users |
| laporan | Isi laporan, unggah/hapus foto | rpp |
| validasi | Setujui atau kembalikan tema, RPP, laporan | tema, rpp, laporan |
| monitoring | Progress RPP per guru, target 17 minggu | rpp, users |
| notifications | Daftar notifikasi in-app | identity |
| web-app | Shell website komputer, menu per role, layar tiap modul | semua modul API |

Build order: identity → school-setup → users → tema → rpp → laporan → validasi → monitoring → notifications → web-app

Ditunda: android-app, iOS, Web Push, FCM, modul lama mati.
