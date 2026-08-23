import { apiRequest } from "@/lib/apiClient"

export interface KillSwitch {
  key: string
  value: boolean
  value_type: string
  description: string | null
  updated_by: string | null
  updated_at: string | null
}

export type SettingValue = boolean | number | string | number[] | Record<string, unknown>[]
export type SettingValueType = "boolean" | "integer" | "string" | "array" | "encrypted"

export interface SettingEntry {
  key: string
  value: SettingValue | null
  value_type: SettingValueType
  description: string | null
  updated_by: string | null
  updated_at: string | null
  /** Only present on `value_type: "encrypted"` rows — `value` is always null for those, never round-tripped to the browser. */
  has_value?: boolean
}

function getKillSwitches(): Promise<KillSwitch[]> {
  return apiRequest<KillSwitch[]>("/admin/settings/kill-switches")
}

function getReferralCommissionSettings(): Promise<SettingEntry[]> {
  return apiRequest<SettingEntry[]>("/admin/settings/referral-commission")
}

function getRewardsConfig(): Promise<SettingEntry[]> {
  return apiRequest<SettingEntry[]>("/admin/settings/reward-config")
}

function getPayoutSettings(): Promise<SettingEntry[]> {
  return apiRequest<SettingEntry[]>("/admin/settings/payouts")
}

function getAiApprovalSettings(): Promise<SettingEntry[]> {
  return apiRequest<SettingEntry[]>("/admin/settings/ai-approval")
}

function getAiProviderKeys(): Promise<SettingEntry[]> {
  return apiRequest<SettingEntry[]>("/admin/settings/ai-provider-keys")
}

function updateSetting(key: string, value: boolean, expectedUpdatedAt?: string | null): Promise<KillSwitch>
function updateSetting(
  key: string,
  value: SettingValue,
  expectedUpdatedAt: string | null | undefined,
  valueType: SettingValueType
): Promise<SettingEntry>
function updateSetting(
  key: string,
  value: SettingValue,
  expectedUpdatedAt?: string | null,
  valueType: SettingValueType = "boolean"
): Promise<KillSwitch | SettingEntry> {
  return apiRequest<KillSwitch | SettingEntry>(`/admin/settings/${key}`, {
    method: "PUT",
    body: {
      value,
      value_type: valueType,
      ...(expectedUpdatedAt ? { expected_updated_at: expectedUpdatedAt } : {}),
    },
  })
}

export const settingsApi = {
  getKillSwitches,
  getReferralCommissionSettings,
  getRewardsConfig,
  getPayoutSettings,
  getAiApprovalSettings,
  getAiProviderKeys,
  updateSetting,
}
