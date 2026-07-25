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

function create(payload: CreateTaskCategoryPayload): Promise<{ uuid: string }> {
  return apiRequest<{ uuid: string }>("/admin/task-categories", { method: "POST", body: payload })
}

export interface UpdateTaskCategoryPayload {
  name?: string
  slug?: string
  icon?: string | null
  sort_order?: number
  is_active?: boolean
}

function update(uuid: string, payload: UpdateTaskCategoryPayload): Promise<{ uuid: string }> {
  return apiRequest<{ uuid: string }>(`/admin/task-categories/${uuid}`, { method: "PUT", body: payload })
}

function deactivate(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/task-categories/${uuid}/deactivate`, { method: "POST" })
}

export const taskCategoryApi = {
  list,
  create,
  update,
  deactivate,
}
