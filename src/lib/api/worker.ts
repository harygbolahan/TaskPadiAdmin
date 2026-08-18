import { apiRequest, apiRequestPaginated } from "@/lib/apiClient"

export type AccountStatus = "ACTIVE" | "SUSPENDED" | "BANNED" | "PENDING_DELETION"
export type WorkerStanding = "GOOD" | "WATCHLISTED" | "RESTRICTED"
export type AssignmentStatus = "ACTIVE" | "SUBMITTED" | "COMPLETED" | "EXPIRED" | "ABANDONED" | "REJECTED_FINAL"
export type SubmissionStatus = "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "AUTO_REJECTED" | "CANCELLED"
export type SocialPlatform = "INSTAGRAM" | "TIKTOK" | "TELEGRAM" | "YOUTUBE" | "X" | "FACEBOOK"
export type WalletStatus = "ACTIVE" | "FROZEN"

export interface Money {
  kobo: number
  formatted: string
  currency: string
}

export interface WorkerListItem {
  uuid: string
  user_uuid: string
  full_name: string
  username: string | null
  email: string
  phone: string | null
  account_status: AccountStatus
  standing: WorkerStanding
  level: number
  xp_total: number
  risk_score: number
  approval_rate: number
  tasks_completed_count: number
  state: string | null
  country_code: string | null
  onboarded_at: string | null
  created_at: string | null
}

export interface WorkerWalletSummary {
  uuid: string
  status: WalletStatus
  pending: Money
  available: Money
  bonus: Money
  lifetime_earned_kobo: number
  lifetime_withdrawn_kobo: number
}

export interface WorkerRiskEventSummary {
  rule_code: string
  severity: string
  score_delta: number
  created_at: string | null
}

export interface WorkerAuditEntry {
  action: string
  actor_type: string
  actor_id: string | number | null
  changes: Record<string, unknown> | null
  context: Record<string, unknown> | null
  created_at: string | null
}

export interface WorkerDetail {
  uuid: string
  user_uuid: string
  first_name: string
  last_name: string
  username: string | null
  email: string
  phone: string | null
  account_status: AccountStatus
  email_verified_at: string | null
  phone_verified_at: string | null
  standing: WorkerStanding
  level: number
  xp_total: number
  risk_score: number
  approval_rate: number
  tasks_completed_count: number
  current_streak_days: number
  state: string | null
  country_code: string | null
  gender: string | null
  date_of_birth: string | null
  referral_code: string | null
  referred_by_user_uuid: string | null
  onboarded_at: string | null
  created_at: string | null
  counts: {
    assignments: number
    submissions: number
    devices: number
    bank_accounts: number
    social_accounts: number
    withdrawal_requests: number
  }
  wallet: WorkerWalletSummary | null
  recent_risk_events: WorkerRiskEventSummary[]
  recent_audit: WorkerAuditEntry[]
}

export interface WorkerAssignment {
  uuid: string
  task: { uuid: string; title: string }
  status: AssignmentStatus
  attempts_used: number
  accepted_at: string | null
  expires_at: string | null
  completed_at: string | null
}

export interface WorkerSubmission {
  uuid: string
  task: { uuid: string; title: string }
  status: SubmissionStatus
  attempt_number: number
  submitted_at: string | null
  reviewed_at: string | null
  rejection_reason_code: string | null
}

export interface WorkerWithdrawal {
  uuid: string
  amount: Money
  fee: Money
  net_amount: Money
  status: string
  bank_account?: { uuid: string; account_name: string; masked_number: string }
  payouts?: { uuid: string; attempt_number: number; status: string; provider_transfer_ref: string | null; failure_code: string | null; settled_at: string | null }[]
  reviewed_by: string | null
  reviewed_at: string | null
  rejection_reason_code: string | null
  rejection_note: string | null
  paid_at: string | null
  created_at: string | null
}

export interface WorkerRiskEvent {
  uuid: string
  rule_code: string
  severity: string
  score_delta: number
  context: Record<string, unknown> | null
  created_at: string | null
}

export interface WorkerDevice {
  uuid: string
  name: string | null
  platform: string | null
  app_version: string | null
  last_ip: string | null
  last_used_at: string | null
  trusted_at: string | null
  revoked_at: string | null
}

export interface WorkerBankAccount {
  uuid: string
  bank_name: string
  account_name: string
  masked_number: string
  is_primary: boolean
  status: string
  verified_at: string | null
}

export interface WorkerSocialAccount {
  uuid: string
  platform: SocialPlatform
  handle: string
  status: string
  verified_at: string | null
  verification_method: string | null
}

export interface WorkerWalletTransaction {
  uuid: string
  type: string
  description: string | null
  created_at: string | null
}

export interface WorkerWalletDetail {
  wallet: WorkerWalletSummary & { lock_version: number }
  recent_transactions: WorkerWalletTransaction[]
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

export interface ListWorkersParams {
  search?: string
  standing?: WorkerStanding
  account_status?: AccountStatus
  level_min?: number
  level_max?: number
  risk_score_min?: number
  risk_score_max?: number
  registered_from?: string
  registered_to?: string
  state?: string
  referred_by?: string
  has_verified_bank?: boolean
  sort?: string
  page?: number
  per_page?: number
}

function buildQuery(params: Record<string, any>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value))
  }
  const suffix = query.toString()
  return suffix ? `?${suffix}` : ""
}

async function list(params: ListWorkersParams = {}): Promise<{ data: WorkerListItem[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<WorkerListItem[]>(`/admin/workers${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

function show(uuid: string): Promise<WorkerDetail> {
  return apiRequest<WorkerDetail>(`/admin/workers/${uuid}`)
}

async function assignments(uuid: string, page = 1): Promise<{ data: WorkerAssignment[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<WorkerAssignment[]>(`/admin/workers/${uuid}/assignments${buildQuery({ page })}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

async function submissions(uuid: string, page = 1): Promise<{ data: WorkerSubmission[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<WorkerSubmission[]>(`/admin/workers/${uuid}/submissions${buildQuery({ page })}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

async function withdrawals(uuid: string, page = 1): Promise<{ data: WorkerWithdrawal[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<WorkerWithdrawal[]>(`/admin/workers/${uuid}/withdrawals${buildQuery({ page })}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

async function riskEvents(uuid: string, page = 1): Promise<{ data: WorkerRiskEvent[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<WorkerRiskEvent[]>(`/admin/workers/${uuid}/risk-events${buildQuery({ page })}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

function devices(uuid: string): Promise<WorkerDevice[]> {
  return apiRequest<WorkerDevice[]>(`/admin/workers/${uuid}/devices`)
}

function bankAccounts(uuid: string): Promise<WorkerBankAccount[]> {
  return apiRequest<WorkerBankAccount[]>(`/admin/workers/${uuid}/bank-accounts`)
}

function socialAccounts(uuid: string): Promise<WorkerSocialAccount[]> {
  return apiRequest<WorkerSocialAccount[]>(`/admin/workers/${uuid}/social-accounts`)
}

function wallet(uuid: string): Promise<WorkerWalletDetail> {
  return apiRequest<WorkerWalletDetail>(`/admin/workers/${uuid}/wallet`)
}

function suspend(uuid: string, reason: string): Promise<WorkerDetail> {
  return apiRequest<WorkerDetail>(`/admin/workers/${uuid}/suspend`, { method: "POST", body: { reason } })
}

function reactivate(uuid: string, reason?: string): Promise<WorkerDetail> {
  return apiRequest<WorkerDetail>(`/admin/workers/${uuid}/reactivate`, { method: "POST", body: reason ? { reason } : {} })
}

function ban(uuid: string, reason: string): Promise<WorkerDetail> {
  return apiRequest<WorkerDetail>(`/admin/workers/${uuid}/ban`, { method: "POST", body: { reason } })
}

function adjustRisk(uuid: string, payload: { score_delta: number; reason: string; standing?: WorkerStanding }): Promise<WorkerDetail> {
  return apiRequest<WorkerDetail>(`/admin/workers/${uuid}/adjust-risk`, { method: "POST", body: payload })
}

function freezeWallet(uuid: string, reason: string): Promise<{ status: WalletStatus }> {
  return apiRequest<{ status: WalletStatus }>(`/admin/workers/${uuid}/wallet/freeze`, { method: "POST", body: { reason } })
}

function unfreezeWallet(uuid: string, reason?: string): Promise<{ status: WalletStatus }> {
  return apiRequest<{ status: WalletStatus }>(`/admin/workers/${uuid}/wallet/unfreeze`, { method: "POST", body: reason ? { reason } : {} })
}

function verifySocialAccount(uuid: string, socialAccountUuid: string): Promise<{ status: string }> {
  return apiRequest<{ status: string }>(`/admin/workers/${uuid}/social-accounts/${socialAccountUuid}/verify`, { method: "POST" })
}

function overrideBankMismatch(uuid: string, bankAccountUuid: string, reason: string): Promise<{ status: string }> {
  return apiRequest<{ status: string }>(`/admin/workers/${uuid}/bank-accounts/${bankAccountUuid}/override-mismatch`, { method: "POST", body: { reason } })
}

function resendVerification(uuid: string): Promise<{ sent: true }> {
  return apiRequest<{ sent: true }>(`/admin/workers/${uuid}/resend-verification`, { method: "POST" })
}

function resendPasswordReset(uuid: string): Promise<{ sent: true }> {
  return apiRequest<{ sent: true }>(`/admin/workers/${uuid}/resend-password-reset`, { method: "POST" })
}

export interface UpdateWorkerProfilePayload {
  first_name?: string
  last_name?: string
  email?: string
  phone?: string | null
  state?: string | null
  gender?: string | null
  date_of_birth?: string | null
}

function updateProfile(uuid: string, payload: UpdateWorkerProfilePayload): Promise<WorkerDetail> {
  return apiRequest<WorkerDetail>(`/admin/workers/${uuid}`, { method: "PUT", body: payload })
}

function resetPasswordManual(uuid: string): Promise<{ password: string }> {
  return apiRequest<{ password: string }>(`/admin/workers/${uuid}/reset-password`, { method: "POST" })
}

export const workerApi = {
  list,
  show,
  assignments,
  submissions,
  withdrawals,
  riskEvents,
  devices,
  bankAccounts,
  socialAccounts,
  wallet,
  suspend,
  reactivate,
  ban,
  adjustRisk,
  freezeWallet,
  unfreezeWallet,
  verifySocialAccount,
  overrideBankMismatch,
  resendVerification,
  resendPasswordReset,
  updateProfile,
  resetPasswordManual,
}
