import { apiRequest } from "@/lib/apiClient"

export interface RoleMatrixEntry {
  role: string
  permissions: string[]
}

/** `GET /admin/admins/role-matrix` — the only role/permission read endpoint that exists. There is no roles or permissions CRUD API; roles are fixed, seeded Spatie roles. */
function roleMatrix(): Promise<RoleMatrixEntry[]> {
  return apiRequest<RoleMatrixEntry[]>("/admin/admins/role-matrix")
}

/** `PUT /admin/admins/roles/{role}/permissions` — full replace of a role's permission set. `role` is the role name string, not an id. The backend hard-rejects editing `super_admin` (422). */
function updateRolePermissions(role: string, permissions: string[]): Promise<RoleMatrixEntry> {
  return apiRequest<RoleMatrixEntry>(`/admin/admins/roles/${encodeURIComponent(role)}/permissions`, {
    method: "PUT",
    body: { permissions },
  })
}

export const rolesPermissionsApi = {
  roleMatrix,
  updateRolePermissions,
}
