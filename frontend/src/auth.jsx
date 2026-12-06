import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, tokenStore } from './api'

const AuthContext = createContext(null)
const EMAIL_KEY = 'coldstart_email'

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => tokenStore.get())
  const [email, setEmail] = useState(() => localStorage.getItem(EMAIL_KEY) || '')

  const finish = useCallback((res) => {
    tokenStore.set(res.token)
    localStorage.setItem(EMAIL_KEY, res.email)
    setToken(res.token)
    setEmail(res.email)
  }, [])

  const logout = useCallback(() => {
    tokenStore.clear()
    localStorage.removeItem(EMAIL_KEY)
    setToken(null)
    setEmail('')
  }, [])

  useEffect(() => {
    window.addEventListener('auth:expired', logout)
    return () => window.removeEventListener('auth:expired', logout)
  }, [logout])

  const value = useMemo(
    () => ({
      token,
      email,
      isAuthed: Boolean(token),
      isGuest: email === 'Guest',
      login: async (e, p) => finish(await api.login(e, p)),
      signup: async (e, p) => finish(await api.signup(e, p)),
      guest: async () => finish(await api.guest()),
      logout,
    }),
    [token, email, finish, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}