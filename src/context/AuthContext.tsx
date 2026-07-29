/* eslint-disable react-refresh/only-export-components */
import * as React from "react"

import { getStoredToken, setStoredToken, setUnauthorizedHandler } from "@/lib/apiClient"
import { authApi } from "@/lib/api/auth"
import type { AuthUser, LoginPayload } from "@/lib/api/auth"
import { disconnectEcho } from "@/lib/echoClient"

type AuthStatus = "authenticated" | "guest"

interface AuthState {
  status: AuthStatus
  user: AuthUser | null
}

interface AuthContextValue extends AuthState {
  login: (payload: LoginPayload) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

function getInitialState(): AuthState {
  return getStoredToken() ? { status: "authenticated", user: null } : { status: "guest", user: null }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AuthState>(getInitialState)

  const clearSession = React.useCallback(() => {
    setStoredToken(null)
    disconnectEcho()
    setState({ status: "guest", user: null })
  }, [])

  React.useEffect(() => {
    setUnauthorizedHandler(clearSession)
    return () => setUnauthorizedHandler(null)
  }, [clearSession])

  // A stored token survives a page refresh, but the in-memory `user` doesn't
  // (getInitialState() has no session payload to read it from) — fetch it
  // once so the UI isn't stuck showing a placeholder identity. A 401 here is
  // handled by the unauthorized handler above (clears the stale token).
  React.useEffect(() => {
    if (state.status !== "authenticated" || state.user !== null) return
    let cancelled = false
    authApi
      .me()
      .then((user) => { if (!cancelled) setState((prev) => (prev.status === "authenticated" ? { ...prev, user } : prev)) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [state.status, state.user])

  const login = React.useCallback(async (payload: LoginPayload) => {
    const session = await authApi.login(payload)
    setStoredToken(session.token)
    setState({ status: "authenticated", user: session.user })
  }, [])

  const logout = React.useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      // Best-effort revoke; the local session is cleared regardless.
    } finally {
      clearSession()
    }
  }, [clearSession])

  const value = React.useMemo<AuthContextValue>(
    () => ({ ...state, login, logout }),
    [state, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext)
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return ctx
}
