import { apiRequest, apiRequestPaginated } from "@/lib/apiClient"

export interface AuditLogActor {
  uuid: string
  full_name: string
}

export interface AuditLogEntry {
  uuid: string
  actor_type: string
  actor: AuditLogActor | null
  action: string
  auditable_type: string
  auditable_id: number
  changes: Record<string, unknown> | unknown[] | null
  context: Record<string, unknown> | unknown[] | null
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

export interface ListAuditLogsParams {
  actor_uuid?: string
  action_prefix?: string
  auditable_type?: string
  auditable_uuid?: string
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

async function list(params: ListAuditLogsParams = {}): Promise<{ data: AuditLogEntry[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<AuditLogEntry[]>(`/admin/audit-logs${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

function show(uuid: string): Promise<AuditLogEntry> {
  return apiRequest<AuditLogEntry>(`/admin/audit-logs/${uuid}`)
}

export const auditLogApi = { list, show }
