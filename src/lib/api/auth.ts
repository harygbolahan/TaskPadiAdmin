import { apiRequest } from "@/lib/apiClient"
import { getDeviceInfo } from "@/lib/device"

export type UserStatus = "ACTIVE" | "SUSPENDED" | "BANNED" | "PENDING_DELETION"

export interface AuthUser {
  uuid: string
  first_name: string
  last_name: string
  email: string
  phone: string | null
  status: UserStatus
  email_verified: boolean
  two_factor_enabled: boolean
  created_at: string | null
}

export interface AuthSession {
  token: string
  token_type: string
  user: AuthUser
}

export interface LoginPayload {
  login: string
  password: string
  totp_code?: string
}

function login(payload: LoginPayload): Promise<AuthSession> {
  return apiRequest<AuthSession>("/admin/auth/login", {
    method: "POST",
    auth: false,
    body: { ...payload, device: getDeviceInfo() },
  })
}

function logout(): Promise<void> {
  return apiRequest<void>("/admin/auth/logout", { method: "POST" })
}

function me(): Promise<AuthUser> {
  return apiRequest<AuthUser>("/admin/me")
}

export const authApi = {
  login,
  logout,
  me,
}
