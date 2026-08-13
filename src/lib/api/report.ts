import { apiRequest, apiRequestPaginated } from "@/lib/apiClient"

export type ReportType =
  | "worker_growth"
  | "task_performance"
  | "reviewer_performance"
  | "financial_summary"
  | "withdrawal_payout"
  | "referral_program"
  | "risk_abuse"
  | "integration_supply"
  | "integration_profit"

export type ReportStatus = "QUEUED" | "GENERATING" | "READY" | "FAILED" | "TOO_LARGE"

export interface WorkerGrowthReport {
  signups: number
  email_activated: number
  verified_bank_conversions: number
  activation_rate: number
  bank_conversion_rate: number
  retention_rate: number
}

export interface TaskPerformanceRow {
  type: string
  task_count: number
  fill_rate: number
  completed_count: number
  avg_reward_kobo: number
}

export interface ReviewerPerformanceRow {
  reviewer_uuid: string
  reviewer_name: string
  reviews_total: number
  reviews_per_day: number
  avg_handle_seconds: number
  approved: number
  rejected: number
  approve_rate: number
}

export interface FinancialSummaryReport {
  postings_by_type: { type: string; total_kobo: number; leg_count: number }[]
  escrow_balance_kobo: number
  fees_earned_kobo: number
  bonus_liability_kobo: number
  pending_total_kobo: number
  available_total_kobo: number
}

export interface WithdrawalPayoutReport {
  volume_kobo: number
  count: number
  avg_approval_sla_seconds: number
  reversals: number
  failures_by_bank: { bank: string; failures: number }[]
}

export interface ReferralProgramReport {
  pending: number
  qualified: number
  rewarded: number
  void: number
  estimated_cost_kobo: number
  top_referrers: { referrer_uuid: string; rewarded_count: number }[]
}

export interface RiskAbuseReport {
  by_rule: { rule_code: string; count: number }[]
  by_severity: { severity: string; count: number }[]
  total_events: number
}

export interface IntegrationSupplyReport {
  tasks_by_source: { source_type: string; count: number }[]
  webhooks_by_source: { source: string; status: string; count: number }[]
}

export interface IntegrationProfitTaskTypeRow {
  type: string
  name: string
  rate_source: "fixed" | "sync"
  platform_keep_type: "percentage" | "flat"
  platform_keep_value: number
  received_kobo: number
  worker_paid_kobo: number
  platform_kept_kobo: number
}

export interface IntegrationProfitReport {
  by_task_type: IntegrationProfitTaskTypeRow[]
  total_received_kobo: number
  total_worker_paid_kobo: number
  total_platform_kept_kobo: number
}

interface ReportViewMap {
  worker_growth: WorkerGrowthReport
  task_performance: TaskPerformanceRow[]
  reviewer_performance: ReviewerPerformanceRow[]
  financial_summary: FinancialSummaryReport
  withdrawal_payout: WithdrawalPayoutReport
  referral_program: ReferralProgramReport
  risk_abuse: RiskAbuseReport
  integration_supply: IntegrationSupplyReport
  integration_profit: IntegrationProfitReport
}

export interface ReportHistoryEntry {
  uuid: string
  id?: string
  type: ReportType
  report_type?: ReportType
  status: ReportStatus
  row_count: number | null
  error: string | null
  requested_by: string | null
  completed_at: string | null
  created_at: string | null
  from_date?: string
  to_date?: string
  file_path?: string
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

function buildQuery(params: Record<string, any>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value))
  }
  const suffix = query.toString()
  return suffix ? `?${suffix}` : ""
}

export interface ReportDateRange {
  date_from?: string
  date_to?: string
}

function view<K extends ReportType>(type: K, range: ReportDateRange = {}): Promise<ReportViewMap[K]> {
  return apiRequest<ReportViewMap[K]>(`/admin/reports/${type}${buildQuery(range)}`)
}

function exportReport(type: ReportType | { report_type: ReportType; from_date?: string; to_date?: string }, range: ReportDateRange = {}): Promise<{ uuid: string; id: string; status: ReportStatus }> {
  const rType = typeof type === "string" ? type : type.report_type
  const rRange = typeof type === "string" ? range : { date_from: type.from_date, date_to: type.to_date }
  return apiRequest<{ uuid: string; id?: string; status: ReportStatus }>(`/admin/reports/${rType}/export${buildQuery(rRange)}`, { method: "POST" }).then((res) => ({
    ...res,
    id: res.id || res.uuid,
  }))
}

async function history(params: { page?: number; per_page?: number } = {}): Promise<{ data: ReportHistoryEntry[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<ReportHistoryEntry[]>(`/admin/reports/history${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

function downloadLink(uuid: string): Promise<{ download_url: string; expires_in_minutes: number }> {
  return apiRequest<{ download_url: string; expires_in_minutes: number }>(`/admin/reports/${uuid}/download-link`)
}

function downloadUrl(uuid?: string): string {
  return `/api/v1/admin/reports/${uuid ?? ''}/download-link`
}

export const reportApi = {
  view,
  export: exportReport,
  generate: exportReport,
  show: (typeOrUuid: string) => apiRequest<any>(`/admin/reports/${typeOrUuid}`),
  history,
  downloadLink,
  downloadUrl,
}
