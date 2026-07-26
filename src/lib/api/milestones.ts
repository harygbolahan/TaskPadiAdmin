import { apiRequest } from "@/lib/apiClient"

export type MilestoneMetric = "TASKS_COMPLETED_MONTH" | "EARNINGS_KOBO_MONTH" | "REFERRALS_MONTH"

export interface Milestone {
  uuid: string
  code: string
  title: string
  description: string
  metric: MilestoneMetric
  target: number
  target_value?: number
  reward_kobo: number
  reward_amount?: { formatted: string } | string
  is_active: boolean
  completed_count: number
}

export interface CreateMilestonePayload {
  code: string
  title: string
  description?: string
  metric: MilestoneMetric
  target: number
  target_value?: number
  reward_kobo?: number
}

export type UpdateMilestonePayload = Partial<Omit<CreateMilestonePayload, "code">>

function list(): Promise<Milestone[]> {
  return apiRequest<Milestone[]>("/admin/milestones")
}

function create(payload: CreateMilestonePayload): Promise<Milestone> {
  return apiRequest<Milestone>("/admin/milestones", { method: "POST", body: payload })
}

function update(uuid: string, payload: UpdateMilestonePayload): Promise<{ uuid: string }> {
  return apiRequest<{ uuid: string }>(`/admin/milestones/${uuid}`, { method: "PUT", body: payload })
}

function deactivate(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/milestones/${uuid}/deactivate`, { method: "POST" })
}

export const milestonesApi = { list, create, update, deactivate }
