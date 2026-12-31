import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import { login as apiLogin, logout as apiLogout, me, setAuthToken, type AuthUser } from './api'

const TOKEN_KEY = 'sipenaqi_token'

async function readToken() {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(TOKEN_KEY) ?? null
  return SecureStore.getItemAsync(TOKEN_KEY)
}

async function writeToken(token: string | null) {
  if (Platform.OS === 'web') {
    if (token) globalThis.localStorage?.setItem(TOKEN_KEY, token)
    else globalThis.localStorage?.removeItem(TOKEN_KEY)
    return
  }
  if (token) await SecureStore.setItemAsync(TOKEN_KEY, token)
  else await SecureStore.deleteItemAsync(TOKEN_KEY)
}

type Session = {
  user: AuthUser | null
  ready: boolean
  signIn: (username: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const SessionContext = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    ;(async () => {
      const token = await readToken()
      if (token) {
        setAuthToken(token)
        setUser(await me())
      }
      setReady(true)
    })().catch(() => setReady(true))
  }, [])

  const value = useMemo<Session>(() => ({
    user,
    ready,
    signIn: async (username, password) => {
      const result = await apiLogin(username, password)
      await writeToken(result.token)
      setAuthToken(result.token)
      setUser(result.user)
    },
    signOut: async () => {
      await apiLogout()
      await writeToken(null)
      setAuthToken(null)
      setUser(null)
    },
  }), [user, ready])

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const value = useContext(SessionContext)
  if (!value) throw new Error('SessionProvider missing')
  return value
}
