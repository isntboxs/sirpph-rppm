# Spec: identity — V1

Status: approved for build (user asked to execute the migration design)

## Objective

Modul `identity` membuat login, sesi, logout, identitas user yang sedang masuk, dan permintaan reset password untuk API JavaScript SIPENAQI.

User: admin, kepala, guru PAUDQu AL-AULIA.

Sukses jika akun lama bisa login dengan username + password yang sama, user nonaktif ditolak, dan cookie httpOnly dipakai website.

## Tech Stack

- Fastify 5 + TypeScript
- `@fastify/mysql`, `@fastify/jwt`, `@fastify/cookie`
- bcrypt untuk hash Laravel `$2y$`
- MySQL 8.4 schema lama, tanpa ubah tabel `users`

## Commands

```
npm --prefix api test
npm --prefix api run dev
npm --prefix api run build
```

## Project Structure

```
api/src/app.ts
api/src/server.ts
api/src/modules/identity/
api/tests/identity.test.ts
```

## Code Style

```typescript
app.post('/api/auth/login', { schema: loginSchema }, async (request, reply) => {
  const user = await findActiveUserByUsername(request.body.username);
  if (!user || !(await verifyLaravelPassword(request.body.password, user.password))) {
    return reply.code(401).send({ error: { code: 'INVALID_CREDENTIALS', message: 'Username atau password salah.' } });
  }
});
```

## Testing Strategy

Tes HTTP Fastify `inject` ke MySQL development. Cakupan: login sukses hash `$2y$`, password salah, user nonaktif, `/me` tanpa cookie, logout, reset password.

## Boundaries

- Always: tes dulu, query parameterized, jangan bocorkan hash password
- Ask first: ubah schema, tambah dependency di luar daftar spec
- Never: commit `.env`, matikan Laravel, tulis token ke localStorage

## API contract

`POST /api/auth/login` body `{ username, password }`
- 200 `{ user: { id, name, username, role } }` + cookie `token` httpOnly
- 401 kredensial salah atau `active != 1`
- 422 field kosong

`POST /api/auth/logout` → 200, cookie dihapus

`GET /api/auth/me` → 200 user, 401 jika belum login

`POST /api/auth/password-reset-request` body `{ username, password_baru }`
- min password 4
- jika user ada: simpan `reset_code` 5 huruf + `reset_password_hash`, notifikasi admin
- response `{ status: true, message, code }` seperti Laravel

## Success Criteria

- Hash Laravel `$2y$` diterima
- Cookie tidak bisa dibaca JS (`HttpOnly`)
- User `active = 0` tidak bisa login
- `/api/auth/me` mengembalikan role

## Out of Scope

- Approve/reject reset (modul `users`)
- Layar kelola pengguna
- Android token header (nanti; cookie dulu)

## Open Questions

Tidak ada.
