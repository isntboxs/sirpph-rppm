import { Platform } from 'react-native'

export type AuthUser = {
  id: number
  name: string
  username: string
  role: 'admin' | 'kepala' | 'guru'
}

const fallback = Platform.OS === 'android' ? 'http://10.0.2.2:3001' : 'http://127.0.0.1:3001'
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? fallback).replace(/\/$/, '')

let authToken: string | null = null

export function setAuthToken(token: string | null) {
  authToken = token
}

export function getAuthToken() {
  return authToken
}

export function uploadUrl(path: string) {
  return `${API_URL}/uploads/${path.replace(/^\/+/, '')}`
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
  if (authToken) headers.set('Authorization', `Bearer ${authToken}`)
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const response = await fetch(`${API_URL}${path}`, { ...options, headers })
  if (path.endsWith('/pdf')) {
    if (!response.ok) throw new Error('PDF belum bisa dicetak.')
    return response
  }
  return parseJson(response)
}

export async function login(username: string, password: string): Promise<{ user: AuthUser; token: string }> {
  const data = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password, remember: true }),
  })
  if (!data.token) throw new Error('Server tidak mengirim token login.')
  return { user: data.user as AuthUser, token: String(data.token) }
}

export async function me(): Promise<AuthUser | null> {
  try {
    const data = await api('/api/auth/me')
    return data.user as AuthUser
  } catch {
    return null
  }
}

export async function logout(): Promise<void> {
  await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined)
}
