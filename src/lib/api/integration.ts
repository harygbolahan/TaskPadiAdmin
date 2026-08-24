import { apiRequest, apiRequestPaginated } from "@/lib/apiClient"

export type IntegrationSourceStatus = "ACTIVE" | "PAUSED"

export interface IntegrationSourceListItem {
  uuid: string
  code: string
  name: string
  kind: string
  status: IntegrationSourceStatus
  auto_publish: boolean
  has_webhook_secret: boolean
  active_key_count: number
}

export interface ApiKeySummary {
  uuid: string
  key_prefix: string
  abilities: string[]
  last_used_at: string | null
  expires_at: string | null
  revoked_at: string | null
}

export interface IntegrationSourceDetail {
  uuid: string
  code: string
  name: string
  kind: string
  status: IntegrationSourceStatus
  auto_publish: boolean
  config: Record<string, unknown> | null
  has_webhook_secret: boolean
  balance_kobo: number
  api_keys: ApiKeySummary[]
}

export interface IntegrationSourceFundingItem {
  uuid: string
  external_ref: string
  amount_kobo: number
  status: string
  created_at: string | null
}

export interface WebhookListItem {
  uuid: string
  source_code: string
  event_type: string
  external_event_id: string | null
  signature_valid: boolean
  status: string
  error: string | null
  processed_at: string | null
  created_at: string | null
}

export interface CampaignListItem {
  uuid: string
  source: string | null
  external_ref: string
  status: string
  error: string | null
  created_at: string | null
  processed_at: string | null
}

export interface CampaignDetail {
  uuid: string
  source: string | null
  external_ref: string
  payload: Record<string, unknown>
  status: string
  task_uuid: string | null
  error: string | null
  rejection_note: string | null
  created_at: string | null
  processed_at: string | null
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

// --- Integration sources -------------------------------------------------

function listSources(): Promise<IntegrationSourceListItem[]> {
  return apiRequest<IntegrationSourceListItem[]>("/admin/integration-sources")
}

function createSource(input: { code: string; name: string; kind: string; config?: Record<string, unknown> }): Promise<{ uuid: string }> {
  return apiRequest<{ uuid: string }>("/admin/integration-sources", { method: "POST", body: input })
}

function showSource(uuid: string): Promise<IntegrationSourceDetail> {
  return apiRequest<IntegrationSourceDetail>(`/admin/integration-sources/${uuid}`)
}

function updateSource(uuid: string, input: { name?: string; status?: IntegrationSourceStatus; auto_publish?: boolean; config?: Record<string, unknown> }): Promise<{ uuid: string }> {
  return apiRequest<{ uuid: string }>(`/admin/integration-sources/${uuid}`, { method: "PUT", body: input })
}

function rotateWebhookSecret(uuid: string): Promise<{ webhook_secret: string }> {
  return apiRequest<{ webhook_secret: string }>(`/admin/integration-sources/${uuid}/rotate-webhook-secret`, { method: "POST" })
}

function issueApiKey(uuid: string, input: { abilities: string[]; expires_at?: string }): Promise<{ uuid: string; key: string; key_prefix: string }> {
  return apiRequest<{ uuid: string; key: string; key_prefix: string }>(`/admin/integration-sources/${uuid}/api-keys`, { method: "POST", body: input })
}

function revokeApiKey(sourceUuid: string, keyUuid: string): Promise<{ uuid: string; revoked: true }> {
  return apiRequest<{ uuid: string; revoked: true }>(`/admin/integration-sources/${sourceUuid}/api-keys/${keyUuid}/revoke`, { method: "POST" })
}

function deleteSource(uuid: string): Promise<void> {
  return apiRequest<void>(`/admin/integration-sources/${uuid}/delete`, { method: "POST" })
}

export interface ListSourceFundingsParams {
  page?: number
  per_page?: number
}

async function fundings(sourceUuid: string, params: ListSourceFundingsParams = {}): Promise<{ data: IntegrationSourceFundingItem[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<IntegrationSourceFundingItem[]>(`/admin/integration-sources/${sourceUuid}/fundings${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

// --- Webhook inbox ---------------------------------------------------------

export interface ListWebhooksParams {
  source?: string
  status?: string
  event_type?: string
  page?: number
  per_page?: number
}

async function listWebhooks(params: ListWebhooksParams = {}): Promise<{ data: WebhookListItem[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<WebhookListItem[]>(`/admin/webhooks${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

function replayWebhook(uuid: string): Promise<{ replayed: boolean; reason?: string }> {
  return apiRequest<{ replayed: boolean; reason?: string }>(`/admin/webhooks/${uuid}/replay`, { method: "POST" })
}

function ignoreWebhook(uuid: string): Promise<{ status: string }> {
  return apiRequest<{ status: string }>(`/admin/webhooks/${uuid}/ignore`, { method: "POST" })
}

// --- Inbound campaigns ------------------------------------------------------

export interface ListCampaignsParams {
  source?: string
  status?: string
  received_from?: string
  received_to?: string
  page?: number
  per_page?: number
}

async function listCampaigns(params: ListCampaignsParams = {}): Promise<{ data: CampaignListItem[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<CampaignListItem[]>(`/admin/inbound-campaigns${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

function showCampaign(uuid: string): Promise<CampaignDetail> {
  return apiRequest<CampaignDetail>(`/admin/inbound-campaigns/${uuid}`)
}

function retryCampaign(uuid: string): Promise<{ status: string }> {
  return apiRequest<{ status: string }>(`/admin/inbound-campaigns/${uuid}/retry`, { method: "POST" })
}

function rejectCampaign(uuid: string, note?: string): Promise<{ status: string }> {
  return apiRequest<{ status: string }>(`/admin/inbound-campaigns/${uuid}/reject`, { method: "POST", body: { note: note ?? "" } })
}

export const integrationApi = {
  listSources,
  createSource,
  showSource,
  updateSource,
  rotateWebhookSecret,
  issueApiKey,
  revokeApiKey,
  deleteSource,
  fundings,
  listWebhooks,
  replayWebhook,
  ignoreWebhook,
  listCampaigns,
  showCampaign,
  retryCampaign,
  rejectCampaign,
}
