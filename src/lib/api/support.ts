import { apiRequest, apiRequestPaginated, getStoredToken } from "@/lib/apiClient"
import type { PageInfo } from "@/lib/api/worker"

export type TicketStatus = "OPEN" | "RESOLVED" | "CLOSED"
export type TicketMode = "BOT" | "AWAITING_HUMAN" | "HUMAN"
export type SenderType = "WORKER" | "ADMIN" | "BOT"
export type TicketCategory = "PAYOUTS" | "TASKS" | "ACCOUNT" | "SECURITY" | "OTHER"

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "http://localhost:8000/api/v1"

export interface AdminSupportMessage {
  uuid: string
  sender_type: SenderType
  sender_name: string | null
  body: string | null
  has_attachment: boolean
  attachment_mime_type: string | null
  created_at: string
}

export interface AdminSupportTicket {
  uuid: string
  subject: string
  category: TicketCategory
  status: TicketStatus
  mode: TicketMode
  worker: { uuid: string; first_name: string; last_name: string; name: string }
  claimed_by: { uuid: string; name: string } | null
  created_at: string
  last_message_at: string | null
  unread_count: number
}

export interface SupportUploadTicket {
  key: string
  upload_url: string
  method: string
  headers: Record<string, string>
  expires_at: string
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

function buildQuery(params: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value))
  }
  const suffix = query.toString()
  return suffix ? `?${suffix}` : ""
}

export interface ListTicketsParams {
  mode?: string
  status?: string
  claimed_by?: "me"
  page?: number
  per_page?: number
}

async function listTickets(params: ListTicketsParams = {}): Promise<{ data: AdminSupportTicket[]; pageInfo: PageInfo | null }> {
  const result = await apiRequestPaginated<AdminSupportTicket[]>(`/admin/support/tickets${buildQuery(params)}`)
  return { data: result.data, pageInfo: extractPageInfo(result.meta) }
}

function getTicket(uuid: string): Promise<AdminSupportTicket> {
  return apiRequest<AdminSupportTicket>(`/admin/support/tickets/${uuid}`)
}

function listMessages(uuid: string): Promise<AdminSupportMessage[]> {
  return apiRequest<AdminSupportMessage[]>(`/admin/support/tickets/${uuid}/messages`)
}

function claimTicket(uuid: string): Promise<AdminSupportTicket> {
  return apiRequest<AdminSupportTicket>(`/admin/support/tickets/${uuid}/claim`, { method: "POST" })
}

function releaseTicket(uuid: string): Promise<AdminSupportTicket> {
  return apiRequest<AdminSupportTicket>(`/admin/support/tickets/${uuid}/release`, { method: "POST" })
}

function resolveTicket(uuid: string): Promise<AdminSupportTicket> {
  return apiRequest<AdminSupportTicket>(`/admin/support/tickets/${uuid}/resolve`, { method: "POST" })
}

function reply(uuid: string, payload: { body?: string; attachment_key?: string }): Promise<AdminSupportMessage> {
  return apiRequest<AdminSupportMessage>(`/admin/support/tickets/${uuid}/messages`, { method: "POST", body: payload })
}

function markRead(uuid: string): Promise<void> {
  return apiRequest<void>(`/admin/support/tickets/${uuid}/read`, { method: "POST" })
}

function requestUploadUrl(): Promise<SupportUploadTicket> {
  return apiRequest<SupportUploadTicket>("/admin/support/upload-url", { method: "POST" })
}

async function uploadAttachment(ticket: SupportUploadTicket, file: File): Promise<void> {
  const headers: Record<string, string> = { ...ticket.headers }
  if (ticket.upload_url.startsWith(API_BASE_URL)) {
    const token = getStoredToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(ticket.upload_url, { method: ticket.method, headers, body: file })
  if (!response.ok) {
    throw new Error("Failed to upload attachment. Please try again.")
  }
}

async function fetchAttachmentBlobUrl(ticketUuid: string, messageUuid: string): Promise<string> {
  const token = getStoredToken()
  const response = await fetch(
    `${API_BASE_URL}/admin/support/tickets/${ticketUuid}/messages/${messageUuid}/attachment`,
    { headers: token ? { Authorization: `Bearer ${token}` } : {} }
  )

  if (!response.ok) {
    throw new Error("Failed to load attachment.")
  }

  const blob = await response.blob()
  return URL.createObjectURL(blob)
}

export const supportApi = {
  listTickets,
  getTicket,
  listMessages,
  claimTicket,
  releaseTicket,
  resolveTicket,
  reply,
  markRead,
  requestUploadUrl,
  uploadAttachment,
  fetchAttachmentBlobUrl,
}
