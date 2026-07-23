import { apiRequest } from "@/lib/apiClient"

export type AchievementMetric =
  | "TASKS_COMPLETED"
  | "REFERRALS_QUALIFIED"
  | "STREAK_DAYS"
  | "LIFETIME_EARNED_KOBO"
  | "APPROVAL_RATE"
  | "LEADERBOARD_RANK"
  | "TASKS_PER_DAY"
  | "IDENTITY_VERIFIED"

export interface Achievement {
  uuid: string
  code: string
  name: string
  description: string
  icon: string | null
  metric: AchievementMetric
  threshold: number
  comparison: "gte" | "lte"
  min_tasks: number | null
  xp_reward: number
  bonus_reward_kobo: number
  is_active: boolean
  unlocked_count: number
}

export interface CreateAchievementPayload {
  code: string
  name: string
  description?: string
  icon?: string
  metric: AchievementMetric
  threshold: number
  comparison?: "gte" | "lte"
  min_tasks?: number
  xp_reward: number
  bonus_reward_kobo?: number
}

export type UpdateAchievementPayload = Partial<Omit<CreateAchievementPayload, "code">>

function list(): Promise<Achievement[]> {
  return apiRequest<Achievement[]>("/admin/achievements")
}

function create(payload: CreateAchievementPayload): Promise<{ uuid: string }> {
  return apiRequest<{ uuid: string }>("/admin/achievements", { method: "POST", body: payload })
}

function update(uuid: string, payload: UpdateAchievementPayload): Promise<{ uuid: string }> {
  return apiRequest<{ uuid: string }>(`/admin/achievements/${uuid}`, { method: "PUT", body: payload })
}

function deactivate(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/achievements/${uuid}/deactivate`, { method: "POST" })
}

export const achievementsApi = { list, create, update, deactivate }
