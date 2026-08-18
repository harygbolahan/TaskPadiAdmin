import { apiRequest } from "@/lib/apiClient"

export interface TaskCategory {
  uuid: string
  name: string
  slug: string
  icon: string | null
  sort_order: number
  is_active: boolean
  task_count: number
}

function list(): Promise<TaskCategory[]> {
  return apiRequest<TaskCategory[]>("/admin/task-categories")
}

export interface CreateTaskCategoryPayload {
  name: string
  slug: string
  icon?: string | null
  sort_order?: number
}

function create(payload: CreateTaskCategoryPayload): Promise<TaskCategory> {
  return apiRequest<TaskCategory>("/admin/task-categories", { method: "POST", body: payload })
}

export interface UpdateTaskCategoryPayload {
  name?: string
  slug?: string
  icon?: string | null
  sort_order?: number
  is_active?: boolean
}

function update(uuid: string, payload: UpdateTaskCategoryPayload): Promise<TaskCategory> {
  return apiRequest<TaskCategory>(`/admin/task-categories/${uuid}`, { method: "PUT", body: payload })
}

function disable(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/task-categories/${uuid}/deactivate`, { method: "POST" })
}

function enable(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/task-categories/${uuid}/activate`, { method: "POST" })
}

function remove(uuid: string): Promise<void> {
  return apiRequest<void>(`/admin/task-categories/${uuid}/delete`, { method: "POST" })
}

export const taskCategoryApi = {
  list,
  create,
  update,
  disable,
  enable,
  delete: remove,
}
