import { apiRequestPaginated } from "@/lib/apiClient"

export interface ActivityLogListItem {
  id: string | number
  uuid?: string
  event: string
  causer_type?: string | null
  causer_id?: string | number | null
  properties?: Record<string, unknown> | null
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

export interface ListActivityLogsParams {
  event?: string
  page?: number
  per_page?: number
  sort?: string
}

function buildQuery(params: Record<string, any>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value))
  }
  const suffix = query.toString()
  return suffix ? `?${suffix}` : ""
}

async function list(params: ListActivityLogsParams = {}): Promise<{ data: ActivityLogListItem[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<ActivityLogListItem[]>(`/admin/activity-logs${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

export const activityLogApi = { list }
