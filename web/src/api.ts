export type AuthUser = {
  id: number
  name: string
  username: string
  role: 'admin' | 'kepala' | 'guru'
}

async function parseJson(response: Response) {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data?.error?.message ?? 'Terjadi kesalahan.')
  }
  return data
}

export async function api(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers)
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const response = await fetch(path, { ...options, headers, credentials: 'include' })
  if (path.endsWith('/pdf')) {
    if (!response.ok) throw new Error('PDF belum bisa dicetak.')
    return response.blob()
  }
  return parseJson(response)
}

export async function login(username: string, password: string, remember = false): Promise<AuthUser> {
  const data = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password, remember }) })
  return data.user as AuthUser
}

export async function me(): Promise<AuthUser | null> {
  const response = await fetch('/api/auth/me', { credentials: 'include' })
  if (response.status === 401) return null
  const data = await parseJson(response)
  return data.user as AuthUser
}

export async function logout(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
}

export async function requestPasswordReset(username: string, passwordBaru: string): Promise<string> {
  const data = await api('/api/auth/password-reset-request', {
    method: 'POST',
    body: JSON.stringify({ username, password_baru: passwordBaru }),
  })
  return String(data.code)
}
