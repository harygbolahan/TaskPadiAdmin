import { apiRequest, apiRequestPaginated } from "@/lib/apiClient"

export interface Permission {
  id: string | number
  uuid?: string
  code: string
  name: string
  description?: string | null
  group?: string | null
}

export interface Role {
  id: string | number
  uuid?: string
  name: string
  code?: string
  slug?: string
  description?: string | null
  is_system?: boolean
  permissions: Permission[]
  created_at?: string | null
  updated_at?: string | null
}

export interface PageInfo {
  perPage: number
  count: number
  total: number
  currentPage: number
  lastPage: number
}


async function listRoles(): Promise<Role[]> {
  const result = await apiRequestPaginated<Role[]>(`/admin/roles`)
  return result.data
}

async function listPermissions(): Promise<Permission[]> {
  return apiRequest<Permission[]>(`/admin/permissions`)
}

function createRole(payload: { name: string; code?: string; slug?: string; description?: string; permission_ids?: (string | number)[] }): Promise<Role> {
  return apiRequest<Role>(`/admin/roles`, { method: "POST", body: payload })
}

function updateRole(id: string | number, payload: { name?: string; description?: string }): Promise<Role> {
  return apiRequest<Role>(`/admin/roles/${id}`, { method: "PUT", body: payload })
}

function deleteRole(id: string | number): Promise<{ deleted: boolean }> {
  return apiRequest<{ deleted: boolean }>(`/admin/roles/${id}`, { method: "DELETE" })
}

function assignPermissions(roleId: string | number, permissionIds: (string | number)[]): Promise<Role> {
  return apiRequest<Role>(`/admin/roles/${roleId}/permissions`, {
    method: "PUT",
    body: { permission_ids: permissionIds },
  })
}

export const rolesPermissionsApi = {
  listRoles,
  listPermissions,
  createRole,
  updateRole,
  deleteRole,
  assignPermissions,
}
