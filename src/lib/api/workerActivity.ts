import { apiRequestPaginated } from "@/lib/apiClient"

export interface WorkerActivityWorker {
  uuid: string
  full_name: string
}

export type WorkerActivityType =
  | "level_up"
  | "xp_granted"
  | "badge_unlocked"
  | "milestone_reached"
  | "withdrawal_requested"
  | "joined_platform"

export interface WorkerActivityEvent {
  uuid: string
  worker: WorkerActivityWorker | null
  type: WorkerActivityType | string
  payload: Record<string, unknown> | null
  created_at: string | null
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

export interface ListWorkerActivityParams {
  worker_uuid?: string
  type?: string
  date_from?: string
  date_to?: string
  page?: number
  per_page?: number
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value))
  }
  const suffix = query.toString()
  return suffix ? `?${suffix}` : ""
}

async function list(params: ListWorkerActivityParams = {}): Promise<{ data: WorkerActivityEvent[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<WorkerActivityEvent[]>(`/admin/worker-activity${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

export const workerActivityApi = { list }
