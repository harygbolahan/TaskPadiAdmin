import { apiRequest, apiRequestPaginated, getStoredToken } from "@/lib/apiClient"
import type { PageInfo } from "@/lib/api/worker"

export type SubmissionStatus = "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "AUTO_REJECTED" | "CANCELLED"

export type ProofKind = "SCREENSHOT" | "TEXT" | "URL"

export type RejectionReasonCode = "PROOF_UNREADABLE" | "ACTION_NOT_PERFORMED" | "WRONG_ACCOUNT" | "DUPLICATE_PROOF" | "OTHER"

export interface Money {
  kobo: number
  formatted: string
  currency: string
}

export interface SubmissionProofItem {
  uuid: string
  kind: ProofKind
  has_screenshot: boolean
  text_value: string | null
  url_value: string | null
}

export interface SubmissionFlag {
  rule_code: string
  context: Record<string, unknown> | null
}

export interface SubmissionListItem {
  uuid: string
  attempt_number: number
  status: SubmissionStatus
  submitted_at: string | null
  reviewed_at: string | null
  review_sla_at: string | null
  reward_posted?: Money
  task?: { uuid: string; title: string; type?: string; reward_amount?: Money; instructions?: string }
  worker?: { uuid: string; name: string; email?: string }
  flags: SubmissionFlag[]
  is_flagged?: boolean
}

export interface SubmissionDetail extends SubmissionListItem {
  proofs?: SubmissionProofItem[]
  proof_items?: SubmissionProofItem[]
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "https://taskfarm.bitrahq.com/api/v1"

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

export interface ListSubmissionsParams {
  status?: SubmissionStatus | "ALL"
  task_uuid?: string
  worker_uuid?: string
  attempt_number?: number
  submitted_from?: string
  submitted_to?: string
  sla_breached_only?: boolean
  sla_breached?: boolean
  flagged_only?: boolean
  flagged?: boolean
  sort?: string
  page?: number
  per_page?: number
}

async function list(params: ListSubmissionsParams = {}): Promise<{ data: SubmissionListItem[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<SubmissionListItem[]>(`/admin/submissions${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

function show(uuid: string): Promise<SubmissionDetail> {
  return apiRequest<SubmissionDetail>(`/admin/submissions/${uuid}`)
}

function proofUrl(submissionUuid: string, proofUuid: string): string {
  return `${API_BASE_URL}/admin/submissions/${submissionUuid}/proofs/${proofUuid}`
}

async function fetchProofBlob(submissionUuid: string, proofUuid: string): Promise<string> {
  const token = getStoredToken()
  const response = await fetch(proofUrl(submissionUuid, proofUuid), {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
  if (!response.ok) throw new Error("Failed to load proof image.")
  const blob = await response.blob()
  return URL.createObjectURL(blob)
}

function claim(uuid: string): Promise<{ claimed: boolean }> {
  return apiRequest<{ claimed: boolean }>(`/admin/submissions/${uuid}/claim`, { method: "POST" })
}

function approve(uuid: string): Promise<SubmissionDetail> {
  return apiRequest<SubmissionDetail>(`/admin/submissions/${uuid}/approve`, { method: "POST" })
}

export interface RejectPayload {
  rejection_reason_code?: RejectionReasonCode
  reason_code?: RejectionReasonCode
  review_note?: string
  note?: string
}

function reject(uuid: string, payload: RejectPayload | RejectionReasonCode, note?: string): Promise<SubmissionDetail> {
  if (typeof payload === 'string') {
    return apiRequest<SubmissionDetail>(`/admin/submissions/${uuid}/reject`, {
      method: "POST",
      body: { reason_code: payload, note: note || undefined },
    })
  }
  return apiRequest<SubmissionDetail>(`/admin/submissions/${uuid}/reject`, {
    method: "POST",
    body: {
      reason_code: payload.rejection_reason_code ?? payload.reason_code,
      note: payload.review_note ?? payload.note,
    },
  })
}

function revoke(uuid: string): Promise<{ revoked: boolean }> {
  return apiRequest<{ revoked: boolean }>(`/admin/submissions/${uuid}/revoke`, { method: "POST" })
}

function escalate(uuid: string, reason: string, scoreDelta?: number): Promise<{ escalated: boolean }> {
  return apiRequest<{ escalated: boolean }>(`/admin/submissions/${uuid}/escalate`, {
    method: "POST",
    body: { reason, score_delta: scoreDelta },
  })
}

function release(uuid: string): Promise<{ released: boolean }> {
  return apiRequest<{ released: boolean }>(`/admin/submissions/${uuid}/release`, { method: "POST" })
}

function bulkApprove(submissionUuids: string[]): Promise<{ approved_count: number; skipped_count: number }> {
  return apiRequest<{ approved_count: number; skipped_count: number }>(`/admin/submissions/bulk-approve`, {
    method: "POST",
    body: { submission_uuids: submissionUuids },
  })
}

export interface BulkRejectPayload {
  uuids?: string[]
  submission_uuids?: string[]
  rejection_reason_code?: RejectionReasonCode
  reason_code?: RejectionReasonCode
  review_note?: string
  note?: string
}

function bulkReject(payload: BulkRejectPayload): Promise<{ rejected_count: number; skipped_count: number }> {
  return apiRequest<{ rejected_count: number; skipped_count: number }>(`/admin/submissions/bulk-reject`, {
    method: "POST",
    body: {
      submission_uuids: payload.uuids ?? payload.submission_uuids,
      reason_code: payload.rejection_reason_code ?? payload.reason_code,
      note: payload.review_note ?? payload.note,
    },
  })
}

function bulkReview(
  submissionUuids: string[],
  verdict: "approve" | "reject",
  reasonCode?: RejectionReasonCode,
  note?: string,
): Promise<{ queued: number }> {
  return apiRequest<{ queued: number }>(`/admin/submissions/bulk-review`, {
    method: "POST",
    body: { submission_uuids: submissionUuids, verdict, reason_code: reasonCode, note: note || undefined },
  })
}

export const submissionApi = {
  list,
  show,
  proofUrl,
  fetchProofBlob,
  claim,
  approve,
  reject,
  revoke,
  escalate,
  release,
  bulkApprove,
  bulkReject,
  bulkReview,
}
