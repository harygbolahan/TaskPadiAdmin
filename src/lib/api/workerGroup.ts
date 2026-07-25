import { apiRequest } from "@/lib/apiClient"

export interface WorkerGroup {
  uuid: string
  name: string
  description: string | null
  multiplier: number
  min_tasks_required: number
  xp_bonus: number
  is_active: boolean
  member_count: number
  created_at: string | null
}

function list(): Promise<WorkerGroup[]> {
  return apiRequest<WorkerGroup[]>("/admin/worker-groups")
}

export interface CreateWorkerGroupPayload {
  name: string
  description?: string | null
  multiplier?: number
  min_tasks_required?: number
  xp_bonus?: number
}

function create(payload: CreateWorkerGroupPayload): Promise<{ uuid: string }> {
  return apiRequest<{ uuid: string }>("/admin/worker-groups", { method: "POST", body: payload })
}

export interface UpdateWorkerGroupPayload {
  name?: string
  description?: string | null
  multiplier?: number
  min_tasks_required?: number
  xp_bonus?: number
  is_active?: boolean
}

function update(uuid: string, payload: UpdateWorkerGroupPayload): Promise<{ uuid: string }> {
  return apiRequest<{ uuid: string }>(`/admin/worker-groups/${uuid}`, { method: "PUT", body: payload })
}

function deactivate(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/worker-groups/${uuid}/deactivate`, { method: "POST" })
}

function addMember(uuid: string, workerUuid: string): Promise<{ uuid: string; member_count: number }> {
  return apiRequest<{ uuid: string; member_count: number }>(`/admin/worker-groups/${uuid}/members`, {
    method: "POST",
    body: { worker_uuid: workerUuid },
  })
}

function removeMember(uuid: string, workerUuid: string): Promise<{ uuid: string; member_count: number }> {
  return apiRequest<{ uuid: string; member_count: number }>(`/admin/worker-groups/${uuid}/members/${workerUuid}`, {
    method: "DELETE",
  })
}

export const workerGroupApi = {
  list,
  create,
  update,
  deactivate,
  addMember,
  removeMember,
}
