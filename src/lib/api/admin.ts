import { apiRequest, apiRequestPaginated } from "@/lib/apiClient"

export type AdminRole = "support_admin" | "finance_admin" | "admin" | "super_admin"
export type AdminStatus = "ACTIVE" | "SUSPENDED" | "BANNED" | "PENDING_DELETION"

export interface AdminListItem {
  uuid: string
  full_name: string
  email: string
  role: string | null
  status: AdminStatus
  two_factor_enabled: boolean
  last_login_at: string | null
  created_at: string | null
}

export interface RoleMatrixEntry {
  role: string
  permissions: string[]
}

export interface PageInfo {
  perPage: number
  count: number
  total: number
  currentPage: number
  lastPage: number
}

function extractPageInfo(meta: Record<string, unknown>): PageInfo | null {
  const pagination = meta.pagination as Record<string, unknown> | undefined
  if (!pagination) return null
  return {
    perPage: pagination.per_page as number,
    count: pagination.count as number,
    total: pagination.total as number,
    currentPage: pagination.current_page as number,
    lastPage: pagination.last_page as number,
  }
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value))
  }
  const suffix = query.toString()
  return suffix ? `?${suffix}` : ""
}

async function list(params: { page?: number; per_page?: number } = {}): Promise<{ data: AdminListItem[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<AdminListItem[]>(`/admin/admins${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

function invite(input: { first_name: string; last_name: string; email: string; role: AdminRole }): Promise<{ uuid: string }> {
  return apiRequest<{ uuid: string }>("/admin/admins", { method: "POST", body: input })
}

function roleMatrix(): Promise<RoleMatrixEntry[]> {
  return apiRequest<RoleMatrixEntry[]>("/admin/admins/role-matrix")
}

function assignRole(uuid: string, role: AdminRole): Promise<{ uuid: string; role: string }> {
  return apiRequest<{ uuid: string; role: string }>(`/admin/admins/${uuid}/assign-role`, { method: "POST", body: { role } })
}

function deactivate(uuid: string): Promise<{ uuid: string; status: AdminStatus }> {
  return apiRequest<{ uuid: string; status: AdminStatus }>(`/admin/admins/${uuid}/deactivate`, { method: "POST" })
}

function updateRolePermissions(role: string, permissions: string[]): Promise<RoleMatrixEntry> {
  return apiRequest<RoleMatrixEntry>(`/admin/admins/roles/${role}/permissions`, { method: "PUT", body: { permissions } })
}

export const adminApi = { list, invite, roleMatrix, assignRole, deactivate, updateRolePermissions }
