import { apiRequest, apiRequestPaginated } from "@/lib/apiClient"
import type { PageInfo } from "@/lib/api/worker"

export type LedgerAccountType = "WORKER_PENDING" | "WORKER_AVAILABLE" | "WORKER_BONUS" | "SYSTEM"

export interface LedgerAccountItem {
  uuid: string
  code: string | null
  type: LedgerAccountType
  currency: string
  owner: { uuid: string; full_name: string } | null
}

export interface LedgerEntryItem {
  uuid: string
  amount_kobo: number
  balance_after_kobo: number | null
  transaction: {
    uuid: string
    type: string
    description: string | null
    reference_type: string | null
    reference_id: number | null
  }
  created_at: string | null
}

export interface LedgerReconciliation {
  balanced: boolean
  drift: unknown[]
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

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value))
  }
  const suffix = query.toString()
  return suffix ? `?${suffix}` : ""
}

export interface ListLedgerAccountsParams {
  type?: LedgerAccountType
  worker_uuid?: string
  sort?: string
  page?: number
  per_page?: number
}

async function accounts(params: ListLedgerAccountsParams = {}): Promise<{ data: LedgerAccountItem[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<LedgerAccountItem[]>(`/admin/ledger/accounts${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

async function entries(accountUuid: string, page = 1): Promise<{ data: LedgerEntryItem[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<LedgerEntryItem[]>(`/admin/ledger/accounts/${accountUuid}/entries${buildQuery({ page })}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

function reconciliation(): Promise<LedgerReconciliation> {
  return apiRequest<LedgerReconciliation>(`/admin/ledger/reconciliation`)
}

export const ledgerApi = { accounts, entries, reconciliation }
