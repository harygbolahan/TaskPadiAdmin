import React, { useState } from "react"
import { ShieldCheck, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useAuth } from "@/context/AuthContext"
import { ApiError } from "@/lib/apiClient"

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message
  }
  return "Something went wrong. Please try again."
}

export default function LoginPage() {
  const { login } = useAuth()
  const [loginField, setLoginField] = useState("")
  const [password, setPassword] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setIsSubmitting(true)
    try {
      await login({ login: loginField, password })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheck className="size-5" />
          </div>
          <h1 className="font-heading text-lg font-semibold text-foreground">Task Farm Admin</h1>
          <p className="mt-1 text-sm text-muted-foreground">Sign in with your admin credentials</p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase">Email or username</label>
            <input
              type="text"
              autoComplete="username"
              required
              value={loginField}
              disabled={isSubmitting}
              onChange={(e) => setLoginField(e.target.value)}
              className="w-full rounded-xl border-none bg-muted/40 p-2.5 text-foreground placeholder-muted-foreground/60 focus:ring-2 focus:ring-primary/45 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase">Password</label>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              disabled={isSubmitting}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border-none bg-muted/40 p-2.5 text-foreground placeholder-muted-foreground/60 focus:ring-2 focus:ring-primary/45 focus:outline-none"
            />
          </div>

          {error && <p className="text-sm font-semibold text-rose-600">{error}</p>}

          <Button type="submit" disabled={isSubmitting} className="w-full justify-center gap-2 rounded-xl py-2.5">
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Signing in...
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </form>
      </div>
    </div>
  )
}
