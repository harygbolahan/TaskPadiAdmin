import { apiRequest, apiRequestPaginated } from "@/lib/apiClient"
import type { PageInfo } from "@/lib/api/worker"

export type TaskType =
  | "INSTAGRAM_FOLLOW"
  | "INSTAGRAM_LIKE"
  | "TIKTOK_FOLLOW"
  | "TELEGRAM_JOIN"
  | "YOUTUBE_SUBSCRIBE"
  | "WEBSITE_VISIT"
  | "APP_DOWNLOAD"
  | "POLL_VOTE"
  | "SURVEY"

export type TaskStatus = "DRAFT" | "SCHEDULED" | "LIVE" | "PAUSED" | "SLOTS_EXHAUSTED" | "EXPIRED" | "COMPLETED" | "CANCELLED"

export interface Money {
  kobo: number
  formatted: string
  currency: string
}

export interface TaskListItem {
  uuid: string
  type: TaskType
  title: string
  instructions: string
  target_url: string
  status: TaskStatus
  reward: Money
  reward_amount: Money
  total_slots: number
  slots_taken: number
  slots_remaining: number
  filled_slots: number
  max_per_worker: number
  max_submissions_per_worker: number
  published_at: string | null
  expires_at: string | null
  created_at: string | null
  category?: { uuid: string; name: string }
  creator?: { uuid: string; name: string } | null
}

export type TaskDetail = TaskListItem

export interface TaskCategoryOption {
  uuid: string
  name: string
  slug: string
  icon: string | null
  sort_order: number
  is_active: boolean
  task_count: number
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

function buildQuery(params: Record<string, any>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value))
  }
  const suffix = query.toString()
  return suffix ? `?${suffix}` : ""
}

export interface ListTasksParams {
  search?: string
  status?: TaskStatus
  type?: TaskType
  category_uuid?: string
  published_from?: string
  published_to?: string
  expires_from?: string
  expires_to?: string
  fill_rate_min?: number
  fill_rate_max?: number
  sort?: string
  page?: number
  per_page?: number
}

async function list(params: ListTasksParams = {}): Promise<{ data: TaskListItem[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<TaskListItem[]>(`/admin/tasks${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

function show(uuid: string): Promise<TaskDetail> {
  return apiRequest<TaskDetail>(`/admin/tasks/${uuid}`)
}

export interface CreateTaskPayload {
  category_uuid?: string
  type: TaskType
  title: string
  instructions: string
  target_url?: string
  reward_kobo?: number
  reward_amount_kobo?: number
  total_slots: number
  max_per_worker?: number
  max_submissions_per_worker?: number
  expires_at?: string
}

function create(payload: CreateTaskPayload): Promise<TaskDetail> {
  return apiRequest<TaskDetail>("/admin/tasks", { method: "POST", body: payload })
}

export interface UpdateTaskPayload {
  title?: string
  instructions?: string
  target_url?: string
  reward_kobo?: number
  total_slots?: number
  max_per_worker?: number
  expires_at?: string
}

function update(uuid: string, payload: UpdateTaskPayload): Promise<TaskDetail> {
  return apiRequest<TaskDetail>(`/admin/tasks/${uuid}`, { method: "PUT", body: payload })
}

function publish(uuid: string): Promise<TaskDetail> {
  return apiRequest<TaskDetail>(`/admin/tasks/${uuid}/publish`, { method: "POST" })
}

function pause(uuid: string): Promise<TaskDetail> {
  return apiRequest<TaskDetail>(`/admin/tasks/${uuid}/pause`, { method: "POST" })
}

function resume(uuid: string): Promise<TaskDetail> {
  return apiRequest<TaskDetail>(`/admin/tasks/${uuid}/resume`, { method: "POST" })
}

function cancel(uuid: string): Promise<TaskDetail> {
  return apiRequest<TaskDetail>(`/admin/tasks/${uuid}/cancel`, { method: "POST" })
}

function duplicate(uuid: string): Promise<TaskDetail> {
  return apiRequest<TaskDetail>(`/admin/tasks/${uuid}/duplicate`, { method: "POST" })
}

function extendExpiry(uuid: string, expiresAt: string): Promise<TaskDetail> {
  return apiRequest<TaskDetail>(`/admin/tasks/${uuid}/extend-expiry`, { method: "POST", body: { expires_at: expiresAt } })
}

function raiseSlots(uuid: string, totalSlots: number): Promise<TaskDetail> {
  return apiRequest<TaskDetail>(`/admin/tasks/${uuid}/raise-slots`, { method: "POST", body: { total_slots: totalSlots } })
}

export const taskApi = {
  list,
  show,
  create,
  update,
  publish,
  pause,
  resume,
  cancel,
  duplicate,
  extendExpiry,
  raiseSlots,
}
