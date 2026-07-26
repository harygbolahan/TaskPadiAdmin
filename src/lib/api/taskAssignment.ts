import { apiRequestPaginated } from "@/lib/apiClient"
import type { PageInfo } from "@/lib/api/worker"

export type AssignmentStatus = "ACTIVE" | "SUBMITTED" | "COMPLETED" | "EXPIRED" | "ABANDONED" | "REJECTED_FINAL"

export interface TaskAssignmentListItem {
  uuid: string
  task: { uuid: string; title: string; reward_amount?: { formatted: string } }
  worker: { uuid: string; name: string; email?: string; username?: string }
  status: AssignmentStatus
  attempts_used: number
  accepted_at: string | null
  expires_at: string | null
  submitted_at: string | null
  completed_at: string | null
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

export interface ListTaskAssignmentsParams {
  worker_uuid?: string
  task_uuid?: string
  status?: AssignmentStatus
  accepted_from?: string
  accepted_to?: string
  sort?: string
  page?: number
  per_page?: number
}

async function list(params: ListTaskAssignmentsParams = {}): Promise<{ data: TaskAssignmentListItem[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<TaskAssignmentListItem[]>(`/admin/task-assignments${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

export const taskAssignmentApi = { list }
