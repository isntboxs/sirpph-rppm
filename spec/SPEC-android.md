# Spec: SIPENAQI Android — V1

Status: executing from coordinator assignment 31 Dec 2026

## Objective

Aplikasi Android React Native untuk admin, kepala, dan guru PAUDQu AL-AULIA. Memakai API JavaScript yang sama dengan website (`http://127.0.0.1:3001/`). Alur harian: login, tema, validasi, RPP, laporan + foto, monitoring, notifikasi, PDF.

## Tech Stack

- Expo + React Native + TypeScript di `mobile/`
- Auth: JWT dari login, dikirim `Authorization: Bearer`. Cookie website tetap.
- Token disimpan di SecureStore (web fallback untuk uji tanpa emulator)

## Commands

```
npm --prefix mobile start
npm --prefix mobile run android
npm --prefix api test
```

## Project Structure

```
mobile/          Expo Android app
api/             API yang sudah ada; login juga mengembalikan token
```

## Success Criteria

- Tiga role login dengan akun sekolah yang ada
- Guru: tema, RPP, laporan + foto, notifikasi, PDF RPP disetujui
- Kepala: validasi tema/RPP/laporan, monitoring, notifikasi, PDF
- Admin: tema, RPP, notifikasi
- Cookie login website tetap jalan
- Laravel tidak dimatikan; MySQL tidak direset

## Out of Scope

- iOS
- FCM / Web Push native
- Modul mati: siswa, orang tua, RPPH, portofolio, kegiatan, ValidasiRppm
- Cutover Laravel
