import { apiRequest, apiRequestPaginated, type PaginatedResult } from "@/lib/apiClient"

export type BroadcastStatus = "DRAFT" | "SCHEDULED" | "SENDING" | "SENT" | "FAILED"
export type BroadcastChannel = "PUSH" | "EMAIL" | "IN_APP"

export interface Broadcast {
  uuid: string
  title: string
  body?: string | null
  message?: string | null
  status: BroadcastStatus
  channels: BroadcastChannel[]
  is_popup: boolean
  dismissible: boolean
  expires_at: string | null
  scheduled_at: string | null
  sent_at: string | null
  recipient_count: number
  delivered_count: number
  failed_count: number
  created_by: string | null
  created_at: string | null
}

export interface ComposeBroadcastPayload {
  title: string
  body: string
  action_url?: string
  action_label?: string
  channels: BroadcastChannel[]
  scheduled_at?: string
  send_now?: boolean
  is_popup?: boolean
  dismissible?: boolean
  expires_at?: string
}

function list(page?: number): Promise<PaginatedResult<Broadcast[]>> {
  const suffix = page ? `?page=${page}` : ""
  return apiRequestPaginated<Broadcast[]>(`/admin/broadcasts${suffix}`)
}

function compose(payload: ComposeBroadcastPayload): Promise<{ uuid: string; status: BroadcastStatus }> {
  return apiRequest<{ uuid: string; status: BroadcastStatus }>("/admin/broadcasts", { method: "POST", body: payload })
}

function testSend(uuid: string): Promise<{ sent_to: string }> {
  return apiRequest<{ sent_to: string }>(`/admin/broadcasts/${uuid}/test-send`, { method: "POST" })
}

export const broadcastsApi = { list, compose, testSend }
