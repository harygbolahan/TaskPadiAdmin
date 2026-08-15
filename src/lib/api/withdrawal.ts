import { apiRequest, apiRequestPaginated } from "@/lib/apiClient"
import type { PageInfo } from "@/lib/api/worker"

export type WithdrawalStatus = "PENDING_REVIEW" | "APPROVED" | "PROCESSING" | "PAID" | "FAILED" | "REJECTED" | "REVERSED"
export type RejectionReasonCode = "SUSPECTED_FRAUD" | "ACCOUNT_MISMATCH" | "MANUAL_REVIEW_FAILED" | "WORKER_REQUEST" | "OTHER"
export type PayoutStatus = "INITIATED" | "SENT" | "SETTLED" | "FAILED" | "REVERSED"

export interface Money {
  kobo: number
  formatted: string
  currency: string
}

export interface WithdrawalPayout {
  uuid: string
  attempt_number: number
  status: PayoutStatus
  provider_transfer_ref: string | null
  failure_code: string | null
  raw_response: Record<string, unknown> | null
  settled_at: string | null
}

export interface WithdrawalStatusHistoryEntry {
  from: string | null
  to: string
  at: string | null
}

export interface WithdrawalListItem {
  uuid: string
  amount: Money
  fee: Money
  net_amount: Money
  status: WithdrawalStatus
  worker?: { uuid: string; full_name: string; standing: string | null; risk_score: number | null }
  bank_account?: { uuid: string; account_name: string; masked_number: string }
  reviewed_by: number | null
  reviewed_at: string | null
  rejection_reason_code: string | null
  rejection_note: string | null
  paid_at: string | null
  created_at: string | null
}

export interface WithdrawalDetail extends WithdrawalListItem {
  payouts?: WithdrawalPayout[]
  status_history?: WithdrawalStatusHistoryEntry[]
}

export interface Bank {
  uuid: string
  code: string
  name: string
  slug: string
  is_active: boolean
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

export interface ListWithdrawalsParams {
  status?: WithdrawalStatus | "ALL"
  amount_min?: number
  amount_max?: number
  worker_standing?: string
  risk_score_min?: number
  bank_uuid?: string
  requested_from?: string
  requested_to?: string
  sla_age_hours_min?: number
  sort?: string
  page?: number
  per_page?: number
}

async function list(params: ListWithdrawalsParams = {}): Promise<{ data: WithdrawalListItem[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<WithdrawalListItem[]>(`/admin/withdrawals${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

function show(uuid: string): Promise<WithdrawalDetail> {
  return apiRequest<WithdrawalDetail>(`/admin/withdrawals/${uuid}`)
}

function approve(uuid: string): Promise<WithdrawalDetail> {
  return apiRequest<WithdrawalDetail>(`/admin/withdrawals/${uuid}/approve`, { method: "POST" })
}

function reject(uuid: string, reasonCode: RejectionReasonCode, note?: string): Promise<WithdrawalDetail> {
  return apiRequest<WithdrawalDetail>(`/admin/withdrawals/${uuid}/reject`, {
    method: "POST",
    body: { reason_code: reasonCode, note: note?.trim() || undefined },
  })
}

function retry(uuid: string): Promise<WithdrawalDetail> {
  return apiRequest<WithdrawalDetail>(`/admin/withdrawals/${uuid}/retry`, { method: "POST" })
}

export interface BulkApproveResultItem {
  uuid: string
  status: "approved" | "failed"
  error?: string
}

function bulkApprove(uuids: string[]): Promise<{ results: BulkApproveResultItem[] }> {
  return apiRequest<{ results: BulkApproveResultItem[] }>(`/admin/withdrawals/bulk-approve`, {
    method: "POST",
    body: { uuids },
  })
}

function abandon(uuid: string, reason: string): Promise<WithdrawalDetail> {
  return apiRequest<WithdrawalDetail>(`/admin/withdrawals/${uuid}/abandon`, { method: "POST", body: { reason } })
}

function reconcile(uuid: string, reason: string): Promise<WithdrawalDetail> {
  return apiRequest<WithdrawalDetail>(`/admin/withdrawals/${uuid}/reconcile`, { method: "POST", body: { reason } })
}

function listBanks(): Promise<Bank[]> {
  return apiRequest<Bank[]>(`/admin/banks`)
}

function refreshBanks(): Promise<{ count: number }> {
  return apiRequest<{ count: number }>(`/admin/banks/refresh`, { method: "POST" })
}

function activateBank(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/banks/${uuid}/activate`, { method: "POST" })
}

function deactivateBank(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/banks/${uuid}/deactivate`, { method: "POST" })
}

export const withdrawalApi = { list, show, approve, bulkApprove, reject, retry, abandon, reconcile, listBanks, refreshBanks, activateBank, deactivateBank }
