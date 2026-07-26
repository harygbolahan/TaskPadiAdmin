import { apiRequest } from "@/lib/apiClient"
import type { Role } from "./rolesPermissions"

export interface AdminUser {
  id: string | number
  uuid?: string
  email: string
  first_name: string
  last_name: string
  roles: Role[]
  status?: string
  last_login_at?: string | null
  created_at?: string | null
}

export interface CreateAdminInput {
  email: string
  first_name: string
  last_name: string
  password?: string
  role_ids?: (number | string)[]
}

function list(): Promise<AdminUser[]> {
  return apiRequest<AdminUser[]>("/admin/admins")
}

function create(payload: CreateAdminInput): Promise<AdminUser> {
  return apiRequest<AdminUser>("/admin/admins", { method: "POST", body: payload })
}

function deactivate(id: string | number): Promise<{ id: string | number }> {
  return apiRequest<{ id: string | number }>(`/admin/admins/${id}/deactivate`, { method: "POST" })
}

export const adminUserApi = { list, create, deactivate }
