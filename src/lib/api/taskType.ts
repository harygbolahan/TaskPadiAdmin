import { apiRequest } from "@/lib/apiClient"

export interface TaskType {
  uuid: string
  code: string
  name: string
  description: string | null
  icon: string | null
  platform: string | null
  sort_order: number
  is_active: boolean
  task_count: number
}

function list(): Promise<TaskType[]> {
  return apiRequest<TaskType[]>("/admin/task-types")
}

export interface CreateTaskTypePayload {
  code: string
  name: string
  description?: string | null
  icon?: string | null
  platform?: string | null
  sort_order?: number
}

function create(payload: CreateTaskTypePayload): Promise<TaskType> {
  return apiRequest<TaskType>("/admin/task-types", { method: "POST", body: payload })
}

export interface UpdateTaskTypePayload {
  code?: string
  name?: string
  description?: string | null
  icon?: string | null
  platform?: string | null
  sort_order?: number
  is_active?: boolean
}

function update(uuid: string, payload: UpdateTaskTypePayload): Promise<TaskType> {
  return apiRequest<TaskType>(`/admin/task-types/${uuid}`, { method: "PUT", body: payload })
}

function disable(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/task-types/${uuid}/deactivate`, { method: "POST" })
}

function enable(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/task-types/${uuid}/activate`, { method: "POST" })
}

export const taskTypeApi = {
  list,
  create,
  update,
  disable,
  enable,
}
