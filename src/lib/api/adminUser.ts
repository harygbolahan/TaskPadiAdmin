import { apiRequest } from "@/lib/apiClient"

/** Fixed, backend-enforced invitable role set (`InviteAdminAction::INVITABLE_ROLES`). There is no roles CRUD API — these are the only 4 admin roles that exist. */
export const ADMIN_ROLES = ["admin", "support_admin", "finance_admin", "super_admin"] as const
export type AdminRole = (typeof ADMIN_ROLES)[number]

export interface AdminUser {
  uuid: string
  full_name: string
  email: string
  role: string
  /** Also holds the `worker` role — can sign in to the worker app with the same account. */
  is_worker: boolean
  status: string
  two_factor_enabled: boolean
  last_login_at: string | null
  created_at: string | null
}

export interface CreateAdminInput {
  first_name: string
  last_name: string
  email: string
  role: AdminRole
}

function list(): Promise<AdminUser[]> {
  return apiRequest<AdminUser[]>("/admin/admins")
}

/**
 * No password field — the backend creates the account with an unusable random password and emails a password-reset link so the invitee sets their own.
 * If the email already belongs to an active worker, that account gets the admin role alongside `worker` instead (`promoted: true`) and keeps its password.
 */
function create(payload: CreateAdminInput): Promise<{ uuid: string; promoted: boolean }> {
  return apiRequest<{ uuid: string; promoted: boolean }>("/admin/admins", { method: "POST", body: payload })
}

function assignRole(uuid: string, role: AdminRole): Promise<{ uuid: string; role: string }> {
  return apiRequest<{ uuid: string; role: string }>(`/admin/admins/${uuid}/assign-role`, {
    method: "POST",
    body: { role },
  })
}

function deactivate(uuid: string): Promise<{ uuid: string; status: string }> {
  return apiRequest<{ uuid: string; status: string }>(`/admin/admins/${uuid}/deactivate`, { method: "POST" })
}

export const adminUserApi = { list, create, assignRole, deactivate }
