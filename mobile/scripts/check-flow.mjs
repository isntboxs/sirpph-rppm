const API = process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:3001'

async function login(username, password) {
  const response = await fetch(`${API}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  const data = await response.json()
  if (!response.ok || !data.token) throw new Error(`login ${username} failed`)
  return data
}

async function get(token, path) {
  const response = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } })
  if (!response.ok) throw new Error(`${path} -> ${response.status}`)
  return response
}

const guru = await login('guru_a', 'guru123')
await get(guru.token, '/api/auth/me')
await get(guru.token, '/api/beranda')
await get(guru.token, '/api/tema')
await get(guru.token, '/api/rpp')
await get(guru.token, '/api/laporan')
await get(guru.token, '/api/notifications')
const pdf = await get(guru.token, '/api/rpp/69/pdf')
const pdfBytes = Buffer.from(await pdf.arrayBuffer())
if (pdfBytes.subarray(0, 4).toString() !== '%PDF') throw new Error('PDF header missing')

const kepala = await login('kepala', 'kepala123')
await get(kepala.token, '/api/validasi/tema')
await get(kepala.token, '/api/validasi/rpp')
await get(kepala.token, '/api/validasi/laporan')
await get(kepala.token, '/api/monitoring')
await get(kepala.token, '/api/rpp/69')

const admin = await login('admin', 'admin123')
await get(admin.token, '/api/tema')
await get(admin.token, '/api/rpp')
await get(admin.token, '/api/notifications')

console.log('mobile API flow ok')
