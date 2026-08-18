import { apiRequest } from "@/lib/apiClient"

export type SocialPlatform = "INSTAGRAM" | "TIKTOK" | "TELEGRAM" | "YOUTUBE" | "X" | "FACEBOOK"

export type RateSource = "fixed" | "sync"
export type PlatformKeepType = "percentage" | "flat"

export interface ProofRequirement {
  kind: "SCREENSHOT" | "TEXT" | "URL"
  required: boolean
  label: string | null
  hint: string | null
}

export interface TaskType {
  uuid: string
  code: string
  name: string
  description: string | null
  icon: string | null
  platform: string | null
  default_reward_kobo: number | null
  allowed_host_suffixes: string[] | null
  required_worker_platform: SocialPlatform | null
  default_proof_requirements: ProofRequirement[] | null
  submission_hints: Record<string, unknown> | null
  sort_order: number
  is_active: boolean
  task_count: number
  rate_source: RateSource
  platform_keep_type: PlatformKeepType
  platform_keep_value: number
}

function list(): Promise<TaskType[]> {
  return apiRequest<TaskType[]>("/admin/task-types")
}

export interface CreateTaskTypePayload {
  code: string
  name: string
  description?: string | null
  icon?: string | null
  platform?: string | null
  default_reward_kobo?: number | null
  allowed_host_suffixes?: string[] | null
  required_worker_platform?: SocialPlatform | null
  default_proof_requirements?: ProofRequirement[] | null
  sort_order?: number
  rate_source?: RateSource
  platform_keep_type?: PlatformKeepType
  platform_keep_value?: number
}

function create(payload: CreateTaskTypePayload): Promise<TaskType> {
  return apiRequest<TaskType>("/admin/task-types", { method: "POST", body: payload })
}

export interface UpdateTaskTypePayload {
  code?: string
  name?: string
  description?: string | null
  icon?: string | null
  platform?: string | null
  default_reward_kobo?: number | null
  allowed_host_suffixes?: string[] | null
  required_worker_platform?: SocialPlatform | null
  default_proof_requirements?: ProofRequirement[] | null
  sort_order?: number
  is_active?: boolean
  rate_source?: RateSource
  platform_keep_type?: PlatformKeepType
  platform_keep_value?: number
}

function update(uuid: string, payload: UpdateTaskTypePayload): Promise<TaskType> {
  return apiRequest<TaskType>(`/admin/task-types/${uuid}`, { method: "PUT", body: payload })
}

function disable(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/task-types/${uuid}/deactivate`, { method: "POST" })
}

function enable(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/task-types/${uuid}/activate`, { method: "POST" })
}

function remove(uuid: string): Promise<void> {
  return apiRequest<void>(`/admin/task-types/${uuid}/delete`, { method: "POST" })
}

export const taskTypeApi = {
  list,
  create,
  update,
  disable,
  enable,
  delete: remove,
}
