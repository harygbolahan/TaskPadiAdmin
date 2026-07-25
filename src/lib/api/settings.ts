import { apiRequest } from "@/lib/apiClient"

export interface KillSwitch {
  key: string
  value: boolean
  value_type: string
  description: string | null
  updated_by: string | null
  updated_at: string | null
}

export type SettingValue = boolean | number | string | number[]

export interface SettingEntry {
  key: string
  value: SettingValue
  value_type: "boolean" | "integer" | "string" | "array"
  description: string | null
  updated_by: string | null
  updated_at: string | null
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

function updateSetting(key: string, value: boolean, expectedUpdatedAt?: string | null): Promise<KillSwitch>
function updateSetting(
  key: string,
  value: SettingValue,
  expectedUpdatedAt: string | null | undefined,
  valueType: "boolean" | "integer" | "string" | "array"
): Promise<SettingEntry>
function updateSetting(
  key: string,
  value: SettingValue,
  expectedUpdatedAt?: string | null,
  valueType: "boolean" | "integer" | "string" | "array" = "boolean"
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
  updateSetting,
}
