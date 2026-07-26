import { apiRequest, apiRequestPaginated } from "@/lib/apiClient"

export type ReferralStatus = "PENDING" | "QUALIFIED" | "REWARDED" | "VOID"

export interface ReferralParty {
  uuid: string
  full_name: string
}

export interface Referral {
  uuid: string
  status: ReferralStatus
  referrer: ReferralParty
  referred: ReferralParty
  referee?: ReferralParty
  reward_amount_kobo?: number
  created_at: string | null
  qualified_at: string | null
  rewarded_at: string | null
  void_reason: string | null
  voided_at: string | null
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

export interface ListReferralsParams {
  status?: ReferralStatus
  referrer_uuid?: string
  void_only?: boolean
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

async function list(params: ListReferralsParams = {}): Promise<{ data: Referral[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<Referral[]>(`/admin/referrals${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

function voidReferral(uuid: string, reason: string): Promise<{ status: ReferralStatus }> {
  return apiRequest<{ status: ReferralStatus }>(`/admin/referrals/${uuid}/void`, { method: "POST", body: { reason } })
}

function restore(uuid: string, reason?: string): Promise<{ status: ReferralStatus }> {
  return apiRequest<{ status: ReferralStatus }>(`/admin/referrals/${uuid}/restore`, { method: "POST", body: reason ? { reason } : {} })
}

export const referralApi = {
  list,
  void: voidReferral,
  voidReferral,
  restore,
  restoreReferral: restore,
}
